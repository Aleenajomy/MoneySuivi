// Same rule as the server: Jan 31 + 1 month is Feb 28/29, never Mar 3.
export const getNextDue = (startDate, paidInstallments) => {
  const d = new Date(startDate)
  const target = d.getUTCMonth() + Number(paidInstallments) + 1
  const year = d.getUTCFullYear() + Math.floor(target / 12)
  const month = ((target % 12) + 12) % 12
  const day = Math.min(d.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate())
  return new Date(Date.UTC(year, month, day))
}
