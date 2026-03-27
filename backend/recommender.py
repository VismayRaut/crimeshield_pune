"""
Safety Recommendation Engine for Pune Crime Predictor
Generates contextual safety tips based on risk level, area, time, and crime type
"""
from typing import List, Dict

GENERAL_SAFE = [
    "Stay aware of your surroundings at all times.",
    "Keep emergency contacts saved: Police 100, Women Helpline 1091.",
    "Share your live location with trusted contacts.",
]

LOW_TIPS = [
    "This area currently shows low crime risk.",
    "Maintain general vigilance especially near ATMs and crowded spots.",
    "Ensure your vehicle is properly locked.",
    "Keep valuables out of sight in public.",
]

MEDIUM_TIPS = [
    "⚠ Moderate crime risk detected. Exercise caution.",
    "Avoid displaying expensive jewelry, phones, or cash publicly.",
    "Prefer well-lit main roads; avoid shortcuts through isolated areas.",
    "Travel in groups when possible, especially after dark.",
    "Keep your phone charged and location sharing active.",
    "Lock all doors/windows if you're parked or stationary.",
    "Stay alert on public transport — keep bags in front of you.",
]

HIGH_TIPS = [
    "🔴 HIGH RISK AREA. Take immediate precautions.",
    "Avoid this area if possible, especially after sunset.",
    "If necessary to be here, stay on busy main roads.",
    "Alert trusted contacts of your location immediately.",
    "Keep emergency numbers ready: Police – 100, Emergency – 112.",
    "Do NOT stop for strangers or unfamiliar vehicles.",
    "Ensure you are not alone. Travel with a trusted companion.",
    "Contact local police if you feel threatened: Pune Police Control Room – 020-26122880.",
]

CRIME_SPECIFIC = {
    "Theft": [
        "Secure your belongings with anti-theft bags or pouches.",
        "Beware of pickpockets in crowded markets and bus stands.",
    ],
    "Robbery": [
        "Avoid displaying cash or valuables in public.",
        "Use digital payments (UPI/cards) instead of carrying cash.",
    ],
    "Assault": [
        "Avoid confrontations with strangers.",
        "Stay in well-lit, crowded areas.",
    ],
    "Chain Snatching": [
        "Avoid wearing gold chains or jewelry visibly while commuting.",
        "Stay away from the edge of the road while walking.",
    ],
    "Vehicle Theft": [
        "Always use steering locks and additional security for your vehicle.",
        "Park in designated, well-lit parking areas.",
        "Install a GPS tracker on your vehicle.",
    ],
    "Burglary": [
        "Ensure your home/office doors and windows are securely locked.",
        "Install CCTV cameras at entry points.",
        "Do not leave valuables visible near windows.",
    ],
    "Drug Offense": [
        "Avoid isolated zones known for drug activity.",
        "Report suspicious activity to Pune Police: 100.",
    ],
    "Eve Teasing": [
        "Women should prefer busy, well-lit routes.",
        "Use the 'Nirbhaya' women safety app or Pune Police SHE team helpline.",
        "Report harassment immediately to 1091.",
    ],
    "Fraud": [
        "Never share OTPs, bank details, or passwords over the phone.",
        "Verify identities before financial transactions.",
    ],
    "Vandalism": [
        "Report suspicious groups loitering near property to local police.",
        "Install CCTV in commercial zones.",
    ],
}

NIGHT_TIPS = [
    "Night hours carry significantly higher risk. Plan your return before 10 PM.",
    "Always book verified cabs (Ola/Uber) — avoid unregistered autos at night.",
]

WEEKEND_TIPS = [
    "Weekend nights see higher footfall and crime. Stay alert in nightlife zones.",
]

def get_recommendations(
    risk_level: str,
    risk_score: float,
    area_name: str,
    hour: int,
    day_of_week: int,
    top_crime_type: str = "Theft"
) -> Dict:
    """
    Returns structured safety recommendations based on context.
    """
    recommendations = []

    if risk_level == "LOW":
        recommendations += LOW_TIPS[:3]
        recommendations += GENERAL_SAFE[:2]
    elif risk_level == "MEDIUM":
        recommendations += MEDIUM_TIPS[:5]
        recommendations += GENERAL_SAFE[:1]
    else:  # HIGH
        recommendations += HIGH_TIPS[:6]
        recommendations += GENERAL_SAFE

    # Time-specific
    if 22 <= hour or hour <= 4:
        recommendations += NIGHT_TIPS
    if day_of_week >= 5 and 20 <= hour <= 23:
        recommendations += WEEKEND_TIPS

    # Crime-type-specific
    crime_tips = CRIME_SPECIFIC.get(top_crime_type, [])
    if crime_tips:
        recommendations += crime_tips

    # Deduplicate while preserving order
    seen = set()
    unique = []
    for tip in recommendations:
        if tip not in seen:
            seen.add(tip)
            unique.append(tip)

    # Color code
    color_map = {"LOW": "#22c55e", "MEDIUM": "#f59e0b", "HIGH": "#ef4444"}

    return {
        "risk_level": risk_level,
        "risk_score": round(risk_score, 4),
        "color": color_map.get(risk_level, "#6b7280"),
        "message": _get_summary_message(risk_level, area_name, hour),
        "recommendations": unique[:10],
        "top_crime_type": top_crime_type,
    }

def _get_summary_message(risk_level: str, area: str, hour: int) -> str:
    time_label = "night" if (22 <= hour or hour <= 5) else \
                 "evening" if 18 <= hour <= 21 else \
                 "afternoon" if 12 <= hour <= 17 else "morning"
    messages = {
        "LOW": f"{area} is relatively safe during {time_label} hours.",
        "MEDIUM": f"Exercise caution in {area} during {time_label} hours.",
        "HIGH": f"HIGH ALERT: {area} poses significant risk during {time_label} hours.",
    }
    return messages.get(risk_level, "Stay safe!")
