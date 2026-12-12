import { cn } from "cn"

import { label } from "@/lib/format"

type Tone = "neutral" | "info" | "progress" | "success" | "warning" | "danger" | "accent"

const TONES: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground ring-border",
  info: "bg-blue-50 text-blue-700 ring-blue-600/15 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-400/20",
  progress: "bg-indigo-50 text-indigo-700 ring-indigo-600/15 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-400/20",
  success: "bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20",
  warning: "bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20",
  danger: "bg-red-50 text-red-700 ring-red-600/15 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-400/20",
  accent: "bg-accent text-accent-foreground ring-amber-700/15",
}

const BY_STATUS: Record<string, Tone> = {
  // bookings
  pending_payment: "warning", searching: "info", pool_widened: "info", escalated: "danger", assigned: "progress",
  en_route: "progress", arrived: "progress", in_progress: "progress", completed: "success", incomplete: "warning",
  cancelled: "neutral", worker_no_show: "danger", resident_no_show: "warning", expired: "neutral",
  // people / societies / workers
  pending: "warning", approved: "success", rejected: "danger", removed: "neutral", invited: "info", active: "success",
  onboarding: "info", grace: "warning", suspended: "danger", churned: "neutral", kyc_pending: "warning",
  in_review: "info", deactivated: "neutral", not_started: "neutral", to_do: "neutral",
  // money
  succeeded: "success", failed: "danger", refunded: "neutral", partially_refunded: "neutral", created: "neutral",
  processed: "success", processing: "info", paid: "success", issued: "info", overdue: "danger", draft: "neutral", void: "neutral",
  verified: "success", unverified: "neutral",
  // support
  reported: "warning", reviewing: "info", awaiting_response: "info", resolved: "success", dismissed: "neutral",
  closed: "neutral", open: "warning", done: "success",
  // offers
  accepted: "success", declined: "neutral", superseded: "neutral",
}

export function StatusBadge({ status, tone, className, children }: { status?: string | null; tone?: Tone; className?: string; children?: React.ReactNode }) {
  const t = tone ?? (status ? BY_STATUS[status] : undefined) ?? "neutral"
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", TONES[t], className)}>
      {children ?? label(status)}
    </span>
  )
}
