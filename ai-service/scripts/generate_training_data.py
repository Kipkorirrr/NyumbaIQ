import csv
import random
from pathlib import Path

CATEGORIES = ["PLUMBING", "ELECTRICAL", "PAINTING", "CARPENTRY", "GENERAL"]
MEDIAN = {
    "PLUMBING": 8500,
    "ELECTRICAL": 6500,
    "PAINTING": 15000,
    "CARPENTRY": 9000,
    "GENERAL": 5000,
}

random.seed(2026)
output = Path(__file__).with_name("synthetic_delinquency_data.csv")

with output.open("w", newline="", encoding="utf-8") as handle:
    writer = csv.writer(handle)
    writer.writerow([
        "payment_day_drift",
        "partial_payment_frequency",
        "arrears_balance",
        "lease_tenure_months",
        "defaulted",
    ])
    for _ in range(5000):
        drift = max(0.0, random.gauss(2.0, 3.5))
        partial = random.random() * (0.8 if drift > 3 else 0.35)
        arrears = max(0.0, random.gauss(12000 if drift > 3 else 3000, 9000))
        tenure = random.randint(1, 48)
        score = (drift * 0.055) + (partial * 0.10) + (arrears / 50000 * 0.35)
        defaulted = int(score > 0.32 or random.random() < 0.08)
        writer.writerow([round(drift, 2), round(partial, 2), round(max(0, arrears), 2), tenure, defaulted])

print(output)
