from enum import Enum
from typing import List, Optional

from pydantic import BaseModel, Field


class ExpenseCategory(str, Enum):
    PLUMBING = "PLUMBING"
    ELECTRICAL = "ELECTRICAL"
    PAINTING = "PAINTING"
    CARPENTRY = "CARPENTRY"
    GENERAL = "GENERAL"


class AuditExpenseRequest(BaseModel):
    expense_id: Optional[str] = None
    amount: float = Field(gt=0, allow_inf_nan=False)
    category: ExpenseCategory
    property_location: str
    property_tier: str = "MID"
    receipt_image: Optional[str] = None
    receipt_hash: Optional[str] = None


class ExpenseAuditResponse(BaseModel):
    isFlagged: bool
    riskScore: float
    anomalyRatio: float
    reasons: List[str]


class TriageMaintenanceRequest(BaseModel):
    maintenance_id: Optional[str] = None
    description: str
    photo_path: Optional[str] = None


class MaintenanceTriageResponse(BaseModel):
    category: str
    severityScore: int = Field(ge=1, le=10)
    urgencyLevel: str
    estimatedCostRangeKES: List[int]
    reasons: List[str] = []


class PredictDefaultRequest(BaseModel):
    tenant_id: Optional[str] = None
    payment_day_drift: float = Field(allow_inf_nan=False)
    partial_payment_frequency: float = Field(ge=0, allow_inf_nan=False)
    arrears_balance: float = Field(ge=0, allow_inf_nan=False)
    lease_tenure_months: int = Field(ge=0)


class PredictDefaultResponse(BaseModel):
    probability: float
    explanations: List[str]
    riskBand: str


class RetrainRequest(BaseModel):
    organization_id: Optional[str] = None
    model_name: str = "delinquency"


class FeedbackRequest(BaseModel):
    tenant_id: str
    organization_id: str
    model_name: str = "delinquency"
    label: str
    prediction: float
    reason: Optional[str] = None
