import axios from "axios";

let accessTokenCache = null;

function darajaBaseUrl() {
  return process.env.MPESA_ENVIRONMENT === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";
}

async function getAccessToken() {
  if (accessTokenCache?.expiresAt > Date.now()) return accessTokenCache.token;

  const consumerKey = process.env.MPESA_CONSUMER_KEY;
  const consumerSecret = process.env.MPESA_CONSUMER_SECRET;
  if (!consumerKey || !consumerSecret) {
    throw new Error("M-Pesa consumer credentials are not configured");
  }

  const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString("base64");
  const response = await axios.get(
    `${darajaBaseUrl()}/oauth/v1/generate?grant_type=client_credentials`,
    { headers: { Authorization: `Basic ${auth}` } }
  );

  accessTokenCache = {
    token: response.data.access_token,
    expiresAt: Date.now() + 50 * 60 * 1000
  };
  return accessTokenCache.token;
}

export async function stkPush({ phone, amount, accountRef, callbackURL }) {
  const businessShortCode = process.env.MPESA_SHORTCODE;
  const passkey = process.env.MPESA_PASSKEY;

  if (!businessShortCode || !passkey) {
    throw new Error("M-Pesa shortcode credentials are not configured");
  }

  const accessToken = await getAccessToken();

  // Build password
  const timestamp = new Date().toISOString().replace(/[-T:\.Z]/g, "").slice(0, 14);
  const password = Buffer.from(
    `${businessShortCode}${passkey}${timestamp}`
  ).toString("base64");

  // Initiate STK Push
  const response = await axios.post(
    `${darajaBaseUrl()}/mpesa/stkpush/v1/processrequest`,
    {
      BusinessShortCode: businessShortCode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: "CustomerPayBillOnline",
      Amount: amount,
      PartyA: phone,
      PartyB: businessShortCode,
      PhoneNumber: phone,
      CallBackURL: callbackURL,
      AccountReference: accountRef,
      TransactionDesc: "Rent Payment",
    },
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  return response.data;
}