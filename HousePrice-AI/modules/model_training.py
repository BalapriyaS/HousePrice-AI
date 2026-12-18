"""Linear Regression training, 80:20 split, and Joblib persistence."""

from __future__ import annotations

import time
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

from modules.feature_engineering import build_preprocessor, classify_selected_features
from modules.model_evaluation import calculate_metrics

DEFAULT_MODELS_DIR = Path(__file__).resolve().parent.parent / "models"
DEFAULT_MODEL_PATH = DEFAULT_MODELS_DIR / "saved_model.joblib"


def train_linear_regression_model(
    df: pd.DataFrame,
    selected_features: List[str],
    target_col: str,
    dataset_name: str = "dataset.csv",
    currency_symbol: str = "₹",
    test_size: float = 0.2,
    random_state: int = 42,
    scale_numeric: bool = True,
    drop_first_category: bool = False,
) -> Dict[str, Any]:
    """Train a Scikit-learn Pipeline(ColumnTransformer + LinearRegression)."""
    if not selected_features:
        raise ValueError("Please select at least one feature before training.")
    if target_col not in df.columns:
        raise ValueError(f"Target column '{target_col}' does not exist in dataset.")

    working_df = df.dropna(subset=[target_col]).copy()
    if len(working_df) < 10:
        raise ValueError("Dataset must have at least 10 valid rows with target values to train.")

    X = working_df[selected_features]
    y = pd.to_numeric(working_df[target_col], errors="coerce")
    valid_mask = y.notna()
    X, y = X.loc[valid_mask], y.loc[valid_mask]

    num_features, cat_features = classify_selected_features(X, selected_features)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=test_size, random_state=random_state
    )

    preprocessor = build_preprocessor(
        numerical_features=num_features,
        categorical_features=cat_features,
        scale_numeric=scale_numeric,
        drop_first_category=drop_first_category,
    )

    pipeline = Pipeline(
        steps=[
            ("preprocessor", preprocessor),
            ("regressor", LinearRegression()),
        ]
    )

    start_time = time.perf_counter()
    pipeline.fit(X_train, y_train)
    training_time_ms = round((time.perf_counter() - start_time) * 1000, 2)

    y_pred = pipeline.predict(X_test)
    metrics = calculate_metrics(y_test.values, y_pred)

    # Extract transformed feature names and regression coefficients
    transformed_names = pipeline.named_steps["preprocessor"].get_feature_names_out().tolist()
    regressor: LinearRegression = pipeline.named_steps["regressor"]
    coefficients = [
        {"feature": name, "coefficient": round(float(coef), 2)}
        for name, coef in zip(transformed_names, regressor.coef_)
    ]

    # Build default input metadata for dynamic prediction forms
    input_schema: Dict[str, Dict[str, Any]] = {}
    for col in num_features:
        col_series = pd.to_numeric(X[col], errors="coerce").dropna()
        input_schema[col] = {
            "type": "numerical",
            "min": float(col_series.min()),
            "max": float(col_series.max()),
            "median": float(col_series.median()),
            "mean": float(col_series.mean()),
        }
    for col in cat_features:
        categories = sorted(X[col].dropna().astype(str).unique().tolist())
        input_schema[col] = {
            "type": "categorical",
            "categories": categories,
            "default": str(X[col].mode().iloc[0]) if not X[col].mode().empty else categories[0],
        }

    bundle: Dict[str, Any] = {
        "model_name": "HousePrice AI Linear Regression",
        "algorithm": "Linear Regression (OLS)",
        "pipeline": pipeline,
        "selected_features": selected_features,
        "numerical_features": num_features,
        "categorical_features": cat_features,
        "target_column": target_col,
        "currency_symbol": currency_symbol,
        "dataset_name": dataset_name,
        "trained_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "training_samples": int(len(X_train)),
        "testing_samples": int(len(X_test)),
        "test_size": test_size,
        "random_state": random_state,
        "scale_numeric": scale_numeric,
        "training_time_ms": training_time_ms,
        "intercept": round(float(regressor.intercept_), 2),
        "coefficients": coefficients,
        "metrics": metrics,
        "evaluation_rows": pd.DataFrame(
            {
                "Actual": np.round(y_test.values, 2),
                "Predicted": np.round(y_pred, 2),
                "Residual": np.round(y_test.values - y_pred, 2),
            }
        ).to_dict(orient="records"),
        "input_schema": input_schema,
    }
    return bundle


def save_model_bundle(bundle: Dict[str, Any], path: Optional[Path] = None) -> Path:
    """Persist trained model pipeline and metadata using Joblib."""
    target_path = Path(path) if path else DEFAULT_MODEL_PATH
    target_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(bundle, target_path)
    return target_path


def load_model_bundle(path: Optional[Path] = None) -> Dict[str, Any]:
    """Load a previously saved Joblib model bundle with clear error handling."""
    target_path = Path(path) if path else DEFAULT_MODEL_PATH
    if not target_path.exists():
        raise FileNotFoundError(
            f"Saved model file not found at '{target_path}'. Train and save a model first."
        )
    bundle = joblib.load(target_path)
    required_keys = {"pipeline", "selected_features", "target_column", "metrics"}
    if not isinstance(bundle, dict) or not required_keys.issubset(bundle.keys()):
        raise ValueError("Saved model bundle is corrupted or missing required metadata keys.")
    return bundle
