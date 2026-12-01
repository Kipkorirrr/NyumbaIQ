import math
import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest.mock import MagicMock, Mock, patch

from pydantic import ValidationError

from app.schemas import AuditExpenseRequest, PredictDefaultRequest
from app.services import (
    audit_expense,
    inspect_receipt,
    predict_delinquency,
    receipt_hash,
    regional_median,
    triage_maintenance,
)


class ServiceTests(unittest.TestCase):
    def test_regional_median_normalizes_tier_whitespace(self):
        self.assertEqual(
            regional_median("plumbing", " Nairobi ", " premium "),
            8500 * 1.35 * 1.25,
        )

    def test_audit_rejects_non_positive_or_non_finite_amounts(self):
        for amount in (0, -1, math.inf, math.nan):
            with self.subTest(amount=amount):
                with self.assertRaises(ValueError):
                    audit_expense("GENERAL", amount, "Nairobi", "MID", None, None)

    def test_receipt_mismatch_flags_expense(self):
        with patch("app.services.inspect_receipt", return_value=(12000, 0.2, None)):
            result = audit_expense("GENERAL", 10000, "Nairobi", "MID", "receipt.png", None)

        self.assertTrue(result["isFlagged"])
        self.assertIn("Receipt total differs", result["reasons"][0])

    def test_delinquency_rejects_invalid_risk_inputs(self):
        with self.assertRaisesRegex(ValueError, "partial_payment_frequency"):
            predict_delinquency(0, -0.1, 0, 12)
        with self.assertRaisesRegex(ValueError, "finite"):
            predict_delinquency(math.inf, 0, 0, 12)

    def test_request_schemas_reject_non_finite_numbers(self):
        with self.assertRaises(ValidationError):
            AuditExpenseRequest(
                amount=math.inf,
                category="GENERAL",
                property_location="Nairobi",
            )
        with self.assertRaises(ValidationError):
            PredictDefaultRequest(
                payment_day_drift=math.nan,
                partial_payment_frequency=0,
                arrears_balance=0,
                lease_tenure_months=12,
            )

    def test_delinquency_probability_is_bounded(self):
        result = predict_delinquency(100, 100, 1_000_000, 1)

        self.assertEqual(result["probability"], 0.99)
        self.assertEqual(result["riskBand"], "HIGH")

    def test_maintenance_triage_marks_exposed_wiring_critical(self):
        result = triage_maintenance("Exposed cable is sparking near the kitchen")

        self.assertEqual(result["category"], "ELECTRICAL")
        self.assertEqual(result["urgencyLevel"], "CRITICAL")

    def test_receipt_hash_is_stable(self):
        self.assertEqual(
            receipt_hash(b"receipt"),
            "6f32860910ca0fb2a20c7fda143666b09dbf8db5238195c90a586fb542ff0cad",
        )

    def test_receipt_ocr_prefers_currency_amounts_to_reference_numbers(self):
        image_module = types.ModuleType("PIL.Image")
        image_module.open = Mock(return_value=MagicMock())
        pil_module = types.ModuleType("PIL")
        pil_module.Image = image_module
        ocr_module = types.ModuleType("pytesseract")
        ocr_module.image_to_string = Mock(
            return_value="Receipt 987654 Date 2026-11-26 Total KES 2,500"
        )

        with tempfile.TemporaryDirectory() as directory:
            image_path = Path(directory) / "receipt.png"
            image_path.touch()
            with patch.dict(
                sys.modules, {"PIL": pil_module, "pytesseract": ocr_module}
            ):
                extracted, mismatch, error = inspect_receipt(str(image_path), 2500)

        self.assertEqual(extracted, 2500)
        self.assertEqual(mismatch, 0)
        self.assertIsNone(error)


if __name__ == "__main__":
    unittest.main()
