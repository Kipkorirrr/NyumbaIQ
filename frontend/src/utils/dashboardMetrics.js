export function formatLeasePeriod(value) {
  const period = String(value ?? "").trim();
  const number = period.replace(/(?:\s+months?)+$/i, "").trim();
  if (!number || number === "-") return "—";
  return `${number} ${Number(number) === 1 ? "month" : "months"}`;
}

export function sumCompletedRentPayments(payments) {
  if (!Array.isArray(payments)) return 0;

  return payments.reduce((total, payment) => {
    const status = String(payment.status || "").toLowerCase();
    const type = String(payment.type || "rent").toLowerCase();
    const amount = Number(payment.amount);
    const items = Array.isArray(payment.items) ? payment.items : [];
    const rentAmount = items.length
      ? items.reduce((sum, item) =>
        String(item.category || "").toUpperCase() === "RENT"
          ? sum + Number(item.amount || 0)
          : sum, 0)
      : type === "rent" ? amount : 0;

    return ["completed", "paid"].includes(status) && Number.isFinite(rentAmount)
      ? total + rentAmount
      : total;
  }, 0);
}

export function hasCompletedRentPaymentForMonth(payments, month) {
  return Array.isArray(payments) && payments.some(payment => {
    const status = String(payment.status || "").toLowerCase();
    const type = String(payment.type || "rent").toLowerCase();
    const items = Array.isArray(payment.items) ? payment.items : [];
    const includesRent = items.length
      ? items.some(item => String(item.category || "").toUpperCase() === "RENT")
      : type === "rent";
    return ["completed", "paid"].includes(status) && includesRent && payment.month === month;
  });
}
