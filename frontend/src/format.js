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

// The server stores UTC instants; the browser shows them in local time.
export function formatDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}