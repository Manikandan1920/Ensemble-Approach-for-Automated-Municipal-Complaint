"""
dataset.py
Generates a 500-row complaint dataset using exact priority keywords.
Priority is assigned deterministically from the keyword tier — no random noise.
"""

import pandas as pd
import numpy as np
import random
from datetime import datetime, timedelta

random.seed(42)
np.random.seed(42)

# ── Exact keyword tiers (from user specification) ─────────────────────────────
HIGH_KEYWORDS = [
    "fire", "spark", "sparking", "electric shock", "exposed wire",
    "gas leak", "gas leakage", "explosion", "short circuit",
    "danger", "dangerous", "accident", "flooding", "burst pipe",
    "sewage overflow", "open manhole", "collapsed road", "severe damage",
    "emergency", "live wire", "toxic smell",
]

MEDIUM_KEYWORDS = [
    "not working", "no water", "low pressure", "power cut", "streetlight off",
    "pothole", "garbage not collected", "drainage issue", "leakage",
    "delay", "broken", "repair needed", "maintenance required",
    "slow service", "issue", "problem",
]

LOW_KEYWORDS = [
    "request", "suggestion", "improvement", "new connection", "install",
    "upgrade", "cleaning request", "complaint about noise", "minor damage",
    "inquiry", "feedback", "information", "replace", "repaint",
]

