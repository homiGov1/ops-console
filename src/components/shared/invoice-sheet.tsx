"use client"

import { useQuery } from "@tanstack/react-query"
import Link from "next/link"

import { Facts } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { useUrlState } from "@/hooks/use-url-state"
import { api, call } from "@/lib/api/client"
import { date, label, money, month } from "@/lib/format"

/** Invoice detail in a side sheet, opened with ?open=<invoice id>. */
export function InvoiceSheet() {
  const url = useUrlState()
  const id = url.get("open")
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "invoice", id],
    queryFn: () => call(api.GET("/v1/admin/transactions/invoices/{id}", { params: { path: { id } } })),
    enabled: !!id,
  })
  return (
    <Sheet open={!!id} onOpenChange={(o) => !o && url.set({ open: null }, { resetPage: false })}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">{data?.number ?? "Invoice"} {data && <StatusBadge status={data.status} />}</SheetTitle>
          <SheetDescription>{data ? <Link className="hover:underline" href={`/societies/${data.society.id}`}>{data.society.name}</Link> : ""} {data && `· ${month(data.periodStart)}`}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-5 px-4 pb-6">
          {isLoading && <Skeleton className="h-40 w-full" />}
          {data && (
            <>
              <Facts
                items={[
                  ["Period", `${date(data.periodStart)} – ${date(data.periodEnd)}`],
                  ["Visits used", `${data.poolUsed} of ${data.poolTotal}`],
                  ["Issued", date(data.issuedAt)],
                  ["Due", date(data.dueAt)],
                  ["Paid", date(data.paidAt)],
                ]}
              />
              <div className="flex flex-col divide-y rounded-lg border text-sm">
                {data.lines.map((l, i) => (
                  <div key={i} className="flex items-start justify-between gap-3 p-3">
                    <div>
                      <p>{l.description ?? label(l.type)}</p>
                      <p className="text-xs text-muted-foreground">{label(l.type)}{l.occurredOn ? ` · ${date(l.occurredOn)}` : ""}</p>
                    </div>
                    <span className="tabular">{money(l.amount, true)}</span>
                  </div>
                ))}
                {!data.lines.length && <p className="p-3 text-muted-foreground">No line items.</p>}
              </div>
              <div className="flex flex-col gap-1 text-sm">
                {data.planFee > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Plan fee</span><span className="tabular">{money(data.planFee, true)}</span></div>}
                <div className="flex justify-between"><span className="text-muted-foreground">Emergencies</span><span className="tabular">{money(data.emergencyTotal, true)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Extras</span><span className="tabular">{money(data.extrasTotal, true)}</span></div>
                <div className="mt-1 flex justify-between border-t pt-2 font-semibold"><span>Total due</span><span className="tabular">{money(data.total, true)}</span></div>
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
