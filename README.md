# 🛡️ CrimeShield Pune — AI Crime Prediction & Safety System

> **XGBoost-powered crime prediction, real-time heatmaps, SOS emergency system & safety recommendations for Pune city.**

---

## ✨ Features

| Tab | What it does |
|-----|-------------|
| 🔍 **Predict** | Select area, time, weather → AI predicts risk score (LOW / MEDIUM / HIGH) with crime type breakdown, safety recommendations, and prediction history |
| 📊 **Dashboard** | 6 summary cards + 6 interactive Chart.js visualizations — crimes by area, hourly pattern, crime type distribution, day-of-week, monthly trend, area risk ranking |
| 🗺️ **Crime Map** | Leaflet heatmap of historical crime density, jump-to-area filter, police station overlay toggle |
| 🚨 **SOS / Emergency** | One-tap panic button, 10 emergency contacts (Police 100, Women 1091, Cyber 1930 …), 15 Pune police stations, quick safety tips |
| 🧠 **AI Model Info** | Live model performance metrics (Accuracy, Precision, Recall, F1), 3-model comparison table (LR vs RF vs XGBoost), feature importance chart, how-it-works walkthrough |

---

## 🚀 Quick Start

### Run everything with one click:
```
Double-click  run.bat
```

The launcher will:
1. Install Python dependencies
2. Check for dataset (already included)
3. Train ML models if not already trained
4. Start FastAPI server on `http://localhost:8000`
5. Auto-open browser

---

## 🗂️ Project Structure

```
CRIME DETECTOR/
├── backend/
│   ├── app.py              # FastAPI backend (8 API endpoints)
│   └── recommender.py     # Safety recommendation engine
├── frontend/
│   ├── index.html          # 5-tab SPA
│   ├── style.css           # Premium dark UI v2.0
│   └── app.js              # All frontend logic
├── ml/
│   ├── preprocess.py       # Feature engineering pipeline
│   ├── train_models.py     # LR + RF + XGBoost training
│   ├── model.pkl           # Trained best model
│   └── preprocessor.pkl    # StandardScaler
├── data/
│   ├── generate_dataset.py # Synthetic dataset generator
│   └── pune_crime_data.csv # Dataset (5000 records)
├── run.bat                 # One-click launcher
└── requirements.txt
```

---

## 🔌 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `GET /` | GET | Serves frontend |
| `POST /predict` | POST | Crime risk prediction |
| `GET /stats` | GET | Dashboard analytics |
| `GET /heatmap-data` | GET | Crime heatmap points |
| `GET /areas` | GET | 15 Pune areas + coords |
| `GET /police-stations` | GET | 15 Pune police stations |
| `GET /emergency-contacts` | GET | 10 emergency numbers |
| `GET /predict-history` | GET | Last 50 predictions |
| `GET /model-info` | GET | ML model performance |
| `GET /health` | GET | Health check |

**Swagger UI:** `http://localhost:8000/docs`

---

## 🤖 ML Pipeline

- **Data:** 5,000 synthetic records modeled on Pune crime patterns (2022–2024)
- **Features:** `hour`, `day_of_week`, `month`, `latitude`, `longitude`, `population_density`, `area_encoded`, `weather_encoded`, `is_night`, `is_weekend`, `is_peak_crime_hour`
- **Models trained:** Logistic Regression → Random Forest → **XGBoost (best)**
- **Target:** `crime_occurred` (binary classification)
- **Risk thresholds:** < 38% = LOW | 38–62% = MEDIUM | > 62% = HIGH

---

## 🛠 Tech Stack

- **Backend:** Python 3.10+, FastAPI, Uvicorn
- **ML:** XGBoost, Scikit-learn, Pandas, NumPy, Joblib
- **Frontend:** Vanilla HTML/CSS/JavaScript
- **Maps:** Leaflet.js + Leaflet.heat
- **Charts:** Chart.js 4.x
- **UI:** Custom dark glassmorphism design

---

## 📞 Key Emergency Numbers
- **Police:** 100
- **Ambulance:** 108
- **National Emergency:** 112
- **Women Helpline:** 1091
- **Cyber Crime:** 1930
- **Pune Control Room:** 020-26122880
