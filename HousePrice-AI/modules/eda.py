"""Exploratory Data Analysis charts using Matplotlib and Seaborn."""

from __future__ import annotations

from typing import List, Optional

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns

sns.set_theme(style="whitegrid", palette="deep")
NAVY = "#0F172A"
BLUE = "#1D4ED8"
SLATE = "#64748B"


def plot_price_distribution(df: pd.DataFrame, target_col: str):
    """Histogram with KDE overlay for the house price distribution."""
    fig, ax = plt.subplots(figsize=(8, 4.2))
    values = pd.to_numeric(df[target_col], errors="coerce").dropna()
    sns.histplot(values, kde=True, color=BLUE, edgecolor="white", alpha=0.82, ax=ax)
    ax.axvline(values.mean(), color=NAVY, linestyle="--", linewidth=1.4, label=f"Mean: {values.mean():,.0f}")
    ax.axvline(values.median(), color="#15803D", linestyle=":", linewidth=1.6, label=f"Median: {values.median():,.0f}")
    ax.set_title(f"Distribution of {target_col}", fontsize=12, fontweight="bold", color=NAVY)
    ax.set_xlabel(target_col, color=SLATE)
    ax.set_ylabel("Property Count", color=SLATE)
    ax.legend(frameon=False)
    fig.tight_layout()
    return fig


def plot_price_boxplot(df: pd.DataFrame, target_col: str):
    """Horizontal box plot highlighting quartiles and outliers."""
    fig, ax = plt.subplots(figsize=(8, 2.8))
    values = pd.to_numeric(df[target_col], errors="coerce").dropna()
    sns.boxplot(x=values, color="#BFDBFE", linecolor=NAVY, ax=ax)
    ax.set_title(f"Price Spread & Outlier Profile ({target_col})", fontsize=12, fontweight="bold", color=NAVY)
    ax.set_xlabel(target_col, color=SLATE)
    fig.tight_layout()
    return fig


def plot_area_vs_price(df: pd.DataFrame, area_col: str, target_col: str):
    """Scatter plot of living area versus house price with regression line."""
    fig, ax = plt.subplots(figsize=(8, 4.4))
    sns.regplot(
        data=df,
        x=area_col,
        y=target_col,
        scatter_kws={"alpha": 0.65, "s": 36, "color": BLUE},
        line_kws={"color": NAVY, "linewidth": 1.8},
        ax=ax,
    )
    ax.set_title(f"{area_col} vs {target_col}", fontsize=12, fontweight="bold", color=NAVY)
    ax.set_xlabel(area_col, color=SLATE)
    ax.set_ylabel(target_col, color=SLATE)
    fig.tight_layout()
    return fig


def plot_category_average_price(df: pd.DataFrame, category_col: str, target_col: str):
    """Bar chart showing average target price grouped by a categorical or discrete feature."""
    fig, ax = plt.subplots(figsize=(8, 4.2))
    grouped = df.groupby(category_col, dropna=True)[target_col].mean().sort_values(ascending=False)
    sns.barplot(x=grouped.index.astype(str), y=grouped.values, color=BLUE, ax=ax)
    ax.set_title(f"Average {target_col} by {category_col}", fontsize=12, fontweight="bold", color=NAVY)
    ax.set_xlabel(category_col, color=SLATE)
    ax.set_ylabel(f"Mean {target_col}", color=SLATE)
    plt.xticks(rotation=25, ha="right")
    fig.tight_layout()
    return fig


def plot_correlation_heatmap(df: pd.DataFrame):
    """Correlation matrix heatmap for numerical columns."""
    num_df = df.select_dtypes(include=[np.number])
    if num_df.shape[1] < 2:
        return None
    corr = num_df.corr()
    fig, ax = plt.subplots(figsize=(8.2, 6.2))
    sns.heatmap(
        corr,
        annot=True,
        fmt=".2f",
        cmap="RdBu_r",
        center=0,
        linewidths=0.5,
        cbar_kws={"shrink": 0.8},
        ax=ax,
    )
    ax.set_title("Feature Correlation Matrix", fontsize=12, fontweight="bold", color=NAVY)
    fig.tight_layout()
    return fig


def generate_eda_insights(
    df: pd.DataFrame,
    target_col: str,
    location_col: Optional[str] = None,
    area_col: Optional[str] = None,
) -> List[str]:
    """Generate concise data-backed insights directly from the uploaded dataset."""
    insights: List[str] = []
    target = pd.to_numeric(df[target_col], errors="coerce").dropna()
    if target.empty:
        return ["No numeric target values are available to summarize."]

    skew = target.skew()
    skew_label = "right-skewed" if skew > 0.5 else "left-skewed" if skew < -0.5 else "roughly symmetric"
    insights.append(
        f"'{target_col}' is {skew_label} (skewness {skew:.2f}), with median {target.median():,.0f} vs mean {target.mean():,.0f}."
    )

    num_cols = [c for c in df.select_dtypes(include=[np.number]).columns if c != target_col]
    if num_cols:
        corrs = df[num_cols].corrwith(df[target_col]).dropna().abs().sort_values(ascending=False)
        if not corrs.empty:
            top_feat = corrs.index[0]
            signed_r = df[top_feat].corr(df[target_col])
            direction = "positively" if signed_r >= 0 else "negatively"
            insights.append(
                f"'{top_feat}' has the strongest linear correlation with price (r = {signed_r:.3f}, {direction} correlated)."
            )

    if area_col and area_col in df.columns and area_col != target_col:
        r_area = df[area_col].corr(df[target_col])
        if pd.notna(r_area):
            insights.append(f"Living area ({area_col}) correlates with price at r = {r_area:.3f}.")

    if location_col and location_col in df.columns:
        loc_means = df.groupby(location_col)[target_col].mean().sort_values(ascending=False)
        if len(loc_means) >= 2:
            insights.append(
                f"Highest average price appears in '{loc_means.index[0]}' ({loc_means.iloc[0]:,.0f}), "
                f"which is {loc_means.iloc[0] / max(loc_means.iloc[-1], 1):.2f}x '{loc_means.index[-1]}'."
            )
    return insights
