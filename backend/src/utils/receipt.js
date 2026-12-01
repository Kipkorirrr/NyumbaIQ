import PDFDocument from "pdfkit";
import * as getStream from "get-stream";
import crypto from "crypto";

export function createReceiptVerificationHash(payment) {
  const payload = [
    String(payment._id),
    String(payment.organizationId),
    String(payment.mpesaReceiptNumber || payment.receiptUrl || ""),
    String(payment.amount),
    String(payment.month),
    new Date(payment.verifiedAt || payment.createdAt || Date.now()).toISOString()
  ].join("|");

  return crypto.createHash("sha256").update(payload).digest("hex");
}

export async function generateReceiptPDF(payment, tenant) {
  const doc = new PDFDocument({ size: "A4", margin: 50 });

  doc.fontSize(20).text("Payment Receipt", { align: "center" });
  doc.moveDown(1.5);

  doc
    .fontSize(12)
    .text(`Receipt No: ${payment._id}`, { continued: true })
    .text(`    Date: ${new Date(payment.createdAt).toLocaleDateString()}`);
  doc.moveDown();

  doc.fontSize(12).text("Tenant Information", { underline: true });
  doc
    .moveDown(0.5)
    .text(`Name: ${tenant.name}`)
    .text(`Email: ${tenant.email}`)
    .moveDown();

  doc.fontSize(12).text("Property Details", { underline: true });
  doc
    .moveDown(0.5)
    .text(`Property: ${payment.property?.name || "-"}`)
    .text(`Unit: ${payment.unit?.number || "-"}`)
    .moveDown();

  doc.fontSize(12).text("Payment Details", { underline: true });
  doc.moveDown(0.5).text(`Month: ${payment.month}`);
  const items = payment.items?.length
    ? payment.items
    : [{ description: payment.billType || payment.type || "Rent", amount: payment.amount }];
  items.forEach(item => {
    doc.text(`${item.description}: KES ${Number(item.amount).toLocaleString()}`);
  });
  doc.text(`Total Amount: KES ${payment.totalAmount || payment.amount}`);
  if (payment.mpesaReceiptNumber || payment.receiptUrl) {
    doc.text(`M-Pesa Receipt No: ${payment.mpesaReceiptNumber || payment.receiptUrl}`);
  }
  doc.moveDown(2);

  if (payment.receiptVerificationHash) {
    doc
      .fontSize(10)
      .text("Verification Hash")
      .font("Courier")
      .text(payment.receiptVerificationHash)
      .moveDown(1);
  }

  doc
    .fontSize(10)
    .fillColor("gray")
    .text("Thank you for your payment!", { align: "center" });

  doc.end();

  if (getStream && typeof getStream.buffer === "function") {
    return await getStream.buffer(doc);
  }

  return await new Promise((resolve, reject) => {
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", (err) => reject(err));
  });
}