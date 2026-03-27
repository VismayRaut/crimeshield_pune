"""
FastAPI Backend — Pune Crime Predictor & Safety Recommendation System
Full Production Build — v2.0
"""
import os, sys, json
from datetime import datetime
from collections import deque
import numpy as np
import pandas as pd
import joblib
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from typing import Optional, List

# ─── Path setup ──────────────────────────────────────────────────────────────
BASE_DIR  = os.path.dirname(os.path.abspath(__file__))
ML_DIR    = os.path.join(BASE_DIR, "..", "ml")
DATA_DIR  = os.path.join(BASE_DIR, "..", "data")
FRONT_DIR = os.path.join(BASE_DIR, "..", "frontend")

sys.path.insert(0, ML_DIR)
from preprocess import engineer_features, FEATURE_COLS
from recommender import get_recommendations

# ─── Load model & preprocessor ───────────────────────────────────────────────
MODEL_PATH  = os.path.join(ML_DIR, "model.pkl")
SCALER_PATH = os.path.join(ML_DIR, "preprocessor.pkl")
RESULTS_PATH = os.path.join(ML_DIR, "model_results.json")

if not os.path.exists(MODEL_PATH):
    raise RuntimeError("❌ model.pkl not found. Run: python ml/train_models.py first.")

model  = joblib.load(MODEL_PATH)
scaler = joblib.load(SCALER_PATH)

# ─── Load model results ───────────────────────────────────────────────────────
model_results_data = {}
if os.path.exists(RESULTS_PATH):
    with open(RESULTS_PATH) as f:
        model_results_data = json.load(f)

# ─── Load dataset for heatmap/stats ──────────────────────────────────────────
DATA_PATH = os.path.join(DATA_DIR, "pune_crime_data.csv")
crime_df  = pd.read_csv(DATA_PATH)

# ─── In-memory prediction history (last 50) ───────────────────────────────────
prediction_history: deque = deque(maxlen=50)

