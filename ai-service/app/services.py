import hashlib
import math
import re
from pathlib import Path
from typing import Optional, Tuple


BASELINE_MEDIAN = {
    "PLUMBING": 8500,
    "ELECTRICAL": 6500,
    "PAINTING": 15000,
    "CARPENTRY": 9000,
    "GENERAL": 5000,
}

LOCATION_MULTIPLIER = {
    "NAIROBI": 1.35,
    "NAIROBI WEST": 1.15,
    "NAIROBI EAST": 1.10,
    "MOMBASA": 1.10,
    "KISUMU": 0.95,
    "NAKURU": 0.95,
    "ELDORET": 0.90,
}

TIER_MULTIPLIER = {"LOW": 0.85, "MID": 1.0, "PREMIUM": 1.25}


def regional_median(category: str, location: str, tier: str) -> float:
    location_key = location.upper().strip()
    location_factor = LOCATION_MULTIPLIER.get(location_key, 1.0)
    tier_factor = TIER_MULTIPLIER.get(tier.upper().strip(), 1.0)
    return BASELINE_MEDIAN.get(category.upper(), BASELINE_MEDIAN["GENERAL"]) * location_factor * tier_factor


def receipt_hash(image_bytes: bytes) -> str:
    return hashlib.sha256(image_bytes).hexdigest()


def _require_finite(name: str, value: float) -> None:
    if not math.isfinite(value):
        raise ValueError(f"{name} must be a finite number")


def inspect_receipt(image_path: Optional[str], claimed_amount: float) -> Tuple[Optional[float], Optional[float], Optional[str]]:
    _require_finite("claimed_amount", claimed_amount)
    if claimed_amount <= 0:
        raise ValueError("claimed_amount must be greater than zero")

    if not image_path:
        return None, None, None

    path = Path(image_path)
    if not path.exists():
        return None, None, "Receipt image could not be found"

    try:
        from PIL import Image
    except ImportError:
        return None, None, "Receipt inspection is unavailable: Pillow is not installed"

    try:
        import pytesseract
    except ImportError:
        return None, None, "Receipt OCR is unavailable: pytesseract is not installed"

    try:
        with Image.open(path) as image:
            text = pytesseract.image_to_string(image)
    except (OSError, ValueError):
        return None, None, "Receipt image could not be opened"
    except (pytesseract.TesseractNotFoundError, pytesseract.TesseractError):
        return None, None, "Receipt OCR failed; check the Tesseract installation"

    currency_amounts = re.findall(
        r"(?:\bKES|\bKSH)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)"
        r"|([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:\bKES|\bKSH)",
        text,
        re.IGNORECASE,
    )
    amounts = [
        float(value.replace(",", ""))
        for pair in currency_amounts
        for value in pair
        if value
    ]
    if not amounts:
        amounts = [
            float(value.replace(",", ""))
            for value in re.findall(r"[0-9][0-9,]*(?:\.[0-9]{1,2})?", text)
        ]
    if not amounts:
        return None, None, "Receipt text could not be read"

    extracted_total = max(amounts)
    mismatch_ratio = abs(extracted_total - claimed_amount) / claimed_amount
    return extracted_total, mismatch_ratio, None


