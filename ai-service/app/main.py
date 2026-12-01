from datetime import datetime, timezone
from fastapi import FastAPI, HTTPException

from .db import mongo_context
from .schemas import (
    AuditExpenseRequest,
    ExpenseAuditResponse,
    FeedbackRequest,
    PredictDefaultRequest,
    PredictDefaultResponse,
    RetrainRequest,
    TriageMaintenanceRequest,
    MaintenanceTriageResponse,
)
from .services import audit_expense, predict_delinquency, triage_maintenance

app = FastAPI(title="NyumbaIQ AI & Forensics", version="1.0.0")


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/api/ai/audit-expense", response_model=ExpenseAuditResponse)
async def audit_expense_endpoint(payload: AuditExpenseRequest):
    result = audit_expense(
        payload.category.value,
        payload.amount,
        payload.property_location,
        payload.property_tier,
        payload.receipt_image,
        payload.receipt_hash,
    )
    return result


@app.post("/api/ai/triage-maintenance", response_model=MaintenanceTriageResponse)
async def triage_maintenance_endpoint(payload: TriageMaintenanceRequest):
    return triage_maintenance(payload.description)


@app.post("/api/ai/predict-default", response_model=PredictDefaultResponse)
async def predict_default_endpoint(payload: PredictDefaultRequest):
    return predict_delinquency(
        payload.payment_day_drift,
        payload.partial_payment_frequency,
        payload.arrears_balance,
        payload.lease_tenure_months,
    )


@app.post("/api/ai/retrain")
async def retrain_endpoint(payload: RetrainRequest):
    async with mongo_context() as client:
        feedback_count = 0
        if client:
            database = client[__import__("os").getenv("MONGODB_DB", "renttrack")]
            feedback_count = await database.model_feedback.count_documents({
                "modelName": payload.model_name,
                **({"organizationId": payload.organization_id} if payload.organization_id else {})
            })
    return {
        "status": "queued",
        "modelName": payload.model_name,
        "feedbackCount": feedback_count,
        "retrainedAt": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/api/ai/feedback")
async def feedback_endpoint(payload: FeedbackRequest):
    if payload.label not in ("VALID_FLAG", "DISMISS"):
        raise HTTPException(status_code=400, detail="label must be VALID_FLAG or DISMISS")

    async with mongo_context() as client:
        if client:
            database = client[__import__("os").getenv("MONGODB_DB", "renttrack")]
            await database.model_feedback.insert_one({
                "tenantId": payload.tenant_id,
                "organizationId": payload.organization_id,
                "modelName": payload.model_name,
                "label": payload.label,
                "prediction": payload.prediction,
                "reason": payload.reason,
                "createdAt": datetime.now(timezone.utc),
            })
            return {"status": "recorded"}
    return {"status": "recorded_local_only"}
