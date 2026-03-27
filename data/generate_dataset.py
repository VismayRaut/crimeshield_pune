"""
Pune Crime Dataset Generator
Generates 5000 realistic crime records for Pune city
"""
import pandas as pd
import numpy as np
import random
from datetime import datetime, timedelta

random.seed(42)
np.random.seed(42)

# Pune areas with approximate lat/lon coordinates
PUNE_AREAS = {
    "Koregaon Park":      (18.5362, 73.8943),
    "Hadapsar":           (18.5018, 73.9260),
    "Kothrud":            (18.5074, 73.8077),
    "Shivajinagar":       (18.5308, 73.8474),
    "Yerawada":           (18.5523, 73.8985),
    "Wakad":              (18.5990, 73.7614),
    "Hinjewadi":          (18.5912, 73.7380),
    "Pimpri":             (18.6298, 73.7997),
    "Chinchwad":          (18.6435, 73.7998),
    "Aundh":              (18.5601, 73.8076),
    "Deccan":             (18.5170, 73.8413),
    "Swargate":           (18.4994, 73.8560),
    "Katraj":             (18.4570, 73.8567),
    "Kondhwa":            (18.4631, 73.8922),
    "Baner":              (18.5590, 73.7868),
}

# Crime risk levels per area (base probability)
AREA_RISK = {
    "Koregaon Park": 0.55,
    "Hadapsar": 0.65,
    "Kothrud": 0.35,
    "Shivajinagar": 0.45,
    "Yerawada": 0.72,
    "Wakad": 0.40,
    "Hinjewadi": 0.30,
    "Pimpri": 0.58,
    "Chinchwad": 0.52,
    "Aundh": 0.38,
    "Deccan": 0.48,
    "Swargate": 0.60,
    "Katraj": 0.68,
    "Kondhwa": 0.55,
    "Baner": 0.42,
}

CRIME_TYPES = [
    "Theft", "Robbery", "Assault", "Burglary",
    "Vehicle Theft", "Chain Snatching", "Fraud",
    "Vandalism", "Drug Offense", "Eve Teasing"
]

WEATHER = ["Clear", "Rainy", "Foggy", "Cloudy"]

POPULATION_DENSITY = {
    "Koregaon Park": 8200, "Hadapsar": 12500, "Kothrud": 15000,
    "Shivajinagar": 18000, "Yerawada": 9800, "Wakad": 11000,
    "Hinjewadi": 7500, "Pimpri": 16000, "Chinchwad": 14500,
    "Aundh": 13000, "Deccan": 19500, "Swargate": 17000,
    "Katraj": 14000, "Kondhwa": 12000, "Baner": 10500,
}

def compute_crime_probability(area, hour, day_of_week, weather):
    base = AREA_RISK[area]
    # Night hours are riskier
    if 22 <= hour or hour <= 4:
        base += 0.18
    elif 18 <= hour <= 21:
        base += 0.08
    elif 6 <= hour <= 9:
        base -= 0.05
    # Weekend slightly riskier
    if day_of_week >= 5:
        base += 0.07
    # Foggy/rainy slightly riskier
    if weather in ["Foggy", "Rainy"]:
        base += 0.05
    return min(max(base, 0.05), 0.95)

records = []
start_date = datetime(2022, 1, 1)

for i in range(5000):
    area = random.choice(list(PUNE_AREAS.keys()))
    lat, lon = PUNE_AREAS[area]
    # Add small noise
    lat += np.random.uniform(-0.008, 0.008)
    lon += np.random.uniform(-0.008, 0.008)

    days_offset = random.randint(0, 730)
    record_date = start_date + timedelta(days=days_offset)
    hour = random.randint(0, 23)
    minute = random.randint(0, 59)
    record_time = f"{hour:02d}:{minute:02d}"
    day_of_week = record_date.weekday()
    month = record_date.month
    weather = random.choices(WEATHER, weights=[0.45, 0.25, 0.15, 0.15])[0]
    crime_type = random.choices(
        CRIME_TYPES,
        weights=[0.20, 0.12, 0.10, 0.10, 0.15, 0.10, 0.08, 0.06, 0.05, 0.04]
    )[0]

    prob = compute_crime_probability(area, hour, day_of_week, weather)
    crime_occurred = int(np.random.random() < prob)

    # Severity score 1-5
    if crime_occurred:
        severity = random.choices([1, 2, 3, 4, 5], weights=[0.20, 0.30, 0.25, 0.15, 0.10])[0]
    else:
        severity = 0

    records.append({
        "crime_id": f"PUNE{i+1:05d}",
        "date": record_date.strftime("%Y-%m-%d"),
        "time": record_time,
        "hour": hour,
        "day_of_week": day_of_week,
        "month": month,
        "area_name": area,
        "latitude": round(lat, 6),
        "longitude": round(lon, 6),
        "crime_type": crime_type,
        "severity": severity,
        "population_density": POPULATION_DENSITY[area] + random.randint(-500, 500),
        "weather_condition": weather,
        "crime_occurred": crime_occurred,
    })

df = pd.DataFrame(records)
df.to_csv("pune_crime_data.csv", index=False)
print(f"✅ Dataset generated: {len(df)} rows")
print(f"   Crime rate: {df['crime_occurred'].mean()*100:.1f}%")
print(f"   Date range: {df['date'].min()} to {df['date'].max()}")
print(df.head(3).to_string())
