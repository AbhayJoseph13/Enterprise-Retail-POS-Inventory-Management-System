"""
LEDGER AI/ML Training Pipeline
Trains Production Machine Learning Models on 5-Year Historical Dataset:
1. Cashier Leakage & Fraud Anomaly Detection (Isolation Forest)
2. Daily Multi-Product Demand Forecasting (Chronological Train/Test Split, Ridge & GradientBoosting)
3. Market Basket Association Rules & 'Customer Also Bought' Recommender
4. Multi-Year Festival Lift Empirical Matrix
"""

import os
import sys
import json
import csv
import math
from datetime import datetime
from collections import defaultdict, Counter

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

import numpy as np
import joblib
from sklearn.ensemble import IsolationForest, HistGradientBoostingRegressor
from sklearn.linear_model import Ridge
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import mean_absolute_error, root_mean_squared_error, r2_score

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
MODELS_DIR = os.path.join(BASE_DIR, "models")
os.makedirs(MODELS_DIR, exist_ok=True)

# ----------------------------------------------------------------------
# 1. Train Isolation Forest Cashier Fraud / Leakage Detection
# ----------------------------------------------------------------------
def train_cashier_fraud_model():
    print("\n" + "=" * 60)
    print("🧠 MODEL 1: Training Cashier Fraud & Leakage Detection (Isolation Forest)")
    print("=" * 60)

    shifts_path = os.path.join(DATA_DIR, "cashier_shifts_5yr.json")
    if not os.path.exists(shifts_path):
        raise FileNotFoundError(f"Missing {shifts_path}. Run generate_5yr_seed_data.py first.")

    with open(shifts_path, "r", encoding="utf-8") as f:
        shifts = json.load(f)

    print(f"Loaded {len(shifts):,} cashier shift records spanning 5 years.")

    # Features: [void_rate, avg_disc, max_disc_pct, no_sale_kicks, edits, after_hours_rate, cash_share]
    features = []
    metadata = []

    for s in shifts:
        n = max(s["sales_count"], 1)
        void_rate = s["void_count"] / n
        avg_disc = s["discount_sum"] / n
        max_disc = float(s["max_discount_pct"])
        kicks = float(s["no_sale_drawer_kicks"])
        edits = float(s["post_payment_edits"])
        after_hours_rate = s["after_hours_transactions"] / n
        total_tenders = max(s["cash_sales_count"] + s["upi_card_sales_count"], 1)
        cash_share = s["cash_sales_count"] / total_tenders

        features.append([
            void_rate,
            avg_disc,
            max_disc,
            kicks,
            edits,
            after_hours_rate,
            cash_share
        ])
        metadata.append(s)

    X = np.array(features, dtype=float)

    # Feature scaling
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)

    # Contamination set to ~4% (standard retail expected loss rate)
    model = IsolationForest(
        n_estimators=150,
        contamination=0.04,
        random_state=42,
        max_samples="auto"
    )
    model.fit(X_scaled)

    # Evaluate predictions
    preds = model.predict(X_scaled) # -1 = anomaly, 1 = normal
    raw_scores = -model.score_samples(X_scaled)

    # Map raw scores to intuitive 0 - 100 risk index
    min_s = float(np.min(raw_scores))
    max_s = float(np.max(raw_scores))
    score_spread = max_s - min_s if max_s > min_s else 1.0
    normalized_scores = [round(float((s - min_s) / score_spread * 100), 1) for s in raw_scores]

    anomalies_count = int(np.sum(preds == -1))
    anomaly_pct = (anomalies_count / len(X)) * 100

    print(f"  Training complete:")
    print(f"  - Total shifts analyzed:   {len(X):,}")
    print(f"  - Flagged ML Anomalies:    {anomalies_count:,} ({anomaly_pct:.2f}%)")
    print(f"  - Mean Anomaly Score:      {np.mean(normalized_scores):.1f} / 100")
    print(f"  - Max Anomaly Score:       {np.max(normalized_scores):.1f} / 100")

    # Save artifacts
    model_path = os.path.join(MODELS_DIR, "isolation_forest_model.joblib")
    scaler_path = os.path.join(MODELS_DIR, "leakage_scaler.joblib")
    meta_path = os.path.join(MODELS_DIR, "leakage_model_meta.json")

    joblib.dump(model, model_path)
    joblib.dump(scaler, scaler_path)

    meta = {
        "model_type": "IsolationForest",
        "n_estimators": 150,
        "features": [
            "void_rate", "avg_discount", "max_discount_pct",
            "no_sale_drawer_kicks", "post_payment_edits",
            "after_hours_rate", "cash_share"
        ],
        "total_records_trained": len(X),
        "anomalies_detected": anomalies_count,
        "trained_at": datetime.utcnow().isoformat() + "Z"
    }
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)

    print(f"  ✓ Saved model -> {model_path}")
    print(f"  ✓ Saved scaler -> {scaler_path}")
    return meta

