"use client"

import { useQuery } from "@tanstack/react-query"
import { useState } from "react"

import { SimpleSelect } from "@/components/shared/form"
import { StatusBadge } from "@/components/shared/status-badge"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { api, call } from "@/lib/api/client"
import { date, label, money } from "@/lib/format"

const TONE = { paid: "success", waived: "neutral", due: "info", overdue: "danger" } as const

/** Last 6 months, newest first, as YYYY-MM. */
function months() {
  const now = new Date()
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    return { value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: d.toLocaleDateString("en-IN", { month: "long", year: "numeric" }) }
  })
}

/** Society detail → "Maintenance": read-only collection view. The secretary marks offline payments in their app. */
export function MaintenanceTab({ id }: { id: string }) {
  const options = months()
  const [month, setMonth] = useState(options[0].value)
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "society-maintenance", id, month],
    queryFn: () => call(api.GET("/v1/admin/societies/{id}/maintenance", { params: { path: { id }, query: { month } } })),
  })
  return (
    <Card>
      <CardHeader>
        <CardTitle>Maintenance collection</CardTitle>
        <CardDescription>
          {data?.perFlat != null ? `${money(data.perFlat)} per flat · ${data.included.map((i) => i.name).join(", ")}` : "No bills for this month"}
        </CardDescription>
        <CardAction className="w-48">
          <SimpleSelect value={month} onChange={setMonth} options={options} />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {isLoading || !data ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div><dt className="text-xs text-muted-foreground">Collected</dt><dd className="text-lg font-medium tabular">{money(data.totals.collected)}</dd><dd className="text-xs text-muted-foreground">{money(data.totals.collectedOnline)} online</dd></div>
              <div><dt className="text-xs text-muted-foreground">Outstanding</dt><dd className="text-lg font-medium tabular">{money(data.totals.outstanding)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Flats paid</dt><dd className="text-lg font-medium tabular">{data.totals.paid} <span className="text-xs text-muted-foreground">of {data.totals.flats}</span></dd></div>
              <div><dt className="text-xs text-muted-foreground">Flats unpaid</dt><dd className="text-lg font-medium tabular">{data.totals.unpaid}</dd></div>
            </dl>
            {data.flats.length > 0 && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Flat</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Paid</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.flats.map((f) => (
                    <TableRow key={f.unitLabel}>
                      <TableCell>{f.unitLabel}</TableCell>
                      <TableCell className="text-right tabular">{money(f.amount)}</TableCell>
                      <TableCell><StatusBadge tone={TONE[f.status]}>{label(f.status)}</StatusBadge></TableCell>
                      <TableCell className="text-muted-foreground">{f.paidAt ? `${date(f.paidAt)} · ${label(f.paidVia ?? "")}` : "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