def audit_expense(category: str, amount: float, location: str, tier: str,
                  receipt_image: Optional[str], receipt_hash_value: Optional[str]) -> dict:
    _require_finite("amount", amount)
    if amount <= 0:
        raise ValueError("amount must be greater than zero")

    median = regional_median(category, location, tier)
    ratio = amount / median
    reasons = []

    if ratio > 2.0:
        reasons.append(f"Entered amount is {ratio:.2f}x the regional median")

    extracted, mismatch_ratio, inspection_error = inspect_receipt(receipt_image, amount)
    if extracted is not None and mismatch_ratio is not None and mismatch_ratio > 0.05:
        reasons.append(f"Receipt total differs from entered amount by {mismatch_ratio:.1%}")

    if receipt_hash_value:
        reasons.append("Receipt hash supplied for duplicate evaluation")

    if inspection_error:
        reasons.append(inspection_error)

    risk_score = min(1.0, max(0.0, (ratio - 0.75) / 1.25))
    if mismatch_ratio is not None and mismatch_ratio > 0.05:
        risk_score = min(1.0, risk_score + 0.25)
    if inspection_error:
        risk_score = min(1.0, risk_score + 0.05)

    return {
        "isFlagged": bool(ratio > 2.0 or (mismatch_ratio is not None and mismatch_ratio > 0.05)),
        "riskScore": round(risk_score, 4),
        "anomalyRatio": round(ratio, 4),
        "reasons": reasons,
    }


def triage_maintenance(description: str) -> dict:
    text = description.lower()
    electrical_terms = ("wire", "shock", "electrical", "sparking", "exposed cable")
    plumbing_terms = ("pipe", "water", "burst", "leak", "flood")
    structural_terms = ("wall", "ceiling", "roof", "door", "window")

    if any(term in text for term in electrical_terms):
        category = "ELECTRICAL"
        severity = 9 if any(term in text for term in ("exposed", "sparking", "shock")) else 7
        cost = [3000, 18000]
    elif any(term in text for term in plumbing_terms):
        category = "PLUMBING"
        severity = 9 if any(term in text for term in ("burst", "flood")) else 7
        cost = [2500, 16000]
    elif any(term in text for term in structural_terms):
        category = "CARPENTRY"
        severity = 5
        cost = [5000, 25000]
    else:
        category = "GENERAL"
        severity = 4
        cost = [1000, 8000]

    urgency = "CRITICAL" if severity >= 8 else "MEDIUM" if severity >= 5 else "LOW"
    return {
        "category": category,
        "severityScore": severity,
        "urgencyLevel": urgency,
        "estimatedCostRangeKES": cost,
        "reasons": [f"Heuristic classification matched {category.lower()} issue terms"],
    }


def predict_delinquency(payment_day_drift: float, partial_payment_frequency: float,
                        arrears_balance: float, lease_tenure_months: int) -> dict:
    for name, value in (
        ("payment_day_drift", payment_day_drift),
        ("partial_payment_frequency", partial_payment_frequency),
        ("arrears_balance", arrears_balance),
    ):
        _require_finite(name, value)
    if partial_payment_frequency < 0:
        raise ValueError("partial_payment_frequency must be non-negative")
    if arrears_balance < 0:
        raise ValueError("arrears_balance must be non-negative")
    if lease_tenure_months < 0:
        raise ValueError("lease_tenure_months must be non-negative")

    drift_risk = min(0.35, max(0.0, payment_day_drift) * 0.055)
    partial_risk = min(0.20, max(0.0, partial_payment_frequency) * 0.10)
    arrears_risk = min(0.35, arrears_balance / 50000)
    tenure_risk = min(0.10, 0.10 if lease_tenure_months < 6 else 0.0)
    probability = min(0.99, 0.08 + drift_risk + partial_risk + arrears_risk + tenure_risk)

    explanations = []
    if payment_day_drift > 2:
        explanations.append(f"Payment date drifted by {payment_day_drift:.1f} days")
    if partial_payment_frequency > 0:
        explanations.append(f"Partial-payment frequency is {partial_payment_frequency:.2f}")
    if arrears_balance > 0:
        explanations.append(f"Outstanding arrears are KES {arrears_balance:.0f}")
    if lease_tenure_months < 6:
        explanations.append("Lease tenure is less than 6 months")
    if not explanations:
        explanations.append("No high-risk delinquency indicators detected")

    risk_band = "HIGH" if probability >= 0.70 else "MEDIUM" if probability >= 0.40 else "LOW"
    return {"probability": round(probability, 4), "explanations": explanations, "riskBand": risk_band}
