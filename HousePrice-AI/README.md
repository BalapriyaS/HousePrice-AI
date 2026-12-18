# HousePrice AI — Intelligent House Price Prediction System

An end-to-end Machine Learning web application that predicts residential house prices from property attributes using **Linear Regression** (`scikit-learn`), built for the Week 4 AI & ML internship assignment.

## Project Overview

HousePrice AI provides a complete data science workflow in a clean, enterprise analytics interface: from CSV ingestion and schema inspection to data cleaning, exploratory data analysis (EDA), feature engineering, Linear Regression training with an 80:20 split, test-set evaluation, Joblib model persistence, and interactive price prediction.

## Problem Statement

Residential real estate pricing depends on multiple interacting variables such as living area, lot size, bedrooms, bathrooms, property age, construction condition, and city/location. Manual estimation is subjective and inconsistent. This system trains an interpretable Ordinary Least Squares Linear Regression model on real uploaded CSV datasets to produce transparent, reproducible price estimates.

## Objectives

1. Support arbitrary residential housing CSV datasets with automatic numerical/categorical detection and target column selection.
2. Perform reproducible data cleaning using Pandas and NumPy while preserving the raw uploaded dataset.
3. Generate dynamic Exploratory Data Analysis visualizations using Matplotlib and Seaborn.
4. Engineer a leak-free Scikit-learn preprocessing pipeline (`SimpleImputer`, `StandardScaler`, `OneHotEncoder`, `ColumnTransformer`).
5. Train a Linear Regression model (`80:20` train/test split, `random_state=42`) and evaluate it honestly on held-out test records.
6. Persist the full trained pipeline and metadata using Joblib for repeatable predictions without retraining.

## Key Features

- **Overview Dashboard**: Real KPIs (property count, average, median, min, max, feature count, model status, R²) and core pricing charts.
- **Dataset Explorer**: Drag-and-drop CSV upload, schema table, missing/duplicate audit, descriptive statistics, target column picker, and sample CSV template download.
- **Data Cleaning**: Mean/median/mode numeric imputation, categorical imputation, duplicate removal, invalid negative value correction, IQR outlier detection & capping/removal, and before/after audit log.
- **Exploratory Data Analysis**: Histogram, box plot, living area vs price scatter plot with trendline, bedroom-wise and location-wise averages, correlation heatmap, and auto-generated dataset insights.
- **Feature Engineering**: Correlation ranking, dynamic feature selector, numerical scaling toggle, and one-hot encoding pipeline builder.
- **Model Training**: Real `sklearn.linear_model.LinearRegression` pipeline with coefficient inspection and training timing.
- **House Price Prediction**: Dynamic input form generated from trained features, input validation, INR (`₹`) or dataset currency formatting, and RMSE confidence band.
- **Model Evaluation**: Actual R², MAE, MSE, RMSE metrics, plain-language explanations, Actual vs Predicted scatter plot, and residual error distribution.
- **Model Management**: Joblib persistence status, metadata table, and one-click loading of saved models from disk.

## Machine Learning Methodology

1. **Train/Test Split**: `train_test_split(X, y, test_size=0.2, random_state=42)`
2. **Numerical Pipeline**: `SimpleImputer(strategy="median")` → `StandardScaler()`
3. **Categorical Pipeline**: `SimpleImputer(strategy="most_frequent")` → `OneHotEncoder(handle_unknown="ignore")`
4. **Estimator**: `LinearRegression()` (Ordinary Least Squares)
5. **Persistence**: Entire fitted `Pipeline` plus metadata saved via `joblib.dump()` to `models/saved_model.joblib`.

## Dataset Description

The bundled `data/sample_housing.csv` contains 356 residential property records across 8 Indian metropolitan markets with columns:
`living_area_sqft`, `bedrooms`, `bathrooms`, `lot_area_sqft`, `property_age_yrs`, `floors`, `garage_capacity`, `location`, `property_type`, `condition`, and `price_inr`.
It intentionally includes realistic missing values, duplicate rows, invalid negative entries, and luxury outliers so the data cleaning workflow demonstrates measurable results.

## Technology Stack

- **Language**: Python 3.10+
- **ML & Data**: Pandas, NumPy, Scikit-learn, Joblib
- **Visualization**: Matplotlib, Seaborn
- **Frontend**: Streamlit
- **Tooling**: VS Code, Google Colab, GitHub

## Project Architecture

```text
HousePrice-AI/
├── app.py
├── requirements.txt
├── README.md
├── .gitignore
├── modules/
│   ├── __init__.py
│   ├── data_loader.py
│   ├── data_cleaning.py
│   ├── eda.py
│   ├── feature_engineering.py
│   ├── model_training.py
│   ├── prediction.py
│   └── model_evaluation.py
├── models/
│   └── saved_model.joblib
├── data/
│   └── sample_housing.csv
└── screenshots/
```

## Installation Instructions

```bash
git clone <your-repo-url>
cd HousePrice-AI
python -m venv venv
source venv/bin/activate   # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

## Execution Instructions

```bash
streamlit run app.py
```

The application will open automatically in your browser at `http://localhost:8501`.

## Model Evaluation Explanation

- **R² Score**: Measures the fraction of variance in house prices explained by the model (`1.0` is an exact fit).
- **MAE (Mean Absolute Error)**: Average absolute difference between predicted and actual prices in the dataset currency.
- **MSE (Mean Squared Error)**: Average squared prediction error, emphasizing larger deviations.
- **RMSE (Root Mean Squared Error)**: Square root of MSE, interpretable directly as typical prediction error in currency units.

## Screenshots

Place exported dashboard screenshots in the `screenshots/` folder and embed them here:
- `screenshots/overview_dashboard.png`
- `screenshots/eda_analysis.png`
- `screenshots/model_evaluation.png`
- `screenshots/prediction_interface.png`

## Future Enhancements

- Add regularized linear models (Ridge, Lasso, ElasticNet) and k-fold cross-validation comparison.
- Support geospatial neighborhood encoding and price-per-sq-ft trend forecasting.
- Add downloadable PDF valuation reports for predicted properties.
- Deploy to Streamlit Community Cloud or Dockerized REST API (FastAPI).
