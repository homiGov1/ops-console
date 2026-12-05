"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import { PlusIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { DataTable } from "@/components/shared/data-table"
import { SearchInput, SimpleSelect } from "@/components/shared/form"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import { useUrlState } from "@/hooks/use-url-state"
import { api, call } from "@/lib/api/client"
import type { SocietyRow } from "@/lib/api/types"
import { date, phone } from "@/lib/format"

const columns: ColumnDef<SocietyRow>[] = [
  {
    accessorKey: "name",
    header: "Society",
    enableHiding: false,
    cell: ({ row }) => (
      <div className="flex flex-col">
        <span className="font-medium">{row.original.name}</span>
        <span className="text-xs text-muted-foreground">{[row.original.locality, row.original.city].filter(Boolean).join(", ")}</span>
      </div>
    ),
  },
  { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  { accessorKey: "joinCode", header: "Join code", cell: ({ row }) => <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{row.original.joinCode}</code> },
  { id: "plan", header: "Plan", accessorFn: (s) => s.plan?.name ?? "", cell: ({ row }) => row.original.plan?.name ?? "—" },
  {
    id: "pool",
    header: "Reserve used",
    accessorFn: (s) => (s.pool ? `${s.pool.used}/${s.pool.total}` : ""),
    cell: ({ row }) => (row.original.pool ? <span className="tabular">{row.original.pool.used} / {row.original.pool.total}</span> : "—"),
  },
  {
    id: "secretary",
    header: "Secretary",
    accessorFn: (s) => s.secretary?.name ?? "",
    cell: ({ row }) =>
      row.original.secretary ? (
        <div className="flex flex-col">
          <span className="flex items-center gap-1.5">{row.original.secretary.name}{row.original.secretary.status === "invited" && <StatusBadge status="invited" />}</span>
          <span className="text-xs text-muted-foreground">{phone(row.original.secretary.phone)}</span>
        </div>
      ) : (
        <StatusBadge tone="warning">None</StatusBadge>
      ),
  },
  { accessorKey: "units", header: "Flats", meta: { className: "text-right" }, cell: ({ row }) => <span className="tabular">{row.original.units}</span> },
  { accessorKey: "residents", header: "Residents", meta: { className: "text-right" }, cell: ({ row }) => <span className="tabular">{row.original.residents}</span> },
  { accessorKey: "createdAt", header: "Since", cell: ({ row }) => <span className="text-xs text-muted-foreground">{date(row.original.createdAt)}</span> },
]

export function SocietiesView() {
  const router = useRouter()
  const url = useUrlState()
  const page = url.getNumber("page", 1)
  const query = { page, pageSize: 25, q: url.get("q") || undefined, status: (url.get("status") || undefined) as "active" | undefined }
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "societies", query],
    queryFn: () => call(api.GET("/v1/admin/societies", { params: { query } })),
    placeholderData: keepPreviousData,
  })
  return (
    <>
      <PageHeader
        title="Societies"
        description="Every society on homiGo, its plan and its secretary."
        actions={
          <Button render={<Link href="/societies/new" />}>
            <PlusIcon /> Register society
          </Button>
        }
      />
      <DataTable
        columns={columns}
        data={data?.rows}
        total={data?.total}
        isLoading={isLoading}
        page={page}
        onPageChange={(p) => url.set({ page: p }, { resetPage: false })}
        onRowClick={(s) => router.push(`/societies/${s.id}`)}
        exportName="societies"
        empty="No societies yet. Register the first one."
        toolbar={
          <>
            <SearchInput value={url.get("q")} onChange={(v) => url.set({ q: v })} placeholder="Name, city or join code" />
            <SimpleSelect
              value={url.get("status")}
              onChange={(v) => url.set({ status: v })}
              allowClear="All statuses"
              size="sm"
              className="w-40"
              options={["onboarding", "active", "grace", "suspended", "churned"].map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))}
            />
          </>
        }
      />
    </>
  )
}