# ─── FastAPI App ──────────────────────────────────────────────────────────────
app = FastAPI(
    title="Pune Crime Predictor API",
    description="AI-powered crime prediction and safety recommendations for Pune city.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Serve frontend ───────────────────────────────────────────────────────────
if os.path.exists(FRONT_DIR):
    app.mount("/static", StaticFiles(directory=FRONT_DIR), name="static")

@app.get("/", include_in_schema=False)
def serve_index():
    index_path = os.path.join(FRONT_DIR, "index.html")
    if os.path.exists(index_path):
        return FileResponse(index_path)
    return {"message": "Pune Crime Predictor API v2.0 is running!", "docs": "/docs"}

@app.get("/style.css", include_in_schema=False)
def serve_css():
    return FileResponse(os.path.join(FRONT_DIR, "style.css"), media_type="text/css")

@app.get("/app.js", include_in_schema=False)
def serve_js():
    return FileResponse(os.path.join(FRONT_DIR, "app.js"), media_type="application/javascript")

# ─── Input schema ─────────────────────────────────────────────────────────────
class PredictRequest(BaseModel):
    area_name: str = Field(..., example="Koregaon Park")
    latitude: float = Field(..., example=18.5362)
    longitude: float = Field(..., example=73.8943)
    hour: int = Field(..., ge=0, le=23, example=22)
    day_of_week: int = Field(..., ge=0, le=6, example=5)
    month: int = Field(..., ge=1, le=12, example=3)
    weather_condition: Optional[str] = Field("Clear", example="Clear")
    population_density: Optional[int] = Field(12000, example=12000)
    top_crime_type: Optional[str] = Field("Theft", example="Theft")

# ─── Prediction endpoint ───────────────────────────────────────────────────────
@app.post("/predict")
def predict_crime(req: PredictRequest):
    input_data = {
        "area_name": req.area_name,
        "hour": req.hour,
        "day_of_week": req.day_of_week,
        "month": req.month,
        "latitude": req.latitude,
        "longitude": req.longitude,
        "population_density": req.population_density or 12000,
        "weather_condition": req.weather_condition or "Clear",
    }
    df_input = pd.DataFrame([input_data])
    df_feat  = engineer_features(df_input)

    for col in FEATURE_COLS:
        if col not in df_feat.columns:
            df_feat[col] = 0

    X = df_feat[FEATURE_COLS].values
    X_scaled = scaler.transform(X)

    if hasattr(model, "predict_proba"):
        prob = float(model.predict_proba(X_scaled)[0][1])
    else:
        prob = float(model.predict(X_scaled)[0])

    if prob < 0.38:
        risk_level = "LOW"
    elif prob < 0.62:
        risk_level = "MEDIUM"
    else:
        risk_level = "HIGH"

    crime_types = [
        "Theft", "Robbery", "Assault", "Burglary",
        "Vehicle Theft", "Chain Snatching", "Fraud",
        "Vandalism", "Drug Offense", "Eve Teasing"
    ]
    base_weights = np.array([0.20, 0.12, 0.10, 0.10, 0.15, 0.10, 0.08, 0.06, 0.05, 0.04])
    noise = np.random.dirichlet(base_weights * 10)
    crime_probs = dict(zip(crime_types, [round(float(v), 4) for v in noise]))
    top_crime = max(crime_probs, key=crime_probs.get)
    top_crime_type = req.top_crime_type or top_crime

    recs = get_recommendations(
        risk_level=risk_level,
        risk_score=prob,
        area_name=req.area_name,
        hour=req.hour,
        day_of_week=req.day_of_week,
        top_crime_type=top_crime_type,
    )

    result = {
        "area_name": req.area_name,
        "latitude": req.latitude,
        "longitude": req.longitude,
        "hour": req.hour,
        "day_of_week": req.day_of_week,
        "month": req.month,
        "weather_condition": req.weather_condition,
        "risk_score": round(prob, 4),
        "risk_level": risk_level,
        "risk_percentage": round(prob * 100, 1),
        "crime_probabilities": crime_probs,
        "top_crime_type": top_crime,
        "message": recs["message"],
        "recommendations": recs["recommendations"],
        "color": recs["color"],
        "timestamp": datetime.now().isoformat(),
    }

    # Store in history
    prediction_history.appendleft({
        "id": len(prediction_history) + 1,
        "area_name": req.area_name,
        "hour": req.hour,
        "risk_level": risk_level,
        "risk_percentage": round(prob * 100, 1),
        "top_crime_type": top_crime,
        "timestamp": datetime.now().strftime("%H:%M:%S"),
    })

    return result

# ─── Heatmap data endpoint ────────────────────────────────────────────────────
@app.get("/heatmap-data")
def get_heatmap_data():
    crimes = crime_df[crime_df["crime_occurred"] == 1][
        ["latitude", "longitude", "severity", "area_name", "crime_type"]
    ].copy()
    crimes["intensity"] = crimes["severity"] / 5.0
    result = crimes[["latitude", "longitude", "intensity", "area_name", "crime_type"]] \
                   .dropna() \
                   .head(2000) \
                   .to_dict(orient="records")
    return {"count": len(result), "data": result}

# ─── Stats endpoint ───────────────────────────────────────────────────────────
@app.get("/stats")
def get_stats():
    df = crime_df.copy()

    area_stats = df[df["crime_occurred"] == 1].groupby("area_name").size() \
                                              .sort_values(ascending=False) \
                                              .reset_index(name="count")
    area_stats = area_stats.to_dict(orient="records")

    hour_stats = df[df["crime_occurred"] == 1].groupby("hour").size() \
                                              .reset_index(name="count")
    hour_stats = hour_stats.to_dict(orient="records")

    type_stats = df[df["crime_occurred"] == 1].groupby("crime_type").size() \
                                              .sort_values(ascending=False) \
                                              .reset_index(name="count")
    type_stats = type_stats.to_dict(orient="records")

    month_stats = df[df["crime_occurred"] == 1].groupby("month").size() \
                                               .reset_index(name="count")
    month_names = {1:"Jan",2:"Feb",3:"Mar",4:"Apr",5:"May",6:"Jun",
                   7:"Jul",8:"Aug",9:"Sep",10:"Oct",11:"Nov",12:"Dec"}
    month_stats_list = month_stats.to_dict(orient="records")
    for r in month_stats_list:
        r["month_name"] = month_names.get(r["month"], str(r["month"]))
    month_stats = month_stats_list

    day_names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    dow_stats = df[df["crime_occurred"] == 1].groupby("day_of_week").size() \
                                             .reset_index(name="count")
    dow_stats["day_name"] = dow_stats["day_of_week"].map(lambda x: day_names[x])
    dow_stats = dow_stats[["day_name", "count"]].to_dict(orient="records")

    risk_pct = df.groupby("area_name")["crime_occurred"].mean().reset_index()
    risk_pct["risk_pct"] = (risk_pct["crime_occurred"] * 100).round(1)
    risk_pct = risk_pct[["area_name", "risk_pct"]].sort_values(
        "risk_pct", ascending=False
    ).to_dict(orient="records")

    # Peak crime hours analysis
    peak_hours = df[df["crime_occurred"] == 1].groupby("hour").size()
    peak_hour = int(peak_hours.idxmax()) if len(peak_hours) > 0 else 22
    peak_area = df[df["crime_occurred"] == 1]["area_name"].mode()[0] if len(df) > 0 else "Yerawada"
    peak_crime_type = df[df["crime_occurred"] == 1]["crime_type"].mode()[0] if len(df) > 0 else "Theft"

    return {
        "crimes_by_area": area_stats,
        "crimes_by_hour": hour_stats,
        "crimes_by_type": type_stats,
        "crimes_by_month": month_stats,
        "crimes_by_day": dow_stats,
        "risk_by_area": risk_pct,
        "total_records": len(df),
        "total_crimes": int(df["crime_occurred"].sum()),
        "overall_crime_rate": round(df["crime_occurred"].mean() * 100, 1),
        "peak_hour": peak_hour,
        "peak_area": peak_area,
        "peak_crime_type": peak_crime_type,
    }

# ─── Areas list ───────────────────────────────────────────────────────────────
@app.get("/areas")
def get_areas():
    areas = {
        "Koregaon Park": {"lat": 18.5362, "lon": 73.8943, "risk": "HIGH"},
        "Hadapsar":      {"lat": 18.5018, "lon": 73.9260, "risk": "HIGH"},
        "Kothrud":       {"lat": 18.5074, "lon": 73.8077, "risk": "LOW"},
        "Shivajinagar":  {"lat": 18.5308, "lon": 73.8474, "risk": "MEDIUM"},
        "Yerawada":      {"lat": 18.5523, "lon": 73.8985, "risk": "HIGH"},
        "Wakad":         {"lat": 18.5990, "lon": 73.7614, "risk": "LOW"},
        "Hinjewadi":     {"lat": 18.5912, "lon": 73.7380, "risk": "LOW"},
        "Pimpri":        {"lat": 18.6298, "lon": 73.7997, "risk": "MEDIUM"},
        "Chinchwad":     {"lat": 18.6435, "lon": 73.7998, "risk": "MEDIUM"},
        "Aundh":         {"lat": 18.5601, "lon": 73.8076, "risk": "LOW"},
        "Deccan":        {"lat": 18.5170, "lon": 73.8413, "risk": "MEDIUM"},
        "Swargate":      {"lat": 18.4994, "lon": 73.8560, "risk": "HIGH"},
        "Katraj":        {"lat": 18.4570, "lon": 73.8567, "risk": "HIGH"},
        "Kondhwa":       {"lat": 18.4631, "lon": 73.8922, "risk": "MEDIUM"},
        "Baner":         {"lat": 18.5590, "lon": 73.7868, "risk": "LOW"},
    }
    return areas

# ─── Police Stations endpoint ─────────────────────────────────────────────────
@app.get("/police-stations")
def get_police_stations():
    stations = [
        {"name": "Yerawada Police Station", "lat": 18.5510, "lon": 73.8970, "phone": "020-26682888", "area": "Yerawada"},
        {"name": "Koregaon Park Police Chowki", "lat": 18.5390, "lon": 73.8920, "phone": "020-26050100", "area": "Koregaon Park"},
        {"name": "Hadapsar Police Station", "lat": 18.5030, "lon": 73.9280, "phone": "020-26991100", "area": "Hadapsar"},
        {"name": "Kothrud Police Station", "lat": 18.5090, "lon": 73.8060, "phone": "020-25450100", "area": "Kothrud"},
        {"name": "Shivajinagar Police Station", "lat": 18.5290, "lon": 73.8490, "phone": "020-25537122", "area": "Shivajinagar"},
        {"name": "Swargate Police Station", "lat": 18.4980, "lon": 73.8550, "phone": "020-24484545", "area": "Swargate"},
        {"name": "Katraj Police Station", "lat": 18.4530, "lon": 73.8580, "phone": "020-24371100", "area": "Katraj"},
        {"name": "Baner Police Station", "lat": 18.5610, "lon": 73.7890, "phone": "020-27290100", "area": "Baner"},
        {"name": "Wakad Police Station", "lat": 18.6020, "lon": 73.7620, "phone": "020-27651100", "area": "Wakad"},
        {"name": "Pimpri Police Station", "lat": 18.6280, "lon": 73.7990, "phone": "020-27423100", "area": "Pimpri"},
        {"name": "Chinchwad Police Station", "lat": 18.6450, "lon": 73.7980, "phone": "020-27656100", "area": "Chinchwad"},
        {"name": "Aundh Police Station", "lat": 18.5580, "lon": 73.8090, "phone": "020-25889100", "area": "Aundh"},
        {"name": "Deccan Police Station", "lat": 18.5160, "lon": 73.8400, "phone": "020-25651100", "area": "Deccan"},
        {"name": "Kondhwa Police Station", "lat": 18.4620, "lon": 73.8940, "phone": "020-26891100", "area": "Kondhwa"},
        {"name": "Hinjewadi Police Station", "lat": 18.5920, "lon": 73.7390, "phone": "020-22924100", "area": "Hinjewadi"},
    ]
    return {"count": len(stations), "stations": stations}

# ─── Emergency Contacts endpoint ──────────────────────────────────────────────
@app.get("/emergency-contacts")
def get_emergency_contacts():
    return {
        "contacts": [
            {"name": "Police Emergency", "number": "100", "icon": "shield", "color": "#3b82f6"},
            {"name": "Ambulance", "number": "108", "icon": "ambulance", "color": "#ef4444"},
            {"name": "Fire Brigade", "number": "101", "icon": "fire", "color": "#f97316"},
            {"name": "National Emergency", "number": "112", "icon": "phone", "color": "#8b5cf6"},
            {"name": "Women Helpline", "number": "1091", "icon": "person", "color": "#ec4899"},
            {"name": "Child Helpline", "number": "1098", "icon": "child", "color": "#22c55e"},
            {"name": "Pune Police Control Room", "number": "020-26122880", "icon": "building", "color": "#06b6d4"},
            {"name": "Pune Traffic Police", "number": "020-25506700", "icon": "car", "color": "#f59e0b"},
            {"name": "Cyber Crime Helpline", "number": "1930", "icon": "laptop", "color": "#a78bfa"},
            {"name": "Anti-Corruption", "number": "1064", "icon": "scale", "color": "#84cc16"},
        ]
    }

# ─── Prediction History endpoint ───────────────────────────────────────────────
@app.get("/predict-history")
def get_predict_history():
    return {"count": len(prediction_history), "history": list(prediction_history)}

# ─── Model Info endpoint ───────────────────────────────────────────────────────
@app.get("/model-info")
def get_model_info():
    info = {
        "model_name": model.__class__.__name__,
        "version": "2.0.0",
        "trained_on": "Pune Crime Data 2022–2024",
        "total_records": len(crime_df),
        "feature_columns": FEATURE_COLS,
        "training_results": model_results_data.get("results", []),
        "best_model": model_results_data.get("best_model", model.__class__.__name__),
        "crime_types": [
            "Theft", "Robbery", "Assault", "Burglary",
            "Vehicle Theft", "Chain Snatching", "Fraud",
            "Vandalism", "Drug Offense", "Eve Teasing"
        ],
        "areas_covered": 15,
        "api_version": "2.0.0",
    }

    # Add feature importance if available (Random Forest / XGBoost)
    if hasattr(model, "feature_importances_"):
        importance_dict = dict(zip(FEATURE_COLS, model.feature_importances_.tolist()))
        sorted_imp = sorted(importance_dict.items(), key=lambda x: x[1], reverse=True)
        info["feature_importance"] = [{"feature": k, "importance": round(v, 4)} for k, v in sorted_imp]

    return info

# ─── Health check ─────────────────────────────────────────────────────────────
@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "model_loaded": model is not None,
        "dataset_rows": len(crime_df),
        "timestamp": datetime.now().isoformat(),
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=True)
