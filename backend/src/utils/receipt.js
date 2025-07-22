// backend/src/utils/receipt.js
import PDFDocument from "pdfkit";
import getStream from "get-stream";

export async function generateReceiptPDF(payment, tenant) {
  const doc = new PDFDocument({ size: "A4", margin: 50 });

  // Title
  doc.fontSize(20).text("Payment Receipt", { align: "center" });
  doc.moveDown(1.5);

  // Receipt & Date
  doc
    .fontSize(12)
    .text(`Receipt No: ${payment._id}`, { continued: true })
    .text(`    Date: ${new Date(payment.createdAt).toLocaleDateString()}`);
  doc.moveDown();

  // Tenant Info
  doc.fontSize(12).text("Tenant Information", { underline: true });
  doc
    .moveDown(0.5)
    .text(`Name: ${tenant.name}`)
    .text(`Email: ${tenant.email}`)
    .moveDown();

  // Property & Unit
  doc.fontSize(12).text("Property Details", { underline: true });
  doc
    .moveDown(0.5)
    .text(`Property: ${payment.property?.name || "-"}`)
    .text(`Unit: ${payment.unit?.number || "-"}`)
    .moveDown();

  // Payment Details
  doc.fontSize(12).text("Payment Details", { underline: true });
  doc
    .moveDown(0.5)
    .text(`Bill Type: ${payment.billType || "Rent"}`)
    .text(`Month: ${payment.month}`)
    .text(`Amount Paid: KES ${payment.amount}`)
    .text(`M-Pesa Receipt No: ${payment.receiptUrl}`)
    .moveDown(2);

  // Footer
  doc
    .fontSize(10)
    .fillColor("gray")
    .text("Thank you for your payment!", { align: "center" });

  doc.end();
  return await getStream.buffer(doc);
}