# ----------------------------------------------------------------------
# 2. Train Daily Demand Forecasting Model (Time-Series Chronological Split)
# ----------------------------------------------------------------------
def train_demand_forecast_model():
    print("\n" + "=" * 60)
    print("📈 MODEL 2: Training 5-Year Time-Series Demand Forecasting Engine")
    print("=" * 60)

    csv_path = os.path.join(DATA_DIR, "daily_sales_5yr.csv")
    if not os.path.exists(csv_path):
        raise FileNotFoundError(f"Missing {csv_path}. Run generate_5yr_seed_data.py first.")

    rows = []
    with open(csv_path, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for r in reader:
            rows.append(r)

    print(f"Loaded {len(rows):,} daily product sales records.")

    # Unique product mapping for encoding
    product_ids = sorted(list(set(r["product_id"] for r in rows)))
    prod_to_idx = {pid: i for i, pid in enumerate(product_ids)}

    # Chronological Split (ML Best Practice for Time-Series):
    # Train on first 80% of dates (Nov 2021 to Oct 2025)
    # Test on final 20% of dates (Nov 2025 to Nov 2026)
    unique_dates = sorted(list(set(r["date"] for r in rows)))
    split_idx = int(len(unique_dates) * 0.80)
    split_date = unique_dates[split_idx]

    print(f"Chronological split date: {split_date}")
    print(f"  Train period: {unique_dates[0]} to {unique_dates[split_idx - 1]} ({split_idx} days)")
    print(f"  Test period:  {split_date} to {unique_dates[-1]} ({len(unique_dates) - split_idx} days)")

    def extract_features(row):
        year_offset = float(row["year"]) - 2021.0
        month = float(row["month"])
        dom = float(row["day_of_month"])
        dow = float(row["day_of_week"])
        is_wknd = float(row["is_weekend"])
        is_sal = float(row["is_salary_week"])
        fest_lift = float(row["festival_lift"])
        growth = float(row["growth_factor"])
        price = float(row["price"])
        pid_code = float(prod_to_idx[row["product_id"]])

        # Seasonal Fourier cyclical terms for annual periodicity
        sin_month = math.sin(2 * math.pi * month / 12.0)
        cos_month = math.cos(2 * math.pi * month / 12.0)
        sin_dow = math.sin(2 * math.pi * dow / 7.0)
        cos_dow = math.cos(2 * math.pi * dow / 7.0)

        return [
            year_offset, month, dom, dow, is_wknd, is_sal,
            fest_lift, growth, price, pid_code,
            sin_month, cos_month, sin_dow, cos_dow
        ]

    X_train, y_train = [], []
    X_test, y_test = [], []

    for r in rows:
        feat = extract_features(r)
        target = float(r["units_sold"])
        if r["date"] < split_date:
            X_train.append(feat)
            y_train.append(target)
        else:
            X_test.append(feat)
            y_test.append(target)

    X_train = np.array(X_train, dtype=float)
    y_train = np.array(y_train, dtype=float)
    X_test = np.array(X_test, dtype=float)
    y_test = np.array(y_test, dtype=float)

    print(f"  Train set samples: {len(X_train):,}")
    print(f"  Test set samples:  {len(X_test):,}")

    # Model Comparison (per ML Best Practices):
    # 1. Baseline Ridge Regressor
    # 2. HistGradientBoostingRegressor (production champion)
    ridge = Ridge(alpha=10.0)
    ridge.fit(X_train, y_train)
    ridge_preds = np.maximum(0.0, ridge.predict(X_test))
    ridge_mae = mean_absolute_error(y_test, ridge_preds)
    ridge_rmse = root_mean_squared_error(y_test, ridge_preds)
    ridge_r2 = r2_score(y_test, ridge_preds)

    print("\n  [Candidate 1] Ridge Regression:")
    print(f"    - MAE:   {ridge_mae:.2f} units")
    print(f"    - RMSE:  {ridge_rmse:.2f} units")
    print(f"    - R²:    {ridge_r2:.4f}")

    # Candidate 2: HistGradientBoosting
    hgb = HistGradientBoostingRegressor(
        max_iter=150,
        learning_rate=0.08,
        max_leaf_nodes=31,
        random_state=42
    )
    hgb.fit(X_train, y_train)
    hgb_preds = np.maximum(0.0, hgb.predict(X_test))
    hgb_mae = mean_absolute_error(y_test, hgb_preds)
    hgb_rmse = root_mean_squared_error(y_test, hgb_preds)
    hgb_r2 = r2_score(y_test, hgb_preds)
    wape = (np.sum(np.abs(y_test - hgb_preds)) / np.sum(y_test)) * 100

    print("\n  [Candidate 2] HistGradientBoostingRegressor (Selected Champion):")
    print(f"    - MAE:   {hgb_mae:.2f} units (outperforms Ridge by {((ridge_mae - hgb_mae)/ridge_mae*100):.1f}%)")
    print(f"    - RMSE:  {hgb_rmse:.2f} units")
    print(f"    - WAPE:  {wape:.2f}%")
    print(f"    - R²:    {hgb_r2:.4f}")

    # Retrain on complete dataset for production inference
    X_full = np.vstack([X_train, X_test])
    y_full = np.concatenate([y_train, y_test])
    hgb_final = HistGradientBoostingRegressor(
        max_iter=180,
        learning_rate=0.08,
        max_leaf_nodes=31,
        random_state=42
    )
    hgb_final.fit(X_full, y_full)

    # Save model and metadata
    model_path = os.path.join(MODELS_DIR, "demand_forecast_model.joblib")
    meta_path = os.path.join(MODELS_DIR, "demand_model_metadata.json")

    joblib.dump(hgb_final, model_path)

    meta = {
        "model_type": "HistGradientBoostingRegressor",
        "champion_mae": round(float(hgb_mae), 2),
        "champion_rmse": round(float(hgb_rmse), 2),
        "champion_wape_pct": round(float(wape), 2),
        "champion_r2": round(float(hgb_r2), 4),
        "baseline_ridge_mae": round(float(ridge_mae), 2),
        "product_id_encoding": prod_to_idx,
        "features": [
            "year_offset", "month", "day_of_month", "day_of_week",
            "is_weekend", "is_salary_week", "festival_lift",
            "growth_factor", "price", "product_code",
            "sin_month", "cos_month", "sin_dow", "cos_dow"
        ],
        "total_records_trained": len(X_full),
        "split_date": split_date,
        "trained_at": datetime.utcnow().isoformat() + "Z"
    }
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)

    print(f"  ✓ Saved trained model -> {model_path}")
    print(f"  ✓ Saved metadata -> {meta_path}")
    return meta

