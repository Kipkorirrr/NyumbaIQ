import express from "express";
import mongoose from "mongoose";
import { Payment } from "../models/Payment.js";
import Tenant from "../models/Tenant.js";
import { sendReceiptEmail } from "../utils/email.js";
import { generateReceiptPDF, createReceiptVerificationHash } from "../utils/receipt.js";
import { runAsSystem } from "../utils/tenantScope.js";

const router = express.Router();

router.post("/callback", async (req, res) => {
  return runAsSystem(async () => {
    try {
      const { Body } = req.body;
      if (!Body?.stkCallback) return res.sendStatus(400);

      const callback = Body.stkCallback;
      const metadata = callback.CallbackMetadata?.Item || [];
      const amount = Number(metadata.find((item) => item.Name === "Amount")?.Value);
      const phone = String(metadata.find((item) => item.Name === "PhoneNumber")?.Value || "");
      const mpesaCode = metadata.find((item) => item.Name === "MpesaReceiptNumber")?.Value || null;

      if (mpesaCode) {
        const alreadyReconciled = await Payment.findOne({
          mpesaReceiptNumber: mpesaCode,
          status: "completed"
        });
        if (alreadyReconciled) return res.json({ ResultCode: 0, ResultDesc: "Already reconciled" });
      }

      const checkoutRequestId = callback.CheckoutRequestID;
      if (!checkoutRequestId) return res.sendStatus(400);

      if (callback.ResultCode !== 0) {
        await Payment.findOneAndUpdate(
          { status: "pending", checkoutRequestId },
          {
            $set: {
              status: "failed",
              mpesaResultCode: callback.ResultCode,
              mpesaResultDescription: callback.ResultDesc,
              callbackPayload: req.body,
              mpesaPhoneNumber: phone
            },
            $inc: { reconciliationAttempts: 1 }
          }
        );
        return res.json({ ResultCode: 0, ResultDesc: "Callback received" });
      }

      const pending = await Payment.findOne({
        status: "pending",
        checkoutRequestId
      });
      if (!pending) return res.json({ ResultCode: 0, ResultDesc: "Already reconciled" });

      if (amount && Number(pending.amount) !== amount) {
        await Payment.findOneAndUpdate(
          { _id: pending._id, status: "pending", checkoutRequestId },
          {
            $set: {
              status: "failed",
              mpesaResultCode: callback.ResultCode,
              mpesaResultDescription: "Callback amount mismatch",
              callbackPayload: req.body
            },
            $inc: { reconciliationAttempts: 1 }
          }
        );
        return res.json({ ResultCode: 0, ResultDesc: "Amount mismatch recorded" });
      }

      const verifiedAt = new Date();
      const hashSource = {
        _id: pending._id,
        organizationId: pending.organizationId,
        mpesaReceiptNumber: mpesaCode,
        amount: pending.amount,
        month: pending.month,
        verifiedAt
      };
      const verificationHash = createReceiptVerificationHash(hashSource);

      const reconciled = await Payment.findOneAndUpdate(
        {
          _id: pending._id,
          status: "pending",
          checkoutRequestId,
          ...(mpesaCode ? { mpesaReceiptNumber: { $in: [null, mpesaCode] } } : {})
        },
        {
          $set: {
            status: "completed",
            amount: pending.amount,
            mpesaReceiptNumber: mpesaCode,
            receiptUrl: mpesaCode,
            mpesaPhoneNumber: phone,
            mpesaResultCode: callback.ResultCode,
            mpesaResultDescription: callback.ResultDesc,
            receiptVerificationHash: verificationHash,
            verifiedAt,
            callbackPayload: req.body
          },
          $inc: { reconciliationAttempts: 1 }
        },
        { new: true }
      );

      if (!reconciled) return res.json({ ResultCode: 0, ResultDesc: "Already reconciled" });

      const tenant = await Tenant.findOne({
        organizationId: reconciled.organizationId,
        user: reconciled.tenant
      });
      if (tenant) {
        try {
          const pdf = await generateReceiptPDF(reconciled, tenant);
          await sendReceiptEmail(tenant, reconciled, pdf);
        } catch (emailError) {
          console.warn("M-Pesa receipt email dispatch failed:", emailError.message);
        }
      }

      return res.json({ ResultCode: 0, ResultDesc: "Accepted" });
    } catch (error) {
      if (error?.code === 11000) {
        return res.json({ ResultCode: 0, ResultDesc: "Already reconciled" });
      }
      console.error("M-Pesa STK callback error:", error);
      return res.status(500).json({ ResultCode: 1, ResultDesc: "Callback processing failed" });
    }
  });
});

