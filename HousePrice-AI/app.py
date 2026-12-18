"""HousePrice AI — Intelligent House Price Prediction System (Streamlit App)."""

from __future__ import annotations

import pandas as pd
import streamlit as st

from modules.data_cleaning import clean_dataset
from modules.data_loader import (
    detect_currency_symbol,
    detect_target_column,
    format_currency,
    get_dataset_profile,
    get_sample_template_csv,
    load_csv_dataset,
    load_sample_dataset,
)
from modules.eda import (
    generate_eda_insights,
    plot_area_vs_price,
    plot_category_average_price,
    plot_correlation_heatmap,
    plot_price_boxplot,
    plot_price_distribution,
)
from modules.feature_engineering import compute_target_correlations, describe_features
from modules.model_evaluation import (
    get_metric_explanations,
    plot_actual_vs_predicted,
    plot_residuals_distribution,
)
from modules.model_training import (
    DEFAULT_MODEL_PATH,
    load_model_bundle,
    save_model_bundle,
    train_linear_regression_model,
)
from modules.prediction import predict_house_price

st.set_page_config(
    page_title="HousePrice AI — Intelligent House Price Prediction System",
    layout="wide",
    initial_sidebar_state="expanded",
)

# Clean enterprise real estate analytics styling
st.markdown(
    """
    <style>
    .stApp { background-color: #F8FAFC; color: #0F172A; }
    h1, h2, h3 { color: #0F172A !important; font-weight: 700 !important; }
    section[data-testid="stSidebar"] {
        background-color: #FFFFFF;
        border-right: 1px solid #E2E8F0;
    }
    div[data-testid="stMetric"] {
        background-color: #FFFFFF;
        border: 1px solid #E2E8F0;
        border-radius: 10px;
        padding: 14px 16px;
    }
    .stButton > button[kind="primary"] {
        background-color: #1D4ED8;
        border-color: #1D4ED8;
        color: #FFFFFF;
    }
    </style>
    """,
    unsafe_allow_html=True,
)


def init_session_state() -> None:
    if "raw_df" not in st.session_state:
        try:
            df, name = load_sample_dataset()
            st.session_state.raw_df = df
            st.session_state.dataset_name = name
            st.session_state.target_col = detect_target_column(df)
        except Exception:
            st.session_state.raw_df = None
            st.session_state.dataset_name = None
            st.session_state.target_col = None
    st.session_state.setdefault("cleaned_df", None)
    st.session_state.setdefault("cleaning_report", None)
    st.session_state.setdefault("selected_features", [])
    st.session_state.setdefault("model_bundle", None)
    st.session_state.setdefault("last_prediction", None)


def get_active_df() -> pd.DataFrame | None:
    return st.session_state.cleaned_df if st.session_state.cleaned_df is not None else st.session_state.raw_df


init_session_state()

NAV_ITEMS = [
    "Overview Dashboard",
    "Dataset Explorer",
    "Data Cleaning",
    "Exploratory Data Analysis",
    "Feature Engineering",
    "Model Training",
    "House Price Prediction",
    "Model Evaluation",
    "Model Management",
]

with st.sidebar:
    st.title("HousePrice AI")
    st.caption("Linear Regression Analytics Platform")
    st.divider()
    page = st.radio("Navigation", NAV_ITEMS, label_visibility="collapsed")
    st.divider()
    st.caption(f"Dataset: {st.session_state.dataset_name or 'None loaded'}")
    st.caption(f"Model: {'Trained' if st.session_state.model_bundle else 'Not trained'}")

df_active = get_active_df()
target_col = st.session_state.target_col
currency = (
    detect_currency_symbol(target_col, df_active[target_col])
    if df_active is not None and target_col and target_col in df_active.columns
    else "₹"
)

