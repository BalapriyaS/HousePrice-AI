"""Model evaluation metrics and diagnostic visualizations."""

from __future__ import annotations

from typing import Dict

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

NAVY = "#0F172A"
BLUE = "#1D4ED8"
SLATE = "#64748B"


def calculate_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, float]:
    """Compute real held-out regression evaluation metrics."""
    r2 = float(r2_score(y_true, y_pred))
    mae = float(mean_absolute_error(y_true, y_pred))
    mse = float(mean_squared_error(y_true, y_pred))
    rmse = float(np.sqrt(mse))
    return {
        "r2": round(r2, 4),
        "mae": round(mae, 2),
        "mse": round(mse, 2),
        "rmse": round(rmse, 2),
    }


def plot_actual_vs_predicted(eval_df: pd.DataFrame, target_col: str):
    """Scatter plot comparing actual test prices with predicted prices."""
    fig, ax = plt.subplots(figsize=(7.5, 4.4))
    ax.scatter(eval_df["Actual"], eval_df["Predicted"], alpha=0.72, color=BLUE, edgecolor="white", s=44)
    min_val = min(eval_df["Actual"].min(), eval_df["Predicted"].min())
    max_val = max(eval_df["Actual"].max(), eval_df["Predicted"].max())
    ax.plot([min_val, max_val], [min_val, max_val], color=NAVY, linestyle="--", linewidth=1.6, label="Perfect Prediction")
    ax.set_title(f"Actual vs Predicted ({target_col})", fontsize=12, fontweight="bold", color=NAVY)
    ax.set_xlabel("Actual Price", color=SLATE)
    ax.set_ylabel("Predicted Price", color=SLATE)
    ax.legend(frameon=False)
    fig.tight_layout()
    return fig


def plot_residuals_distribution(eval_df: pd.DataFrame):
    """Histogram with KDE overlay of prediction residuals."""
    fig, ax = plt.subplots(figsize=(7.5, 4.0))
    sns.histplot(eval_df["Residual"], kde=True, color=BLUE, alpha=0.8, edgecolor="white", ax=ax)
    ax.axvline(0, color=NAVY, linestyle="--", linewidth=1.5, label="Zero Error")
    ax.set_title("Residual Error Distribution", fontsize=12, fontweight="bold", color=NAVY)
    ax.set_xlabel("Actual - Predicted", color=SLATE)
    ax.set_ylabel("Count", color=SLATE)
    ax.legend(frameon=False)
    fig.tight_layout()
    return fig


def get_metric_explanations() -> Dict[str, str]:
    """Plain-language explanations for regression evaluation metrics."""
    return {
        "R² Score": "Explains the proportion of price variance captured by the model (1.0 is perfect).",
        "MAE": "Average absolute rupee/dollar difference between predicted and actual house prices.",
        "MSE": "Average of squared errors; penalizes large misses much more heavily than small ones.",
        "RMSE": "Square root of MSE expressed in the same currency unit as house price.",
    }
