const EXACT_AMOUNT = /^-?\d+(\.\d{1,2})?$/

// The one money format for the whole app. Paise show only when there are any, so ₹4,999.50 is
// never rounded up to ₹5,000. Exact decimal strings from the API are formatted without going
// through a float, so very large totals lose no paisa on screen either.
export const formatMoney = (amount) => {
  const exact = typeof amount === 'string' && EXACT_AMOUNT.test(amount)
  const value = exact ? amount : (Math.round((Number(amount) || 0) * 100) / 100)
  const hasPaise = exact ? !/^-?\d+(\.00?)?$/.test(amount) : !Number.isInteger(value)
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(value)
}
