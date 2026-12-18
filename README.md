# 🏡 HousePrice AI – Intelligent House Price Prediction System

## 📌 Project Overview

HousePrice AI is a machine learning-based web application designed to estimate house prices based on various property features. It uses **Linear Regression** to predict property prices by analysing housing data such as living area, number of bedrooms, bathrooms, location, property age, and other relevant factors.

The application provides an interactive interface built with Streamlit, allowing users to explore housing datasets, perform data analysis, train machine learning models, evaluate model performance, and predict house prices.

## 🎯 Objectives

- Develop a machine learning model for house price prediction.
- Perform data preprocessing and handle missing values.
- Explore housing data through visualizations.
- Apply Linear Regression for predictive modelling.
- Evaluate model performance using regression metrics.
- Provide an interactive interface for property price estimation.

## ✨ Key Features

1. **Overview Dashboard** – Displays property statistics and dataset insights.
2. **Dataset Explorer** – Allows users to explore housing datasets.
3. **Data Cleaning** – Handles missing values and duplicate records.
4. **Exploratory Data Analysis** – Visualizes price distributions and property trends.
5. **Feature Engineering** – Prepares numerical and categorical features for machine learning.
6. **Model Training** – Trains a Linear Regression model using an 80:20 train-test split.
7. **House Price Prediction** – Estimates property prices using user-provided inputs.
8. **Model Evaluation** – Evaluates predictions using R², MAE, MSE, and RMSE.
9. **Model Management** – Supports saving and loading trained models.

## 🛠️ Technologies Used

- **Programming Language:** Python
- **Frontend / Web Framework:** Streamlit
- **Machine Learning:** Scikit-learn
- **Data Processing:** Pandas, NumPy
- **Data Visualization:** Matplotlib, Seaborn
- **Model Persistence:** Joblib

## 📊 Dataset Features

The model uses the following input features:

- Living Area (sqft)
- Bedrooms
- Bathrooms
- Lot Area (sqft)
- Property Age (years)
- Floors
- Garage Capacity
- Location
- Property Type
- Property Condition

**Target Variable:** House Price (INR)

## 🤖 Machine Learning Algorithm

**Linear Regression**

Linear Regression is used to identify relationships between property features and house prices. The model learns from historical housing data and estimates prices for new property inputs.

### Model Evaluation Metrics

- R² Score
- Mean Absolute Error (MAE)
- Mean Squared Error (MSE)
- Root Mean Squared Error (RMSE)

## 📂 Project Structure

```text
HousePrice-AI/
│
├── app.py
├── requirements.txt
├── README.md
├── .gitignore
│
├── data/
│   └── sample_housing.csv
│
├── models/
│   └── saved_model.joblib
│
├── modules/
│   ├── __init__.py
│   ├── data_loader.py
│   ├── data_cleaning.py
│   ├── eda.py
│   ├── feature_engineering.py
│   ├── model_training.py
│   ├── prediction.py
│   └── model_evaluation.py
│
└── screenshots/
```

## ⚙️ Installation and Setup

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### 2. Navigate to the Project Folder

```bash
cd HousePrice-AI
```

### 3. Create a Virtual Environment

```bash
python -m venv venv
```

### 4. Activate the Virtual Environment

**Windows:**

```bash
venv\Scripts\activate
```

### 5. Install Dependencies

```bash
pip install -r requirements.txt
```

### 6. Run the Application

```bash
streamlit run app.py
```

The application will open in your browser at:

`http://localhost:8501`

## 📈 Expected Outcome

The application provides an interactive machine learning environment where users can analyse housing data, train a regression model, evaluate its performance, and estimate property prices based on selected features.

## 🚀 Future Enhancements

- Integrate larger and more diverse real-world housing datasets.
- Experiment with advanced regression algorithms.
- Improve prediction accuracy through feature optimization.
- Deploy the application as a cloud-based web service.
- Add interactive comparisons between different machine learning models.


---

**Developed with Python, Machine Learning and Streamlit.**