# ── Templates — each embeds the exact keyword for its priority tier ───────────
TEMPLATES = {
    "Water": {
        "High": [
            "There is a burst pipe near {area} causing flooding on {street} street",
            "Sewage overflow on {street} street mixing with drinking water in {area}",
            "Toxic smell coming from water supply in {area} — emergency situation",
            "Severe damage to water pipeline near {area} causing flooding",
            "Dangerous water leakage from burst pipe near {area} park",
            "Gas leakage smell detected near water pumping station in {area}",
            "Open manhole near water line on {street} street in {area}",
            "Emergency: burst pipe flooding {street} street in {area}",
        ],
        "Medium": [
            "No water supply in {area} for {days} days — issue not resolved",
            "Low pressure in water supply at {area} since {days} days",
            "Water leakage on {street} street — repair needed urgently",
            "Drainage issue near {area} causing water stagnation",
            "Water meter not working in {area} — maintenance required",
            "Broken water pipeline on {street} street needs repair",
            "No water supply to {area} apartments — problem persists for {days} days",
            "Water supply delay in {area} — slow service from department",
        ],
        "Low": [
            "Request for new water connection in {area}",
            "Suggestion to upgrade water pipelines on {street} street",
            "Inquiry about water bill for {area} residents",
            "Feedback on water quality improvement in {area}",
            "Request to install water meter in {area}",
            "Information needed about water supply schedule for {area}",
            "Minor damage to water tap near {area} — replace requested",
            "Cleaning request for water tank in {area}",
        ],
    },
    "Electricity": {
        "High": [
            "Exposed wire near {area} park — dangerous for children",
            "Electric shock reported near {street} street in {area}",
            "Live wire fallen on {street} road in {area} — emergency",
            "Short circuit in transformer near {area} causing fire",
            "Sparking from electric pole on {street} street in {area}",
            "Dangerous exposed electric wires near {area} school",
            "Fire from electrical panel near {area} — emergency situation",
            "Explosion in transformer near {area} — severe damage reported",
        ],
        "Medium": [
            "Power cut in {area} for {days} days — issue not resolved",
            "Streetlight off on {street} street for {days} days — problem",
            "No electricity in {area} since {days} days — repair needed",
            "Frequent power cuts in {area} — maintenance required",
            "Electricity meter broken in {area} — not working properly",
            "Transformer issue in {area} causing power outage — delay in repair",
            "Streetlight off near {area} park — safety issue",
            "Power cut affecting {area} residents — slow service from department",
        ],
        "Low": [
            "Request for new electricity connection in {area}",
            "Suggestion to upgrade streetlights on {street} street",
            "Inquiry about electricity bill for {area} residents",
            "Feedback on power supply improvement in {area}",
            "Request to install new streetlight near {area} park",
            "Information needed about electricity outage schedule for {area}",
            "Minor damage to electric pole near {area} — replace requested",
            "Repaint electric poles on {street} street — improvement request",
        ],
    },
    "Road": {
        "High": [
            "Collapsed road on {street} near {area} — dangerous for vehicles",
            "Open manhole on {street} road in {area} — accident risk",
            "Accident occurred due to pothole on {street} road in {area}",
            "Severe damage to {street} road near {area} after flooding",
            "Dangerous collapsed road section near {area} — emergency repair needed",
            "Road flooding near {area} causing dangerous conditions on {street}",
            "Burst pipe under {street} road causing road collapse near {area}",
            "Emergency: collapsed road blocking {street} in {area}",
        ],
        "Medium": [
            "Pothole on {street} road in {area} — repair needed",
            "Broken footpath near {area} — maintenance required",
            "Road waterlogging in {area} during rains — drainage issue",
            "Streetlight off on {street} road — problem for night commuters",
            "Road construction debris blocking {street} for {days} days — delay",
            "Speed breaker broken on {street} — repair needed urgently",
            "Road damage near {area} — slow service from public works",
            "Divider broken on {street} road — issue reported {days} days ago",
        ],
        "Low": [
            "Request to repaint road markings on {street} in {area}",
            "Suggestion for speed breaker installation on {street} street",
            "Inquiry about road repair schedule for {area}",
            "Feedback on road quality improvement near {area}",
            "Request to install new footpath near {area} park",
            "Information needed about road widening project in {area}",
            "Minor damage to divider on {street} — replace requested",
            "Cleaning request for {street} road in {area}",
        ],
    },
    "Garbage": {
        "High": [
            "Toxic smell from garbage dump near {area} — emergency cleanup needed",
            "Sewage overflow mixing with garbage near {area} — dangerous",
            "Fire in garbage dump near {area} park — emergency",
            "Severe damage from flooding spreading garbage on {street} street",
            "Dangerous open garbage pit near {area} school — accident risk",
            "Explosion risk from gas buildup in garbage dump near {area}",
            "Toxic waste dumped near {area} — emergency situation",
            "Open manhole near garbage dump on {street} street in {area}",
        ],
        "Medium": [
            "Garbage not collected in {area} for {days} days — problem",
            "Overflowing dustbins near {area} market — maintenance required",
            "Drainage issue due to garbage blocking drain on {street} street",
            "Garbage collection delay in {area} — slow service",
            "Broken garbage bin on {street} street — repair needed",
            "Waste piling up near {area} school for {days} days — issue",
            "Garbage truck not coming to {area} — problem for {days} days",
            "Leakage from garbage bin near {area} — maintenance required",
        ],
        "Low": [
            "Request for new garbage bin on {street} street in {area}",
            "Suggestion to upgrade garbage collection in {area}",
            "Cleaning request for {area} market area",
            "Feedback on garbage collection improvement in {area}",
            "Request to install dustbin near {area} park",
            "Information needed about garbage collection schedule for {area}",
            "Minor damage to dustbin near {area} — replace requested",
            "Complaint about noise from garbage truck in {area} at night",
        ],
    },
    "General": {
        "High": [
            "Dangerous stray dogs attacking people in {area} — emergency",
            "Fire near public building in {area} — emergency situation",
            "Accident near {area} due to fallen tree on {street} road",
            "Severe damage to public property near {area} — emergency",
            "Open manhole near {area} park — dangerous for pedestrians",
            "Toxic smell from construction site near {area} — danger",
            "Explosion heard near construction site in {area}",
            "Emergency: collapsed structure near {area} on {street} street",
        ],
        "Medium": [
            "Streetlight off near {area} park — problem for residents",
            "Broken public toilet near {area} — maintenance required",
            "Drainage issue near {area} causing waterlogging — problem",
            "Stray dogs issue in {area} — not working after complaint",
            "Noise pollution from construction in {area} — issue for {days} days",
            "Encroachment on public land near {area} — repair needed",
            "Mosquito breeding in stagnant water in {area} — slow service",
            "Illegal construction in {area} — problem reported {days} days ago",
        ],
        "Low": [
            "Request for park improvement near {area}",
            "Suggestion to upgrade public toilet near {area}",
            "Inquiry about encroachment rules near {area}",
            "Feedback on public space improvement in {area}",
            "Request to install new bench in {area} park",
            "Information needed about construction rules in {area}",
            "Minor damage to park bench near {area} — replace requested",
            "Repaint public walls on {street} street — improvement request",
        ],
    },
}

