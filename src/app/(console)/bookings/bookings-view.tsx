"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useRouter } from "next/navigation"

import { bookingColumns } from "@/components/bookings/columns"
import { DataTable } from "@/components/shared/data-table"
import { SearchInput, SimpleSelect } from "@/components/shared/form"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useUrlState } from "@/hooks/use-url-state"
import { api, call } from "@/lib/api/client"
import { useLookups } from "@/lib/api/queries"

const STATUS_SETS = [
  { value: "searching,pool_widened,assigned,en_route,arrived,in_progress", label: "Live" },
  { value: "escalated,worker_no_show", label: "Needs a worker" },
  { value: "pending_payment", label: "Awaiting payment" },
  { value: "completed", label: "Completed" },
  { value: "incomplete,resident_no_show", label: "Incomplete / not home" },
  { value: "cancelled,expired", label: "Cancelled / expired" },
]

export function BookingsView() {
  const router = useRouter()
  const url = useUrlState()
  const { data: lk } = useLookups()
  const page = url.getNumber("page", 1)
  const query = {
    page,
    pageSize: 25,
    q: url.get("q") || undefined,
    status: url.get("status") || undefined,
    kind: (url.get("kind") || undefined) as "standard" | "emergency" | undefined,
    societyId: url.get("society") || undefined,
    funding: (url.get("funding") || undefined) as "society_pool" | "resident_allowance" | "addon_pack" | "self_pay" | "society_billed" | undefined,
    from: url.get("from") || undefined,
    to: url.get("to") || undefined,
    sort: (url.get("sort") || "created_at") as "created_at" | "window_start" | "status",
    dir: (url.get("dir") || "desc") as "asc" | "desc",
  }
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "bookings", query],
    queryFn: () => call(api.GET("/v1/admin/bookings", { params: { query } })),
    placeholderData: keepPreviousData,
  })
  const filtered = ["q", "status", "kind", "society", "funding", "from", "to"].some((k) => url.get(k))

  return (
    <>
      <PageHeader title="Bookings" description="Every booking from residents, secretaries and ops." />
      {error && <p className="text-sm text-destructive">{error.message}</p>}
      <DataTable
        columns={bookingColumns}
        data={data?.rows}
        total={data?.total}
        isLoading={isLoading}
        page={page}
        pageSize={25}
        onPageChange={(p) => url.set({ page: p }, { resetPage: false })}
        onRowClick={(b) => router.push(`/bookings/${b.id}`)}
        exportName="bookings"
        toolbar={
          <>
            <SearchInput value={url.get("q")} onChange={(v) => url.set({ q: v })} placeholder="Ref, e.g. HMG-1042" className="w-full sm:w-48" />
            <SimpleSelect value={url.get("status")} onChange={(v) => url.set({ status: v })} options={STATUS_SETS} allowClear="All statuses" size="sm" className="w-44" />
            <SimpleSelect
              value={url.get("society")}
              onChange={(v) => url.set({ society: v })}
              options={(lk?.societies ?? []).map((s) => ({ value: s.id, label: s.name }))}
              allowClear="All societies"
              size="sm"
              className="w-44"
            />
            <SimpleSelect
              value={url.get("kind")}
              onChange={(v) => url.set({ kind: v })}
              options={[{ value: "standard", label: "Standard" }, { value: "emergency", label: "Emergency" }]}
              allowClear="Any kind"
              size="sm"
              className="w-32"
            />
            <SimpleSelect
              value={url.get("funding")}
              onChange={(v) => url.set({ funding: v })}
              options={[
                { value: "resident_allowance", label: "Free use" },
                { value: "society_pool", label: "Society reserve (retired)" },
                { value: "addon_pack", label: "Add-on pack" },
                { value: "self_pay", label: "Self pay" },
                { value: "society_billed", label: "Society billed" },
              ]}
              allowClear="Any payer"
              size="sm"
              className="w-36"
            />
            <div className="flex items-center gap-1">
              <Input type="date" aria-label="Booked from" value={url.get("from")} onChange={(e) => url.set({ from: e.target.value })} className="h-7 w-36" />
              <span className="text-xs text-muted-foreground">to</span>
              <Input type="date" aria-label="Booked to" value={url.get("to")} onChange={(e) => url.set({ to: e.target.value })} className="h-7 w-36" />
            </div>
            <SimpleSelect
              value={`${query.sort}:${query.dir}`}
              onChange={(v) => {
                const [sort, dir] = (v || "created_at:desc").split(":")
                url.set({ sort, dir })
              }}
              options={[
                { value: "created_at:desc", label: "Newest first" },
                { value: "created_at:asc", label: "Oldest first" },
                { value: "window_start:desc", label: "Slot, latest" },
                { value: "window_start:asc", label: "Slot, earliest" },
              ]}
              size="sm"
              className="w-36"
            />
            {filtered && (
              <Button variant="ghost" size="sm" onClick={() => router.replace("/bookings")}>
                Clear
              </Button>
            )}
          </>
        }
      />
    </>
  )
}
