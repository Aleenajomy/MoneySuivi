// Display names only: stored values and balance maths are unchanged.
// "Net Banking" (and older "Bank"/"Bank transfer") entries all land in the dashboard row shown as
// "Bank". In transfers, though, "Bank" has always moved the UPI balance, so it is shown as UPI there.
export const accountName = (value, { transfer = false } = {}) => {
  const raw = String(value || '').trim().toLowerCase()
  if (transfer && raw === 'bank') return 'UPI'
  if (raw === 'net banking' || raw === 'bank' || raw === 'bank transfer') return 'Bank'
  if (raw === 'wallet') return 'UPI'
  return value || ''
}

// What a transaction card shows under its title. "Other" is kept as the person chose it even
// though it is stored with an internal account type.
export const transactionAccountName = (tx) =>
  tx.paymentMethod === 'Other' ? 'Other' : accountName(tx.accountType || tx.paymentMethod)

// Accounts offered in transfers; "Bank" is left out because it is the same balance as UPI.
export const TRANSFER_ACCOUNTS = ['UPI', 'Cash', 'Net Banking', 'Credit Card', 'Debit Card']