AREAS   = ["Sector 12", "MK Nagar", "Green Park", "Civil Lines", "Old Town",
           "New Colony", "Lake View", "Station Road", "Market Area", "Bus Stand"]
STREETS = ["Main", "Gandhi", "Nehru", "Patel", "Shivaji",
           "Station", "Market", "Park", "Temple", "School"]

# Resolution days per priority (tighter ranges for cleaner regression signal)
RESOLUTION_DAYS = {
    "High":   (1, 3),
    "Medium": (4, 10),
    "Low":    (11, 30),
}


def generate_dataset(n: int = 500) -> pd.DataFrame:
    records = []
    categories  = list(TEMPLATES.keys())
    priorities  = ["High", "Medium", "Low"]
    start_date  = datetime(2023, 1, 1)

    # Distribute evenly: ~33 per (category × priority) combination = 495 ≈ 500
    idx = 0
    for category in categories:
        for priority in priorities:
            pool = TEMPLATES[category][priority]
            # How many rows for this bucket
            count = n // (len(categories) * len(priorities))
            for _ in range(count):
                template = pool[idx % len(pool)]
                idx += 1
                text = template.format(
                    area=random.choice(AREAS),
                    street=random.choice(STREETS),
                    days=random.randint(1, 10),
                )
                lo, hi = RESOLUTION_DAYS[priority]
                resolution_days = random.randint(lo, hi)
                date = start_date + timedelta(days=random.randint(0, 500))
                records.append({
                    "complaint_id":   f"CMP{1000 + len(records)}",
                    "complaint_text": text,
                    "category":       category,
                    "priority":       priority,
                    "date":           date.strftime("%Y-%m-%d"),
                    "resolution_days": resolution_days,
                    "status":         random.choice(["Resolved", "Pending", "In Progress"]),
                })

    # Fill remaining rows to reach exactly n
    while len(records) < n:
        category = random.choice(categories)
        priority = random.choice(priorities)
        pool     = TEMPLATES[category][priority]
        template = random.choice(pool)
        text = template.format(
            area=random.choice(AREAS),
            street=random.choice(STREETS),
            days=random.randint(1, 10),
        )
        lo, hi = RESOLUTION_DAYS[priority]
        date = start_date + timedelta(days=random.randint(0, 500))
        records.append({
            "complaint_id":    f"CMP{1000 + len(records)}",
            "complaint_text":  text,
            "category":        category,
            "priority":        priority,
            "date":            date.strftime("%Y-%m-%d"),
            "resolution_days": random.randint(lo, hi),
            "status":          random.choice(["Resolved", "Pending", "In Progress"]),
        })

    df = pd.DataFrame(records).sample(frac=1, random_state=42).reset_index(drop=True)
    return df


if __name__ == "__main__":
    df = generate_dataset(500)
    df.to_csv("complaints.csv", index=False)
    print(f"Dataset saved: {len(df)} rows")
    print(df["category"].value_counts())
    print(df["priority"].value_counts())
