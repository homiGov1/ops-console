"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import { StarIcon } from "lucide-react"
import { useRouter } from "next/navigation"

import { DataTable } from "@/components/shared/data-table"
import { SearchInput, SimpleSelect } from "@/components/shared/form"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { useUrlState } from "@/hooks/use-url-state"
import { api, call } from "@/lib/api/client"
import type { WorkerRow } from "@/lib/api/types"
import { date, phone } from "@/lib/format"

const columns: ColumnDef<WorkerRow>[] = [
  {
    accessorKey: "name",
    header: "Worker",
    enableHiding: false,
    cell: ({ row }) => (
      <div className="flex flex-col">
        <span className="flex items-center gap-1.5 font-medium">
          {row.original.isOnline && <span className="size-2 rounded-full bg-emerald-500" title="Online" />}
          {row.original.name ?? "Unnamed"}
        </span>
        <span className="text-xs text-muted-foreground">{phone(row.original.phone)}</span>
      </div>
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => <StatusBadge status={row.original.status}>{row.original.status === "deactivated" ? "Removed" : undefined}</StatusBadge>,
  },
  { accessorKey: "kycStatus", header: "KYC", cell: ({ row }) => <StatusBadge status={row.original.kycStatus} /> },
  { id: "trades", header: "Trades", accessorFn: (w) => w.trades.join(", "), cell: ({ row }) => <span className="line-clamp-1 max-w-48 text-sm">{row.original.trades.join(", ") || "—"}</span> },
  { id: "areas", header: "Areas", accessorFn: (w) => w.areas.join(", "), cell: ({ row }) => <span className="line-clamp-1 max-w-48 text-sm">{row.original.areas.join(", ") || "—"}</span> },
  {
    accessorKey: "rating",
    header: "Rating",
    cell: ({ row }) => (row.original.rating ? <span className="flex items-center gap-1 tabular"><StarIcon className="size-3.5 fill-amber-400 text-amber-400" />{row.original.rating.toFixed(1)}</span> : <span className="text-muted-foreground">New</span>),
  },
  { accessorKey: "jobsCompleted", header: "Jobs", meta: { className: "text-right" }, cell: ({ row }) => <span className="tabular">{row.original.jobsCompleted}</span> },
  { accessorKey: "createdAt", header: "Joined", cell: ({ row }) => <span className="text-xs text-muted-foreground">{date(row.original.createdAt)}</span> },
]

export function WorkersView() {
  const router = useRouter()
  const url = useUrlState()
  const page = url.getNumber("page", 1)
  const online = url.get("online")
  const query = {
    page,
    pageSize: 25,
    q: url.get("q") || undefined,
    status: url.get("status") || undefined,
    kyc: (url.get("kyc") || undefined) as "approved" | undefined,
    online: (online || undefined) as "true" | "false" | undefined,
  }
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "workers", query],
    queryFn: () => call(api.GET("/v1/admin/workers", { params: { query } })),
    placeholderData: keepPreviousData,
  })
  return (
    <>
      <PageHeader title="Workers" description="Everyone who has signed up in the Worker app." />
      <DataTable
        columns={columns}
        data={data?.rows}
        total={data?.total}
        isLoading={isLoading}
        page={page}
        onPageChange={(p) => url.set({ page: p }, { resetPage: false })}
        onRowClick={(w) => router.push(`/workers/${w.id}`)}
        exportName="workers"
        toolbar={
          <>
            <SearchInput value={url.get("q")} onChange={(v) => url.set({ q: v })} placeholder="Name or phone" />
            <SimpleSelect
              value={url.get("status")}
              onChange={(v) => url.set({ status: v })}
              allowClear="All statuses"
              size="sm"
              className="w-40"
              options={[
                { value: "active", label: "Active" },
                { value: "onboarding,kyc_pending,in_review", label: "Onboarding" },
                { value: "suspended", label: "Suspended" },
                { value: "deactivated", label: "Removed" },
              ]}
            />
            <SimpleSelect
              value={url.get("kyc")}
              onChange={(v) => url.set({ kyc: v })}
              allowClear="Any KYC"
              size="sm"
              className="w-36"
              options={["not_started", "pending", "in_review", "approved", "rejected"].map((s) => ({ value: s, label: s.replace("_", " ").replace(/^./, (c) => c.toUpperCase()) }))}
            />
            <SimpleSelect value={online} onChange={(v) => url.set({ online: v })} allowClear="Online or not" size="sm" className="w-36" options={[{ value: "true", label: "Online now" }, { value: "false", label: "Offline" }]} />
          </>
        }
      />
    </>
  )
}