if page == "Overview Dashboard":
    st.title("Overview Dashboard")
    if df_active is None or not target_col:
        st.info("Upload a housing CSV in Dataset Explorer to populate the dashboard.")
    else:
        prices = pd.to_numeric(df_active[target_col], errors="coerce").dropna()
        bundle = st.session_state.model_bundle
        c1, c2, c3, c4 = st.columns(4)
        c1.metric("Total Properties", f"{len(df_active):,}")
        c2.metric("Average Price", format_currency(prices.mean(), currency))
        c3.metric("Median Price", format_currency(prices.median(), currency))
        c4.metric("Features", f"{len(df_active.columns) - 1}")

        c5, c6, c7, c8 = st.columns(4)
        c5.metric("Minimum Price", format_currency(prices.min(), currency))
        c6.metric("Maximum Price", format_currency(prices.max(), currency))
        c7.metric("Model Status", "Trained" if bundle else "Not Trained")
        c8.metric("Test R² Score", f"{bundle['metrics']['r2']:.4f}" if bundle else "—")

        col_a, col_b = st.columns(2)
        with col_a:
            st.pyplot(plot_price_distribution(df_active, target_col))
        with col_b:
            loc_col = next((c for c in df_active.columns if "loc" in c.lower() or "city" in c.lower()), None)
            if loc_col:
                st.pyplot(plot_category_average_price(df_active, loc_col, target_col))

        col_c, col_d = st.columns(2)
        with col_c:
            area_col = next((c for c in df_active.columns if "area" in c.lower() or "sqft" in c.lower()), None)
            if area_col:
                st.pyplot(plot_area_vs_price(df_active, area_col, target_col))
        with col_d:
            bed_col = next((c for c in df_active.columns if "bed" in c.lower()), None)
            if bed_col:
                st.pyplot(plot_category_average_price(df_active, bed_col, target_col))

        heatmap_fig = plot_correlation_heatmap(df_active)
        if heatmap_fig is not None:
            st.pyplot(heatmap_fig)

elif page == "Dataset Explorer":
    st.title("Dataset Explorer")
    uploaded = st.file_uploader("Upload Housing CSV Dataset", type=["csv"])
    col_btn1, col_btn2 = st.columns([1, 2])
    with col_btn1:
        st.download_button(
            "Download Sample CSV Template",
            data=get_sample_template_csv(),
            file_name="housing_template.csv",
            mime="text/csv",
        )
    if uploaded is not None:
        try:
            new_df, new_name = load_csv_dataset(uploaded)
            st.session_state.raw_df = new_df
            st.session_state.dataset_name = new_name
            st.session_state.cleaned_df = None
            st.session_state.cleaning_report = None
            st.session_state.target_col = detect_target_column(new_df)
            st.session_state.selected_features = []
            st.success(f"Loaded '{new_name}' ({len(new_df):,} rows, {len(new_df.columns)} columns).")
            df_active = new_df
        except Exception as exc:
            st.error(f"Could not read CSV file: {exc}")

    raw_df = st.session_state.raw_df
    if raw_df is not None:
        profile = get_dataset_profile(raw_df)
        m1, m2, m3, m4 = st.columns(4)
        m1.metric("Rows", f"{profile['rows']:,}")
        m2.metric("Columns", f"{profile['columns']}")
        m3.metric("Missing Cells", f"{profile['total_missing']:,}")
        m4.metric("Duplicate Rows", f"{profile['duplicates']:,}")

        num_cols = profile["numerical_columns"]
        if num_cols:
            default_idx = num_cols.index(st.session_state.target_col) if st.session_state.target_col in num_cols else 0
            selected_target = st.selectbox("Select Target Price Column", num_cols, index=default_idx)
            st.session_state.target_col = selected_target

        st.subheader("Dataset Preview")
        st.dataframe(raw_df.head(50), use_container_width=True)
        st.subheader("Column Schema & Missing Values")
        st.dataframe(profile["schema_df"], use_container_width=True)
        if not profile["describe_df"].empty:
            st.subheader("Descriptive Statistics")
            st.dataframe(profile["describe_df"], use_container_width=True)

elif page == "Data Cleaning":
    st.title("Data Cleaning")
    raw_df = st.session_state.raw_df
    if raw_df is None or not target_col:
        st.warning("Load a dataset and select a target column first.")
    else:
        c1, c2, c3, c4 = st.columns(4)
        num_strategy = c1.selectbox("Numerical Imputation", ["median", "mean", "mode"])
        cat_strategy = c2.selectbox("Categorical Imputation", ["mode", "unknown"])
        outlier_action = c3.selectbox("IQR Outlier Action", ["cap", "remove", "keep"])
        remove_dups = c4.checkbox("Remove Duplicates", value=True)
        fix_invalid = st.checkbox("Replace invalid negative property values", value=True)

        if st.button("Run Data Cleaning Pipeline", type="primary"):
            cleaned_df, report = clean_dataset(
                raw_df,
                target_col=target_col,
                numeric_strategy=num_strategy,
                categorical_strategy=cat_strategy,
                remove_duplicates=remove_dups,
                fix_invalid_values=fix_invalid,
                outlier_action=outlier_action,
            )
            st.session_state.cleaned_df = cleaned_df
            st.session_state.cleaning_report = report
            st.success("Data cleaning completed. Original dataset preserved intact.")

        report = st.session_state.cleaning_report
        if report is not None:
            m1, m2, m3, m4 = st.columns(4)
            m1.metric("Rows (Before → After)", f"{report.rows_before} → {report.rows_after}")
            m2.metric("Missing Handled", f"{report.missing_handled}")
            m3.metric("Duplicates Removed", f"{report.duplicates_removed}")
            m4.metric("Outliers Flagged", f"{report.outliers_detected}")

            with st.expander("Audit Log of Cleaning Actions", expanded=True):
                for action in report.actions:
                    st.write(f"- {action}")
            st.subheader("Cleaned Dataset Preview")
            st.dataframe(st.session_state.cleaned_df.head(50), use_container_width=True)

