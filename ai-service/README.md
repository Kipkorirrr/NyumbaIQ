# NyumbaIQ AI Service

Python 3.11+ FastAPI service for expense auditing, maintenance triage, delinquency prediction, and feedback.

```powershell
cd ai-service
python -m venv .venv
.\\.venv\\Scripts\\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --port 8000
```

Endpoints:

- `GET /health`
- `POST /api/ai/audit-expense`
- `POST /api/ai/triage-maintenance`
- `POST /api/ai/predict-default`
- `POST /api/ai/retrain`
- `POST /api/ai/feedback`
