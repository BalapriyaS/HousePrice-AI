"""Feature selection, correlation ranking, and Scikit-learn preprocessing pipeline."""

from __future__ import annotations

from typing import Dict, List, Tuple

import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler


def classify_selected_features(
    df: pd.DataFrame, selected_features: List[str]
) -> Tuple[List[str], List[str]]:
    """Separate selected features into numerical and categorical lists."""
    numerical = [f for f in selected_features if pd.api.types.is_numeric_dtype(df[f])]
    categorical = [f for f in selected_features if f not in numerical]
    return numerical, categorical


def compute_target_correlations(df: pd.DataFrame, target_col: str) -> pd.DataFrame:
    """Rank numerical features by absolute Pearson correlation with target."""
    num_df = df.select_dtypes(include="number")
    if target_col not in num_df.columns:
        return pd.DataFrame(columns=["Feature", "Correlation", "Absolute"])
    corr = num_df.drop(columns=[target_col], errors="ignore").corrwith(num_df[target_col]).dropna()
    out = pd.DataFrame(
        {
            "Feature": corr.index,
            "Correlation": corr.values.round(4),
            "Absolute": corr.abs().values.round(4),
        }
    ).sort_values("Absolute", ascending=False)
    return out.reset_index(drop=True)


def build_preprocessor(
    numerical_features: List[str],
    categorical_features: List[str],
    scale_numeric: bool = True,
    drop_first_category: bool = False,
) -> ColumnTransformer:
    """Build a leak-free Scikit-learn ColumnTransformer for Linear Regression."""
    transformers = []

    if numerical_features:
        num_steps = [("imputer", SimpleImputer(strategy="median"))]
        if scale_numeric:
            num_steps.append(("scaler", StandardScaler()))
        transformers.append(("num", Pipeline(num_steps), numerical_features))

    if categorical_features:
        cat_steps = [
            ("imputer", SimpleImputer(strategy="most_frequent")),
            (
                "encoder",
                OneHotEncoder(
                    handle_unknown="ignore",
                    drop="first" if drop_first_category else None,
                    sparse_output=False,
                ),
            ),
        ]
        transformers.append(("cat", Pipeline(cat_steps), categorical_features))

    if not transformers:
        raise ValueError("Select at least one numerical or categorical feature.")

    return ColumnTransformer(transformers=transformers, remainder="drop")


def describe_features(df: pd.DataFrame, features: List[str]) -> pd.DataFrame:
    """Produce a concise summary table describing selected input features."""
    rows: List[Dict] = []
    for col in features:
        is_num = pd.api.types.is_numeric_dtype(df[col])
        rows.append(
            {
                "Feature": col,
                "Role": "Numerical (Scaled)" if is_num else "Categorical (One-Hot)",
                "Unique": int(df[col].nunique(dropna=True)),
                "Missing": int(df[col].isna().sum()),
                "Summary": (
                    f"Range {df[col].min():,.1f} – {df[col].max():,.1f}"
                    if is_num
                    else f"Top: {df[col].mode().iloc[0] if not df[col].mode().empty else 'N/A'}"
                ),
            }
        )
    return pd.DataFrame(rows)