elif page == "Exploratory Data Analysis":
    st.title("Exploratory Data Analysis")
    if df_active is None or not target_col:
        st.warning("Load a dataset first.")
    else:
        loc_col = next((c for c in df_active.columns if "loc" in c.lower() or "city" in c.lower()), None)
        area_col = next((c for c in df_active.columns if "area" in c.lower() or "sqft" in c.lower()), None)
        bed_col = next((c for c in df_active.columns if "bed" in c.lower()), None)

        st.subheader("Automated Dataset Insights")
        for insight in generate_eda_insights(df_active, target_col, loc_col, area_col):
            st.write(f"- {insight}")

        col1, col2 = st.columns(2)
        with col1:
            st.pyplot(plot_price_distribution(df_active, target_col))
        with col2:
            st.pyplot(plot_price_boxplot(df_active, target_col))

        num_candidates = [c for c in df_active.select_dtypes(include="number").columns if c != target_col]
        if num_candidates:
            default_x = num_candidates.index(area_col) if area_col in num_candidates else 0
            chosen_x = st.selectbox("Select Numerical Feature vs Price", num_candidates, index=default_x)
            st.pyplot(plot_area_vs_price(df_active, chosen_x, target_col))

        col3, col4 = st.columns(2)
        with col3:
            if bed_col:
                st.pyplot(plot_category_average_price(df_active, bed_col, target_col))
        with col4:
            if loc_col:
                st.pyplot(plot_category_average_price(df_active, loc_col, target_col))

        heatmap = plot_correlation_heatmap(df_active)
        if heatmap is not None:
            st.pyplot(heatmap)

elif page == "Feature Engineering":
    st.title("Feature Engineering")
    if df_active is None or not target_col:
        st.warning("Load a dataset first.")
    else:
        candidate_features = [c for c in df_active.columns if c != target_col]
        default_sel = st.session_state.selected_features or candidate_features
        selected = st.multiselect("Select Features for Model Training", candidate_features, default=[f for f in default_sel if f in candidate_features])
        st.session_state.selected_features = selected

        if selected:
            st.subheader("Selected Feature Summary")
            st.dataframe(describe_features(df_active, selected), use_container_width=True)

        corr_df = compute_target_correlations(df_active, target_col)
        if not corr_df.empty:
            st.subheader(f"Numerical Correlation Ranking vs {target_col}")
            st.dataframe(corr_df, use_container_width=True)

elif page == "Model Training":
    st.title("Model Training — Linear Regression")
    if df_active is None or not target_col:
        st.warning("Load a dataset first.")
    else:
        candidate_features = [c for c in df_active.columns if c != target_col]
        features = st.session_state.selected_features or candidate_features
        scale_numeric = st.checkbox("Apply StandardScaler to numerical features", value=True)
        drop_first = st.checkbox("Drop first category in OneHotEncoder", value=False)
        st.caption(f"Split: 80% Train / 20% Test · random_state=42 · Features: {len(features)}")

        if st.button("Train Model", type="primary"):
            try:
                bundle = train_linear_regression_model(
                    df=df_active,
                    selected_features=features,
                    target_col=target_col,
                    dataset_name=st.session_state.dataset_name or "dataset.csv",
                    currency_symbol=currency,
                    test_size=0.2,
                    random_state=42,
                    scale_numeric=scale_numeric,
                    drop_first_category=drop_first,
                )
                saved_path = save_model_bundle(bundle)
                st.session_state.model_bundle = bundle
                st.success(f"Model trained in {bundle['training_time_ms']} ms and saved to {saved_path}.")
            except Exception as exc:
                st.error(f"Training failed: {exc}")

        bundle = st.session_state.model_bundle
        if bundle:
            c1, c2, c3, c4 = st.columns(4)
            c1.metric("Training Samples", f"{bundle['training_samples']:,}")
            c2.metric("Testing Samples", f"{bundle['testing_samples']:,}")
            c3.metric("Training Time", f"{bundle['training_time_ms']} ms")
            c4.metric("R² Score", f"{bundle['metrics']['r2']:.4f}")
            st.subheader("Learned Model Coefficients")
            st.write(f"Intercept: `{bundle['intercept']:,.2f}`")
            st.dataframe(pd.DataFrame(bundle["coefficients"]), use_container_width=True)

