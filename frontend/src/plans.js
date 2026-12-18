// ₹ with Indian digit grouping. Paise only show when they exist (599.5 stays 599.5).
export const rupees = (value) =>
  `\u20b9${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export function durationLabel(days) {
  const n = Number(days);
  if (n === 365) return "1 year";
  if (n === 30) return "1 month";
  if (n >= 60 && n % 30 === 0) return `${n / 30} months`;
  return `${n} day${n === 1 ? "" : "s"}`;
}

// Price for 30 days, so plans of different lengths can be compared fairly.
export const per30 = (price, days) => Number(price) / (Number(days) / 30);