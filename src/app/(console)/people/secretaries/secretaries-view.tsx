"use client"

import { useQuery } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { DataTable } from "@/components/shared/data-table"
import { SimpleSelect } from "@/components/shared/form"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { useUrlState } from "@/hooks/use-url-state"
import { api, call } from "@/lib/api/client"
import type { Res } from "@/lib/api/types"
import { date, phone } from "@/lib/format"

type Row = Res<"/v1/admin/secretaries", "get">[number]

const columns: ColumnDef<Row>[] = [
  {
    accessorKey: "name",
    header: "Secretary",
    enableHiding: false,
    cell: ({ row }) => (
      <div className="flex flex-col">
        <span className="font-medium">{row.original.name ?? "Unnamed"}</span>
        <span className="text-xs text-muted-foreground">{phone(row.original.phone)}</span>
      </div>
    ),
  },
  {
    id: "society",
    header: "Society",
    accessorFn: (r) => r.society.name,
    cell: ({ row }) => <Link href={`/societies/${row.original.society.id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">{row.original.society.name}</Link>,
  },
  { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  { id: "account", header: "Signed in", accessorFn: (r) => (r.hasAccount ? "yes" : "no"), cell: ({ row }) => (row.original.hasAccount ? "Yes" : <span className="text-muted-foreground">Not yet</span>) },
  { accessorKey: "invitedAt", header: "Added", cell: ({ row }) => <span className="text-xs">{date(row.original.invitedAt)}</span> },
  { accessorKey: "acceptedAt", header: "Active since", cell: ({ row }) => <span className="text-xs">{date(row.original.acceptedAt)}</span> },
]

export function SecretariesView() {
  const router = useRouter()
  const url = useUrlState()
  const status = (url.get("status") || undefined) as "invited" | "active" | "removed" | undefined
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "secretaries", status],
    queryFn: () => call(api.GET("/v1/admin/secretaries", { params: { query: { status } } })),
  })
  return (
    <>
      <PageHeader title="Secretaries" description="One active secretary per society. Add or replace them from the society’s page." />
      <DataTable
        columns={columns}
        data={data}
        isLoading={isLoading}
        onRowClick={(r) => router.push(`/people/${r.profileId}`)}
        exportName="secretaries"
        toolbar={
          <SimpleSelect
            value={url.get("status")}
            onChange={(v) => url.set({ status: v })}
            allowClear="Invited & active"
            size="sm"
            className="w-40"
            options={[{ value: "invited", label: "Invited" }, { value: "active", label: "Active" }, { value: "removed", label: "Removed" }]}
          />
        }
      />
    </>
  )
}
