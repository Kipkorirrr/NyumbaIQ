import nodemailer from "nodemailer";
import dotenv from "dotenv";
dotenv.config();

// Email config - uses your real Gmail with App Password (recommended)
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: "shawnwrldke@gmail.com",
    pass: process.env.EMAIL_PASS // Put your app password in .env as EMAIL_PASS
  }
});

export async function sendEmail(to, subject, html) {
  const mailOptions = {
    from: "shawnwrldke@gmail.com",
    to,
    subject,
    html
  };
  try {
    const info = await transporter.sendMail(mailOptions);
    return { success: true, info };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

// Placeholder for future push/SMS notifications
export async function sendPushNotification(userId, message) {
  // Integrate with OneSignal or Firebase Cloud Messaging
}

export async function sendSMS(phone, message) {
  // Integrate with an SMS gateway here
}