elif page == "House Price Prediction":
    st.title("House Price Prediction")
    bundle = st.session_state.model_bundle
    if bundle is None:
        st.warning("No trained model is currently loaded. Train a model or load one from Model Management.")
    else:
        schema = bundle["input_schema"]
        inputs = {}
        cols = st.columns(2)
        for idx, feat in enumerate(bundle["selected_features"]):
            meta = schema[feat]
            with cols[idx % 2]:
                if meta["type"] == "numerical":
                    inputs[feat] = st.number_input(
                        feat,
                        min_value=0.0 if any(k in feat.lower() for k in ["area", "bed", "bath", "floor", "age", "garage"]) else None,
                        value=float(round(meta["median"], 2)),
                        key=f"pred_{feat}",
                    )
                else:
                    cats = meta["categories"]
                    inputs[feat] = st.selectbox(feat, cats, index=0, key=f"pred_{feat}")

        b1, b2 = st.columns([1, 4])
        with b1:
            if st.button("Predict House Price", type="primary"):
                try:
                    st.session_state.last_prediction = predict_house_price(bundle, inputs)
                except Exception as exc:
                    st.error(str(exc))
        with b2:
            if st.button("Clear Inputs"):
                st.session_state.last_prediction = None
                for feat in bundle["selected_features"]:
                    st.session_state.pop(f"pred_{feat}", None)
                st.rerun()

        res = st.session_state.last_prediction
        if res:
            sym = res["currency_symbol"]
            st.success(f"Estimated House Price: {format_currency(res['predicted_price'], sym)}")
            st.write(
                f"Expected RMSE Range: {format_currency(res['lower_estimate'], sym)} — "
                f"{format_currency(res['upper_estimate'], sym)}"
            )
            st.json(res["inputs"])

elif page == "Model Evaluation":
    st.title("Model Evaluation")
    bundle = st.session_state.model_bundle
    if bundle is None:
        st.warning("Train or load a model first to inspect test-set evaluation metrics.")
    else:
        m = bundle["metrics"]
        sym = bundle["currency_symbol"]
        c1, c2, c3, c4 = st.columns(4)
        c1.metric("R² Score", f"{m['r2']:.4f}")
        c2.metric("MAE", format_currency(m["mae"], sym))
        c3.metric("MSE", f"{m['mse']:,.0f}")
        c4.metric("RMSE", format_currency(m["rmse"], sym))

        explanations = get_metric_explanations()
        with st.expander("Metric Explanations", expanded=True):
            for k, v in explanations.items():
                st.write(f"**{k}:** {v}")

        eval_df = pd.DataFrame(bundle["evaluation_rows"])
        col1, col2 = st.columns(2)
        with col1:
            st.pyplot(plot_actual_vs_predicted(eval_df, bundle["target_column"]))
        with col2:
            st.pyplot(plot_residuals_distribution(eval_df))

        st.subheader("Actual vs Predicted Test Samples")
        st.dataframe(eval_df.head(50), use_container_width=True)

elif page == "Model Management":
    st.title("Model Management")
    bundle = st.session_state.model_bundle
    exists = DEFAULT_MODEL_PATH.exists()
    st.write(f"Storage Path: `{DEFAULT_MODEL_PATH}`")
    st.write(f"Storage Status: **{'Saved on disk' if exists else 'No saved file yet'}**")

    if st.button("Load Saved Model from Disk"):
        try:
            loaded = load_model_bundle()
            st.session_state.model_bundle = loaded
            bundle = loaded
            st.success("Loaded saved Joblib model pipeline successfully.")
        except Exception as exc:
            st.error(str(exc))

    if bundle:
        st.subheader("Active Model Metadata")
        meta = {
            "Model Name": bundle.get("model_name"),
            "Algorithm": bundle.get("algorithm"),
            "Training Date": bundle.get("trained_at"),
            "Dataset Name": bundle.get("dataset_name"),
            "Target Column": bundle.get("target_column"),
            "Selected Features": ", ".join(bundle.get("selected_features", [])),
            "R² Score": bundle["metrics"]["r2"],
            "RMSE": format_currency(bundle["metrics"]["rmse"], bundle.get("currency_symbol", "₹")),
        }
        st.table(pd.DataFrame(list(meta.items()), columns=["Property", "Value"]))
