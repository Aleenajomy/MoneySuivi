// Today's calendar date on the user's device as YYYY-MM-DD. toISOString() would give the UTC date,
// which in India is still yesterday until 05:30.
export const todayLocal = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
