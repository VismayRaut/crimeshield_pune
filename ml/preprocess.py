"""
Data Preprocessing Pipeline for Pune Crime Predictor
"""
import pandas as pd
import numpy as np
from sklearn.preprocessing import LabelEncoder, StandardScaler
import joblib
import os

BASE_DIR = os.path.dirname(os.path.normpath(os.path.abspath(__file__)))
PROJECT_ROOT = os.path.dirname(BASE_DIR)
DATA_PATH = os.path.normpath(os.path.join(PROJECT_ROOT, "data", "pune_crime_data.csv"))

AREA_ENCODER = {
    "Koregaon Park": 0, "Hadapsar": 1, "Kothrud": 2, "Shivajinagar": 3,
    "Yerawada": 4, "Wakad": 5, "Hinjewadi": 6, "Pimpri": 7,
    "Chinchwad": 8, "Aundh": 9, "Deccan": 10, "Swargate": 11,
    "Katraj": 12, "Kondhwa": 13, "Baner": 14,
}

WEATHER_ENCODER = {"Clear": 0, "Rainy": 1, "Foggy": 2, "Cloudy": 3}

CRIME_TYPE_ENCODER = {
    "Theft": 0, "Robbery": 1, "Assault": 2, "Burglary": 3,
    "Vehicle Theft": 4, "Chain Snatching": 5, "Fraud": 6,
    "Vandalism": 7, "Drug Offense": 8, "Eve Teasing": 9,
}

FEATURE_COLS = [
    "hour", "day_of_week", "month", "latitude", "longitude",
    "population_density", "area_encoded", "weather_encoded",
    "is_night", "is_weekend", "is_peak_crime_hour"
]

def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df["area_encoded"] = df["area_name"].map(AREA_ENCODER).fillna(0).astype(int)
    df["weather_encoded"] = df["weather_condition"].map(WEATHER_ENCODER).fillna(0).astype(int)
    df["is_night"] = ((df["hour"] >= 22) | (df["hour"] <= 4)).astype(int)
    df["is_weekend"] = (df["day_of_week"] >= 5).astype(int)
    df["is_peak_crime_hour"] = df["hour"].apply(
        lambda h: 1 if (22 <= h or h <= 2) or (13 <= h <= 15) else 0
    )
    return df

def load_and_preprocess(data_path=DATA_PATH):
    df = pd.read_csv(data_path)
    # Drop NA
    df.dropna(subset=["area_name", "hour", "crime_occurred"], inplace=True)
    df = engineer_features(df)
    X = df[FEATURE_COLS]
    y = df["crime_occurred"]
    return X, y, df

def build_scaler(X):
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)
    return X_scaled, scaler

if __name__ == "__main__":
    X, y, df = load_and_preprocess()
    print(f"Features shape: {X.shape}, Target distribution:\n{y.value_counts()}")
    print("Feature columns:", list(X.columns))
