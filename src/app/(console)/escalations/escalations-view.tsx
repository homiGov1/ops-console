"use client"

import { useQuery } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import { useRouter } from "next/navigation"
import { useState } from "react"

import { AssignDialog } from "@/components/bookings/assign-dialog"
import { bookingColumns } from "@/components/bookings/columns"
import { DataTable } from "@/components/shared/data-table"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { api, call } from "@/lib/api/client"
import type { EscalationRow } from "@/lib/api/types"
import { ago } from "@/lib/format"

export function EscalationsView() {
  const router = useRouter()
  const [target, setTarget] = useState<EscalationRow | null>(null)
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "escalated"],
    queryFn: () => call(api.GET("/v1/admin/bookings/escalated")),
    refetchInterval: 20_000,
  })
  const columns: ColumnDef<EscalationRow>[] = [
    ...(bookingColumns as ColumnDef<EscalationRow>[]).filter((c) => c.id !== "worker" && c.header !== "Booked"),
    { id: "escalated", header: "Escalated", accessorFn: (b) => b.escalatedAt, cell: ({ row }) => <span className="whitespace-nowrap text-xs text-muted-foreground">{ago(row.original.escalatedAt)}</span> },
    {
      id: "actions",
      header: "",
      enableHiding: false,
      cell: ({ row }) => (
        <Button size="sm" onClick={(e) => { e.stopPropagation(); setTarget(row.original) }}>
          Assign
        </Button>
      ),
    },
  ]
  return (
    <>
      <PageHeader
        title="Escalations"
        description="Nobody accepted these in time, or the worker didn’t turn up. Assign someone or cancel from the booking."
      />
      <DataTable
        columns={columns}
        data={data}
        isLoading={isLoading}
        onRowClick={(b) => router.push(`/bookings/${b.id}`)}
        empty="Nothing waiting for a worker."
        exportName="escalations"
      />
      <AssignDialog booking={target} open={!!target} onOpenChange={(o) => !o && setTarget(null)} />
    </>
  )
}
