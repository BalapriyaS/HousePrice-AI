"""Prediction helpers using the saved Scikit-learn pipeline and metadata."""

from __future__ import annotations

from typing import Any, Dict

import pandas as pd


def predict_house_price(bundle: Dict[str, Any], user_inputs: Dict[str, Any]) -> Dict[str, Any]:
    """Validate user inputs and compute a real prediction from the saved pipeline."""
    pipeline = bundle.get("pipeline")
    features = bundle.get("selected_features", [])
    num_features = set(bundle.get("numerical_features", []))

    if pipeline is None or not features:
        raise ValueError("No trained pipeline available. Train or load a model first.")

    row_dict: Dict[str, Any] = {}
    for feat in features:
        if feat not in user_inputs or user_inputs[feat] is None or user_inputs[feat] == "":
            raise ValueError(f"Missing required feature input: '{feat}'.")
        if feat in num_features:
            try:
                value = float(user_inputs[feat])
            except (TypeError, ValueError) as exc:
                raise ValueError(f"Feature '{feat}' must be a valid number.") from exc
            if value < 0 and any(k in feat.lower() for k in ["area", "sqft", "bed", "bath", "floor", "age", "garage"]):
                raise ValueError(f"Feature '{feat}' cannot be negative.")
            row_dict[feat] = value
        else:
            row_dict[feat] = str(user_inputs[feat]).strip()

    input_df = pd.DataFrame([row_dict], columns=features)
    prediction = float(pipeline.predict(input_df)[0])
    rmse = float(bundle.get("metrics", {}).get("rmse", 0.0))

    return {
        "predicted_price": round(max(0.0, prediction), 2),
        "lower_estimate": round(max(0.0, prediction - rmse), 2),
        "upper_estimate": round(max(0.0, prediction + rmse), 2),
        "currency_symbol": bundle.get("currency_symbol", "₹"),
        "target_column": bundle.get("target_column", "price"),
        "inputs": row_dict,
    }
