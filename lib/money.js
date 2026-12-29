export function formatMoney(amount) {
  const value = Number(amount) || 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(value);
}

export function roundMoney(amount) {
  return Math.round((Number(amount) || 0) * 100) / 100;
}
