import axios from "axios";

const aiClient = axios.create({
  baseURL: process.env.AI_SERVICE_URL || "http://localhost:8000",
  timeout: Number(process.env.AI_SERVICE_TIMEOUT_MS || 15000)
});

export async function getAiHealth() {
  const response = await aiClient.get("/health");
  return response.data;
}

export async function auditExpense(payload) {
  const response = await aiClient.post("/api/ai/audit-expense", payload);
  return response.data;
}

export async function triageMaintenance(payload) {
  const response = await aiClient.post("/api/ai/triage-maintenance", payload);
  return response.data;
}

export async function predictDefault(payload) {
  const response = await aiClient.post("/api/ai/predict-default", payload);
  return response.data;
}

export async function retrainModel(payload) {
  const response = await aiClient.post("/api/ai/retrain", payload);
  return response.data;
}

export async function submitModelFeedback(payload) {
  const response = await aiClient.post("/api/ai/feedback", payload);
  return response.data;
}
