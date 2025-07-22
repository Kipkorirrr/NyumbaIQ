import express from "express";
import { Payment } from "../models/Payment.js";
import Tenant from "../models/Tenant.js";
import { sendReceiptEmail } from "../utils/email.js";
import { generateReceiptPDF } from "../utils/receipt.js";

const router = express.Router();

router.post("/callback", async (req, res) => {
  const { Body } = req.body;
  if (!Body || !Body.stkCallback) return res.sendStatus(400);

  const callback = Body.stkCallback;
  const metadata = callback.CallbackMetadata?.Item || [];
  const amount = metadata.find(i => i.Name === "Amount")?.Value;
  const phone = metadata.find(i => i.Name === "PhoneNumber")?.Value;
  const mpesaCode = metadata.find(i => i.Name === "MpesaReceiptNumber")?.Value;
  // Find the pending payment (you may need to correlate by phone and status: "pending")
  const payment = await Payment.findOneAndUpdate(
    { status: "pending", amount, /* add more filters if needed */ },
    { status: callback.ResultCode === 0 ? "completed" : "failed", receiptUrl: mpesaCode },
    { new: true }
  );
  if (payment && callback.ResultCode === 0) {
    // Generate PDF receipt and email it to tenant
    const tenant = await Tenant.findOne({ userId: payment.tenant });
    const pdfBuf = await generateReceiptPDF(payment, tenant);
    await sendReceiptEmail(tenant.email, pdfBuf, payment);
  }
  res.json({ ok: true });
});

export default router;