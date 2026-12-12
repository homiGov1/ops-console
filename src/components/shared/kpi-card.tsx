import Link from "next/link"

import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

export function KpiCard({ label, value, hint, href, tone }: { label: string; value: React.ReactNode; hint?: React.ReactNode; href?: string; tone?: "attention" }) {
  const body = (
    <Card size="sm" className={`h-full transition-colors ${href ? "hover:bg-muted/40" : ""} ${tone === "attention" ? "ring-1 ring-amber-500/40" : ""}`}>
      <CardContent className="flex flex-col gap-1">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <span className="text-2xl font-semibold tracking-tight tabular">{value ?? <Skeleton className="h-7 w-12" />}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </CardContent>
    </Card>
  )
  return href ? <Link href={href}>{body}</Link> : body
}