router.post("/c2b/validation", async (req, res) => {
  return runAsSystem(async () => {
    res.json({ ResultCode: 0, ResultDesc: "Accepted" });
  });
});

router.post("/c2b/confirmation", async (req, res) => {
  return runAsSystem(async () => {
    try {
      const {
        TransID,
        TransAmount,
        MSISDN,
        BillRefNumber,
        ResultDesc
      } = req.body;

      if (!TransID) return res.sendStatus(400);

      const duplicate = await Payment.findOne({ mpesaReceiptNumber: TransID });
      if (duplicate) {
        return res.json({ ResultCode: 0, ResultDesc: "Already reconciled" });
      }

      const phone = String(MSISDN || "").replace(/\D/g, "");
      let tenant = null;
      if (BillRefNumber) {
        const tenantFilters = [];
        if (mongoose.Types.ObjectId.isValid(BillRefNumber)) {
          tenantFilters.push({ _id: BillRefNumber }, { user: BillRefNumber });
        }
        if (tenantFilters.length) tenant = await Tenant.findOne({ $or: tenantFilters });
      }
      if (!tenant && phone) {
        tenant = await Tenant.findOne({
          phone: { $in: [phone, `+${phone}`, `0${phone.slice(-9)}`] }
        });
      }

      if (!tenant) {
        return res.json({ ResultCode: 0, ResultDesc: "Accepted for later reconciliation" });
      }

      const month = new Date().toISOString().slice(0, 7);
      const amount = Number(TransAmount);
      const verifiedAt = new Date();

      const pending = await Payment.findOne({
        organizationId: tenant.organizationId,
        tenant: tenant.user,
        amount,
        month,
        status: "pending"
      }).sort({ createdAt: 1 });

      let reconciled;
      if (pending) {
        const hashSource = {
          _id: pending._id,
          organizationId: pending.organizationId,
          mpesaReceiptNumber: TransID,
          amount,
          month,
          verifiedAt
        };
        reconciled = await Payment.findOneAndUpdate(
          {
            _id: pending._id,
            status: "pending",
            mpesaReceiptNumber: { $in: [null, TransID] }
          },
          {
            $set: {
              status: "completed",
              mpesaReceiptNumber: TransID,
              receiptUrl: TransID,
              mpesaPhoneNumber: phone,
              mpesaResultCode: 0,
              mpesaResultDescription: ResultDesc || "C2B payment confirmed",
              receiptVerificationHash: createReceiptVerificationHash(hashSource),
              verifiedAt,
              callbackPayload: req.body
            },
            $inc: { reconciliationAttempts: 1 }
          },
          { new: true }
        );
      } else {
        const created = await Payment.create({
          organizationId: tenant.organizationId,
          tenant: tenant.user,
          unit: tenant.unitId,
          property: tenant.propertyId,
          amount,
          totalAmount: amount,
          items: [{ category: "RENT", description: "Rent", amount }],
          paymentCategory: "RENT",
          month,
          type: "rent",
          status: "completed",
          mpesaReceiptNumber: TransID,
          receiptUrl: TransID,
          mpesaPhoneNumber: phone,
          mpesaResultCode: 0,
          mpesaResultDescription: ResultDesc || "C2B payment confirmed",
          verifiedAt,
          callbackPayload: req.body
        });
        created.receiptVerificationHash = createReceiptVerificationHash(created);
        reconciled = await created.save();
      }

      if (reconciled) {
        try {
          const pdf = await generateReceiptPDF(reconciled, tenant);
          await sendReceiptEmail(tenant, reconciled, pdf);
        } catch (emailError) {
          console.warn("M-Pesa C2B receipt email dispatch failed:", emailError.message);
        }
      }

      return res.json({ ResultCode: 0, ResultDesc: "Accepted" });
    } catch (error) {
      if (error?.code === 11000) {
        return res.json({ ResultCode: 0, ResultDesc: "Already reconciled" });
      }
      console.error("M-Pesa C2B confirmation error:", error);
      return res.status(500).json({ ResultCode: 1, ResultDesc: "Reconciliation failed" });
    }
  });
});

export default router;
