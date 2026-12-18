"""Data cleaning pipeline using Pandas and NumPy."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, List

import numpy as np
import pandas as pd


@dataclass
class CleaningReport:
    """Structured audit report describing before/after cleaning metrics."""

    rows_before: int
    rows_after: int
    missing_before: int
    missing_after: int
    missing_handled: int
    duplicates_removed: int
    invalid_values_fixed: int
    outliers_detected: int
    outliers_handled: int
    actions: List[str] = field(default_factory=list)
    column_outliers: Dict[str, int] = field(default_factory=dict)


def detect_outliers_iqr(series: pd.Series, factor: float = 1.5) -> pd.Series:
    """Return boolean mask identifying statistical outliers via IQR."""
    clean = pd.to_numeric(series, errors="coerce").dropna()
    if len(clean) < 4:
        return pd.Series(False, index=series.index)
    q1 = clean.quantile(0.25)
    q3 = clean.quantile(0.75)
    iqr = q3 - q1
    if iqr == 0:
        return pd.Series(False, index=series.index)
    lower = q1 - factor * iqr
    upper = q3 + factor * iqr
    numeric = pd.to_numeric(series, errors="coerce")
    return (numeric < lower) | (numeric > upper)


def clean_dataset(
    df: pd.DataFrame,
    target_col: str,
    numeric_strategy: str = "median",
    categorical_strategy: str = "mode",
    remove_duplicates: bool = True,
    fix_invalid_values: bool = True,
    outlier_action: str = "cap",
    iqr_factor: float = 1.5,
) -> tuple[pd.DataFrame, CleaningReport]:
    """Execute reproducible data cleaning while preserving the original DataFrame."""
    cleaned = df.copy()
    rows_before = len(cleaned)
    missing_before = int(cleaned.isna().sum().sum())
    actions: List[str] = []

    # 1. Trim whitespace and coerce inconsistent numeric strings
    for col in cleaned.columns:
        if cleaned[col].dtype == "object":
            cleaned[col] = cleaned[col].apply(
                lambda x: x.strip() if isinstance(x, str) else x
            )
            cleaned[col] = cleaned[col].replace({"": np.nan, "NA": np.nan, "N/A": np.nan, "null": np.nan, "None": np.nan})
            converted = pd.to_numeric(cleaned[col], errors="coerce")
            non_null_orig = cleaned[col].notna().sum()
            if non_null_orig > 0 and converted.notna().sum() / non_null_orig >= 0.9:
                cleaned[col] = converted
                actions.append(f"Coerced column '{col}' to numeric type.")

    # 2. Remove exact duplicate rows
    duplicates_removed = 0
    if remove_duplicates:
        dup_count = int(cleaned.duplicated().sum())
        if dup_count > 0:
            cleaned = cleaned.drop_duplicates().reset_index(drop=True)
            duplicates_removed = dup_count
            actions.append(f"Removed {duplicates_removed} duplicate record(s).")

    # 3. Drop rows where target column is missing or non-positive
    if target_col in cleaned.columns:
        cleaned[target_col] = pd.to_numeric(cleaned[target_col], errors="coerce")
        bad_target = cleaned[target_col].isna() | (cleaned[target_col] <= 0)
        if bad_target.any():
            n_bad = int(bad_target.sum())
            cleaned = cleaned.loc[~bad_target].reset_index(drop=True)
            actions.append(f"Dropped {n_bad} row(s) with missing or non-positive '{target_col}'.")

    # 4. Detect & fix invalid negative values in physical property features
    invalid_values_fixed = 0
    num_cols = cleaned.select_dtypes(include=[np.number]).columns.tolist()
    non_negative_keywords = ["area", "sqft", "bed", "bath", "floor", "garage", "age", "year", "price", "lot", "room", "parking"]
    if fix_invalid_values:
        for col in num_cols:
            if col == target_col:
                continue
            if any(k in col.lower() for k in non_negative_keywords):
                neg_mask = cleaned[col] < 0
                if neg_mask.any():
                    count = int(neg_mask.sum())
                    cleaned.loc[neg_mask, col] = np.nan
                    invalid_values_fixed += count
                    actions.append(f"Replaced {count} negative invalid value(s) in '{col}' for imputation.")

    # 5. Impute missing numerical values
    for col in num_cols:
        miss_count = int(cleaned[col].isna().sum())
        if miss_count > 0:
            if numeric_strategy == "mean":
                fill_val = float(cleaned[col].mean())
            elif numeric_strategy == "mode":
                mode_series = cleaned[col].mode(dropna=True)
                fill_val = float(mode_series.iloc[0]) if not mode_series.empty else float(cleaned[col].median())
            else:
                fill_val = float(cleaned[col].median())
            cleaned[col] = cleaned[col].fillna(fill_val)
            actions.append(f"Imputed {miss_count} missing value(s) in '{col}' using {numeric_strategy} ({fill_val:.2f}).")

    # 6. Impute missing categorical values
    cat_cols = [c for c in cleaned.columns if c not in num_cols]
    for col in cat_cols:
        miss_count = int(cleaned[col].isna().sum())
        if miss_count > 0:
            if categorical_strategy == "unknown":
                fill_val = "Unknown"
            else:
                mode_series = cleaned[col].mode(dropna=True)
                fill_val = str(mode_series.iloc[0]) if not mode_series.empty else "Unknown"
            cleaned[col] = cleaned[col].fillna(fill_val)
            actions.append(f"Imputed {miss_count} missing value(s) in '{col}' with '{fill_val}'.")

    # 7. Outlier detection and optional capping/removal using IQR
    column_outliers: Dict[str, int] = {}
    combined_outlier_mask = pd.Series(False, index=cleaned.index)
    outliers_handled = 0

    for col in num_cols:
        mask = detect_outliers_iqr(cleaned[col], factor=iqr_factor)
        count = int(mask.sum())
        if count > 0:
            column_outliers[col] = count
            combined_outlier_mask = combined_outlier_mask | mask
            if outlier_action == "cap":
                q1 = cleaned[col].quantile(0.25)
                q3 = cleaned[col].quantile(0.75)
                iqr = q3 - q1
                cleaned[col] = cleaned[col].clip(lower=q1 - iqr_factor * iqr, upper=q3 + iqr_factor * iqr)
                outliers_handled += count

    outliers_detected = int(combined_outlier_mask.sum())
    if outlier_action == "remove" and outliers_detected > 0:
        cleaned = cleaned.loc[~combined_outlier_mask].reset_index(drop=True)
        outliers_handled = outliers_detected
        actions.append(f"Removed {outliers_detected} row(s) containing IQR outliers.")
    elif outlier_action == "cap" and outliers_handled > 0:
        actions.append(f"Winsorized (capped) {outliers_handled} IQR outlier value(s) across {len(column_outliers)} column(s).")
    elif outlier_action == "keep" and outliers_detected > 0:
        actions.append(f"Retained {outliers_detected} flagged outlier row(s) without modification.")

    missing_after = int(cleaned.isna().sum().sum())
    report = CleaningReport(
        rows_before=rows_before,
        rows_after=len(cleaned),
        missing_before=missing_before,
        missing_after=missing_after,
        missing_handled=max(0, missing_before - missing_after) + invalid_values_fixed,
        duplicates_removed=duplicates_removed,
        invalid_values_fixed=invalid_values_fixed,
        outliers_detected=outliers_detected,
        outliers_handled=outliers_handled,
        actions=actions,
        column_outliers=column_outliers,
    )
    return cleaned, report