# ----------------------------------------------------------------------
# 3. Train Market Basket Association Rules ('Customer Also Bought')
# ----------------------------------------------------------------------
def train_market_basket_model():
    print("\n" + "=" * 60)
    print("🛒 MODEL 3: Training Market Basket Association / Recommender Engine")
    print("=" * 60)

    baskets_path = os.path.join(DATA_DIR, "market_baskets_5yr.json")
    if not os.path.exists(baskets_path):
        raise FileNotFoundError(f"Missing {baskets_path}. Run generate_5yr_seed_data.py first.")

    with open(baskets_path, "r", encoding="utf-8") as f:
        baskets = json.load(f)

    total_baskets = len(baskets)
    print(f"Loaded {total_baskets:,} customer baskets.")

    item_counts = Counter()
    pair_counts = Counter()

    for b in baskets:
        unique_items = sorted(list(set(b["items"])))
        for item in unique_items:
            item_counts[item] += 1
        for i in range(len(unique_items)):
            for j in range(i + 1, len(unique_items)):
                pair_counts[(unique_items[i], unique_items[j])] += 1

    # Compute Support, Confidence, and Lift
    # Lift(A -> B) = P(A & B) / (P(A) * P(B))
    recommendations_by_product = defaultdict(list)
    rules = []

    for (item_a, item_b), pair_cnt in pair_counts.items():
        support = pair_cnt / total_baskets
        if pair_cnt < 25:
            continue

        p_a = item_counts[item_a] / total_baskets
        p_b = item_counts[item_b] / total_baskets
        lift = support / (p_a * p_b)

        if lift > 1.15: # Positive correlation
            conf_a_to_b = pair_cnt / item_counts[item_a]
            conf_b_to_a = pair_cnt / item_counts[item_b]

            recommendations_by_product[item_a].append({
                "recommended_product_id": item_b,
                "confidence": round(conf_a_to_b, 3),
                "lift": round(lift, 2),
                "co_occurrence_count": pair_cnt
            })
            recommendations_by_product[item_b].append({
                "recommended_product_id": item_a,
                "confidence": round(conf_b_to_a, 3),
                "lift": round(lift, 2),
                "co_occurrence_count": pair_cnt
            })

            rules.append({
                "item_a": item_a,
                "item_b": item_b,
                "lift": round(lift, 2),
                "support": round(support, 4),
                "count": pair_cnt
            })

    # Sort each product's recommendations by Lift
    for pid in recommendations_by_product:
        recommendations_by_product[pid].sort(key=lambda x: x["lift"], reverse=True)

    rules.sort(key=lambda x: x["lift"], reverse=True)

    print(f"  Discovered {len(rules)} high-confidence association rules across {len(recommendations_by_product)} products.")
    print("  Top 5 Association Pairs by Lift:")
    for r in rules[:5]:
        print(f"    - {r['item_a']} + {r['item_b']}: Lift {r['lift']}x (count: {r['count']})")

    rules_path = os.path.join(MODELS_DIR, "market_basket_rules.json")
    recs_path = os.path.join(MODELS_DIR, "market_basket_recommendations.json")

    with open(rules_path, "w", encoding="utf-8") as f:
        json.dump(rules, f, indent=2)

    with open(recs_path, "w", encoding="utf-8") as f:
        json.dump(recommendations_by_product, f, indent=2)

    print(f"  ✓ Saved rules -> {rules_path}")
    print(f"  ✓ Saved product recommendations -> {recs_path}")

    return {
        "total_rules": len(rules),
        "total_baskets_evaluated": total_baskets,
        "top_pairs": rules[:5]
    }

