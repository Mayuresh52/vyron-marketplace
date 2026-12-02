// Gym settings already store a currency (INR by default). Once the session
// carries it, this will read it. Until then it formats as Indian rupees.
export function formatMoney(value) {
  const number = Number(value);
  if (Number.isNaN(number)) return value;
  return number.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
  });
}