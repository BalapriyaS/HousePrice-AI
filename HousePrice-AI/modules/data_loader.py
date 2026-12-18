"""Data loading, schema inspection, and target currency detection utilities."""

from __future__ import annotations

import io
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
import pandas as pd


SAMPLE_DATASET_PATH = Path(__file__).resolve().parent.parent / "data" / "sample_housing.csv"


def load_csv_dataset(file_source) -> Tuple[pd.DataFrame, str]:
    """Load a housing dataset from an uploaded Streamlit file or local path."""
    if isinstance(file_source, (str, Path)):
        path = Path(file_source)
        if not path.exists():
            raise FileNotFoundError(f"Dataset file not found: {path}")
        df = pd.read_csv(path)
        return df, path.name

    name = getattr(file_source, "name", "uploaded_dataset.csv")
    raw_bytes = file_source.getvalue() if hasattr(file_source, "getvalue") else file_source.read()
    try:
        df = pd.read_csv(io.BytesIO(raw_bytes))
    except UnicodeDecodeError:
        df = pd.read_csv(io.BytesIO(raw_bytes), encoding="latin-1")

    if df.empty or len(df.columns) < 2:
        raise ValueError("Uploaded CSV must contain at least 2 columns and 1 data row.")
    return df, name


def load_sample_dataset() -> Tuple[pd.DataFrame, str]:
    """Load the bundled sample residential housing dataset."""
    return load_csv_dataset(SAMPLE_DATASET_PATH)


def detect_column_types(df: pd.DataFrame) -> Dict[str, List[str]]:
    """Split columns into numerical and categorical lists."""
    numerical_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    categorical_cols = [col for col in df.columns if col not in numerical_cols]
    return {
        "numerical": numerical_cols,
        "categorical": categorical_cols,
    }


def detect_target_column(df: pd.DataFrame) -> Optional[str]:
    """Heuristically identify a likely house price target column."""
    numerical_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    if not numerical_cols:
        return None
    priority_terms = ["price", "saleprice", "cost", "value", "amount", "rent"]
    for col in numerical_cols:
        lower = col.lower()
        if any(term in lower for term in priority_terms):
            return col
    return numerical_cols[-1]


def detect_currency_symbol(target_col: str, series: pd.Series) -> str:
    """Detect currency symbol from target column name or value range."""
    lower = target_col.lower()
    if any(k in lower for k in ["inr", "rs", "rupee", "lakh", "crore"]):
        return "₹"
    if any(k in lower for k in ["usd", "dollar"]):
        return "$"
    if any(k in lower for k in ["eur", "euro"]):
        return "€"
    if any(k in lower for k in ["gbp", "pound"]):
        return "£"
    median_val = pd.to_numeric(series, errors="coerce").median()
    if pd.notna(median_val) and median_val >= 1_000_000:
        return "₹"
    return "$"


def format_currency(value: float, symbol: str = "₹") -> str:
    """Format house prices cleanly with Indian grouping for INR."""
    if value is None or (isinstance(value, float) and np.isnan(value)):
        return "N/A"
    abs_val = abs(value)
    sign = "-" if value < 0 else ""
    if symbol == "₹":
        if abs_val >= 10_000_000:
            return f"{sign}₹{abs_val / 10_000_000:.2f} Cr"
        if abs_val >= 100_000:
            return f"{sign}₹{abs_val / 100_000:.2f} L"
        return f"{sign}₹{abs_val:,.0f}"
    return f"{sign}{symbol}{abs_val:,.0f}"


def get_dataset_profile(df: pd.DataFrame) -> Dict:
    """Compute column schema, missing values, duplicates, and descriptive stats."""
    col_types = detect_column_types(df)
    schema_rows = []
    for col in df.columns:
        missing_count = int(df[col].isna().sum())
        schema_rows.append(
            {
                "Column": col,
                "Type": "Numerical" if col in col_types["numerical"] else "Categorical",
                "Pandas dtype": str(df[col].dtype),
                "Missing": missing_count,
                "Missing %": round((missing_count / max(len(df), 1)) * 100, 2),
                "Unique Values": int(df[col].nunique(dropna=True)),
            }
        )

    return {
        "rows": int(df.shape[0]),
        "columns": int(df.shape[1]),
        "duplicates": int(df.duplicated().sum()),
        "total_missing": int(df.isna().sum().sum()),
        "numerical_columns": col_types["numerical"],
        "categorical_columns": col_types["categorical"],
        "schema_df": pd.DataFrame(schema_rows),
        "describe_df": df.describe(include="number").T.round(2) if col_types["numerical"] else pd.DataFrame(),
    }


def get_sample_template_csv() -> str:
    """Return a clean downloadable CSV template string."""
    return (
        "living_area_sqft,bedrooms,bathrooms,lot_area_sqft,property_age_yrs,floors,garage_capacity,location,property_type,condition,price_inr\n"
        "1450,3,2,1600,6,1,1,Bengaluru,Apartment,Good,12800000\n"
        "2200,4,3,3100,3,2,2,Pune,Independent House,Excellent,19500000\n"
        "980,2,2,1050,14,1,1,Hyderabad,Apartment,Fair,6400000\n"
    )
