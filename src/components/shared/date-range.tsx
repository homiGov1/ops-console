"use client"

import { Input } from "@/components/ui/input"

export function DateRange({ from, to, onChange }: { from: string; to: string; onChange: (p: { from?: string; to?: string }) => void }) {
  return (
    <div className="flex items-center gap-1">
      <Input type="date" aria-label="From" value={from} onChange={(e) => onChange({ from: e.target.value })} className="h-7 w-36" />
      <span className="text-xs text-muted-foreground">to</span>
      <Input type="date" aria-label="To" value={to} onChange={(e) => onChange({ to: e.target.value })} className="h-7 w-36" />
    </div>
  )
}
