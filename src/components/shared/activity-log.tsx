"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import { useState } from "react"

import { DataTable } from "@/components/shared/data-table"
import { api, call } from "@/lib/api/client"
import type { Res } from "@/lib/api/types"
import { dateTime } from "@/lib/format"

type Row = Res<"/v1/admin/audit", "get">["rows"][number]

const summary = (r: Row) => {
  const d = (r.details ?? {}) as Record<string, unknown>
  const keep = Object.entries(d).filter(([k, v]) => v !== null && v !== undefined && !["id", "created_at", "updated_at"].includes(k))
  return keep.slice(0, 4).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`).join(" · ")
}

const columns: ColumnDef<Row>[] = [
  { accessorKey: "createdAt", header: "When", cell: ({ row }) => <span className="whitespace-nowrap text-xs tabular">{dateTime(row.original.createdAt)}</span> },
  { accessorKey: "actor", header: "Who", cell: ({ row }) => row.original.actor ?? "—" },
  { accessorKey: "action", header: "Action", cell: ({ row }) => <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{row.original.action}</code> },
  { id: "details", header: "Details", accessorFn: summary, cell: ({ row }) => <span className="line-clamp-2 max-w-xl text-xs text-muted-foreground">{summary(row.original)}</span> },
]

/** Admin changes, newest first; optionally for one entity (e.g. a society). */
export function ActivityLog({ entityType, entityId }: { entityType?: string; entityId?: string }) {
  const [page, setPage] = useState(1)
  const query = { page, pageSize: 25, entityType, entityId }
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "audit", query],
    queryFn: () => call(api.GET("/v1/admin/audit", { params: { query } })),
    placeholderData: keepPreviousData,
  })
  return <DataTable columns={columns} data={data?.rows} total={data?.total} page={page} onPageChange={setPage} isLoading={isLoading} exportName="activity" empty="No admin changes yet." />
}
