import nodemailer from "nodemailer";
import { google } from "googleapis";

const OAuth2 = google.auth.OAuth2;
const oauth2Client = new OAuth2(
  process.env.GMAIL_CLIENT_ID,
  process.env.GMAIL_CLIENT_SECRET,
  process.env.GMAIL_REDIRECT_URI
);

oauth2Client.setCredentials({ refresh_token: process.env.GMAIL_REFRESH_TOKEN });

export const sendReceiptEmail = async (tenant, payment, pdfBuffer) => {
  const accessToken = await oauth2Client.getAccessToken();

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      type: "OAuth2",
      user: process.env.GMAIL_SENDER,
      clientId: process.env.GMAIL_CLIENT_ID,
      clientSecret: process.env.GMAIL_CLIENT_SECRET,
      refreshToken: process.env.GMAIL_REFRESH_TOKEN,
      accessToken: accessToken.token
    }
  });

  const mailOptions = {
    from: `"RentTrack Receipts" <${process.env.GMAIL_SENDER}>`,
    to: tenant.email,
    subject: "Your Rent Receipt",
    html: `
      <p>Hi ${tenant.name},</p>
      <p>Thank you for your payment for ${payment.month}. Your receipt is attached as a PDF.</p>
      <p>Regards,<br/>RentTrack Team</p>
    `,
    attachments: [{
      filename: `Receipt-${payment._id}.pdf`,
      content: pdfBuffer,
      contentType: "application/pdf"
    }]
  };

  await transporter.sendMail(mailOptions);
};