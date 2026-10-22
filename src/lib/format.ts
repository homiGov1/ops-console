import { format, formatDistanceToNowStrict, isValid, parseISO } from "date-fns"

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 })
const inr2 = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 })
const int = new Intl.NumberFormat("en-IN")

export const money = (n: number | null | undefined, exact = false) => (n == null ? "—" : (exact ? inr2 : inr).format(n))
export const count = (n: number | null | undefined) => (n == null ? "—" : int.format(n))

const parse = (v: string | null | undefined) => {
  if (!v) return null
  const d = parseISO(v)
  return isValid(d) ? d : null
}
export const date = (v: string | null | undefined) => (parse(v) ? format(parse(v)!, "d MMM yyyy") : "—")
export const dateTime = (v: string | null | undefined) => (parse(v) ? format(parse(v)!, "d MMM yyyy, h:mm a") : "—")
export const time = (v: string | null | undefined) => (parse(v) ? format(parse(v)!, "h:mm a") : "—")
export const month = (v: string | null | undefined) => (parse(v) ? format(parse(v)!, "MMM yyyy") : "—")
export const ago = (v: string | null | undefined) => (parse(v) ? `${formatDistanceToNowStrict(parse(v)!)} ago` : "—")

/** Slot window, e.g. "21 Oct, 10:00 AM – 12:00 PM". */
export const slot = (start: string | null | undefined, end: string | null | undefined) =>
  parse(start) ? `${format(parse(start)!, "d MMM, h:mm a")}${parse(end) ? ` – ${format(parse(end)!, "h:mm a")}` : ""}` : "—"

/** snake_case enum → "Sentence case". */
export const label = (v: string | null | undefined) => (v ? (v.charAt(0).toUpperCase() + v.slice(1)).replaceAll("_", " ") : "—")

export const phone = (v: string | null | undefined) => (v ? v.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2") : "—")
