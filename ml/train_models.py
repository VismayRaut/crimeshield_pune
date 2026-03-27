"""
Model Training & Comparison Script
Trains Logistic Regression, Random Forest, and XGBoost
Saves best model for deployment
"""
import sys, os
# Ensure ml/ directory is on path for importing preprocess
_ML_DIR = os.path.dirname(os.path.normpath(os.path.abspath(__file__)))
_DATA_PATH = os.path.normpath(os.path.join(_ML_DIR, "..", "data", "pune_crime_data.csv"))
sys.path.insert(0, _ML_DIR)

from preprocess import load_and_preprocess, build_scaler, FEATURE_COLS
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import (accuracy_score, precision_score,
                             recall_score, f1_score, classification_report)
import joblib
import json

try:
    from xgboost import XGBClassifier
    XGBOOST_AVAILABLE = True
except ImportError:
    XGBOOST_AVAILABLE = False
    print("⚠ XGBoost not found, skipping. Install with: pip install xgboost")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

def evaluate(name, model, X_test, y_test):
    preds = model.predict(X_test)
    acc  = accuracy_score(y_test, preds)
    prec = precision_score(y_test, preds, zero_division=0)
    rec  = recall_score(y_test, preds, zero_division=0)
    f1   = f1_score(y_test, preds, zero_division=0)
    print(f"\n📊 {name}")
    print(f"   Accuracy : {acc:.4f}")
    print(f"   Precision: {prec:.4f}")
    print(f"   Recall   : {rec:.4f}")
    print(f"   F1 Score : {f1:.4f}")
    return {"model": name, "accuracy": round(acc,4), "precision": round(prec,4),
            "recall": round(rec,4), "f1": round(f1,4)}

def main():
    print("📦 Loading and preprocessing data...")
    print(f"   Data path: {_DATA_PATH}")
    if not os.path.exists(_DATA_PATH):
        print(f"❌ Dataset not found at {_DATA_PATH}")
        print("   Run: python data/generate_dataset.py")
        return
    X, y, df = load_and_preprocess(data_path=_DATA_PATH)
    X_scaled, scaler = build_scaler(X)

    X_train, X_test, y_train, y_test = train_test_split(
        X_scaled, y, test_size=0.2, random_state=42, stratify=y
    )

    print(f"   Train: {len(X_train)} | Test: {len(X_test)}")
    results = []
    best_model = None
    best_f1 = 0

    # ── Model 1: Logistic Regression ─────────────────────────────────────────
    print("\n🔄 Training Logistic Regression...")
    lr = LogisticRegression(max_iter=500, random_state=42)
    lr.fit(X_train, y_train)
    res = evaluate("Logistic Regression", lr, X_test, y_test)
    results.append(res)
    if res["f1"] > best_f1:
        best_f1 = res["f1"]
        best_model = lr

    # ── Model 2: Random Forest ───────────────────────────────────────────────
    print("\n🔄 Training Random Forest...")
    rf = RandomForestClassifier(n_estimators=150, max_depth=12,
                                random_state=42, n_jobs=-1)
    rf.fit(X_train, y_train)
    res = evaluate("Random Forest", rf, X_test, y_test)
    results.append(res)
    if res["f1"] > best_f1:
        best_f1 = res["f1"]
        best_model = rf

    # ── Model 3: XGBoost ────────────────────────────────────────────────────
    if XGBOOST_AVAILABLE:
        print("\n🔄 Training XGBoost...")
        xgb = XGBClassifier(n_estimators=200, max_depth=6, learning_rate=0.1,
                            eval_metric="logloss", random_state=42)
        xgb.fit(X_train, y_train)
        res = evaluate("XGBoost", xgb, X_test, y_test)
        results.append(res)
        if res["f1"] > best_f1:
            best_f1 = res["f1"]
            best_model = xgb

    # ── Print Comparison Table ───────────────────────────────────────────────
    print("\n" + "="*55)
    print("📈 MODEL COMPARISON TABLE")
    print("="*55)
    print(f"{'Model':<22} {'Acc':>6} {'Prec':>6} {'Rec':>6} {'F1':>6}")
    print("-"*55)
    for r in results:
        print(f"{r['model']:<22} {r['accuracy']:>6.4f} {r['precision']:>6.4f} {r['recall']:>6.4f} {r['f1']:>6.4f}")
    print("="*55)

    # ── Save artifacts ───────────────────────────────────────────────────────
    model_path = os.path.join(BASE_DIR, "model.pkl")
    scaler_path = os.path.join(BASE_DIR, "preprocessor.pkl")
    results_path = os.path.join(BASE_DIR, "model_results.json")

    joblib.dump(best_model, model_path)
    joblib.dump(scaler, scaler_path)
    with open(results_path, "w") as f:
        json.dump({"results": results, "best_model": best_model.__class__.__name__,
                   "feature_cols": FEATURE_COLS}, f, indent=2)

    print(f"\n✅ Best model saved: {best_model.__class__.__name__} (F1={best_f1:.4f})")
    print(f"   → {model_path}")
    print(f"   → {scaler_path}")

if __name__ == "__main__":
    main()