# ----------------------------------------------------------------------
# 4. Compute Multi-Year Seasonal & Festival Lift Matrix
# ----------------------------------------------------------------------
def compute_festival_lifts():
    print("\n" + "=" * 60)
    print("✨ MODEL 4: Multi-Year Festival Lifts Empirical Matrix")
    print("=" * 60)

    csv_path = os.path.join(DATA_DIR, "daily_sales_5yr.csv")
    rows = []
    with open(csv_path, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for r in reader:
            rows.append(r)

    # Group by festival and category to compute empirical average units
    baseline_cat = defaultdict(list)
    festival_cat = defaultdict(lambda: defaultdict(list))

    for r in rows:
        cat = r["category"]
        units = float(r["units_sold"])
        fest = r["festival"]
        if fest == "None":
            baseline_cat[cat].append(units)
        else:
            festival_cat[fest][cat].append(units)

    lift_matrix = {}
    for fest, cats in festival_cat.items():
        lift_matrix[fest] = {}
        for cat, units_list in cats.items():
            base_avg = np.mean(baseline_cat[cat]) if baseline_cat[cat] else 1.0
            fest_avg = np.mean(units_list)
            empirical_lift = round(float(fest_avg / base_avg), 2) if base_avg > 0 else 1.0
            lift_matrix[fest][cat] = {
                "empirical_lift_multiplier": empirical_lift,
                "festival_average_units": round(float(fest_avg), 1),
                "baseline_average_units": round(float(base_avg), 1),
                "sample_days": len(units_list)
            }

    print("  Empirical Multipliers Calculated:")
    for f_name, c_dict in lift_matrix.items():
        print(f"    [{f_name.upper()}]:")
        for c_name, val in list(c_dict.items())[:3]:
            print(f"      - {c_name}: {val['empirical_lift_multiplier']}x baseline")

    lift_path = os.path.join(MODELS_DIR, "seasonal_festival_lifts.json")
    with open(lift_path, "w", encoding="utf-8") as f:
        json.dump(lift_matrix, f, indent=2)

    print(f"  ✓ Saved festival lift matrix -> {lift_path}")
    return lift_matrix

def main():
    print("=" * 70)
    print("⚡ STARTING FULL ML MODEL TRAINING ON 5-YEAR HISTORICAL DATASET")
    print("=" * 70)

    m1_meta = train_cashier_fraud_model()
    m2_meta = train_demand_forecast_model()
    m3_meta = train_market_basket_model()
    m4_meta = compute_festival_lifts()

    report = {
        "status": "success",
        "training_timestamp": datetime.utcnow().isoformat() + "Z",
        "models": {
            "cashier_fraud_isolation_forest": m1_meta,
            "time_series_demand_forecasting": m2_meta,
            "market_basket_association": m3_meta,
            "festival_lift_matrix_festivals": list(m4_meta.keys())
        }
    }

    report_path = os.path.join(MODELS_DIR, "training_summary_report.json")
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)

    print("\n" + "=" * 70)
    print("🎯 ALL 4 MACHINE LEARNING MODELS TRAINED & PERSISTED SUCCESSFULLY!")
    print(f"   Summary report saved -> {report_path}")
    print("=" * 70)

if __name__ == "__main__":
    main()

