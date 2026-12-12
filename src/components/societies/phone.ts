/** "98450 12345" / "+91 98450-12345" → "+919845012345", or null if it isn't an Indian mobile. */
export function toE164(raw: string): string | null {
  const d = raw.replace(/\D/g, "")
  const ten = d.length === 12 && d.startsWith("91") ? d.slice(2) : d
  return /^[6-9]\d{9}$/.test(ten) ? `+91${ten}` : null
}
