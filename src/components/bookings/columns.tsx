"use client"

import type { ColumnDef } from "@tanstack/react-table"

import { StatusBadge } from "@/components/shared/status-badge"
import type { BookingRow } from "@/lib/api/types"
import { ago, label, money, slot } from "@/lib/format"

export const bookingColumns: ColumnDef<BookingRow>[] = [
  {
    accessorKey: "ref",
    header: "Booking",
    enableHiding: false,
    cell: ({ row }) => (
      <div className="flex flex-col">
        <span className="font-medium">{row.original.ref}</span>
        {row.original.kind === "emergency" && <span className="text-xs font-medium text-destructive">Emergency</span>}
      </div>
    ),
  },
  { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  {
    id: "issue",
    header: "Job",
    accessorFn: (b) => b.issue,
    cell: ({ row }) => (
      <div className="flex max-w-56 flex-col">
        <span className="truncate">{row.original.issue}</span>
        <span className="truncate text-xs text-muted-foreground">{row.original.category.name}</span>
      </div>
    ),
  },
  {
    id: "place",
    header: "Where",
    accessorFn: (b) => `${b.place.label} · ${b.society.name}`,
    cell: ({ row }) => (
      <div className="flex max-w-56 flex-col">
        <span className="truncate">{row.original.place.label}</span>
        <span className="truncate text-xs text-muted-foreground">{row.original.society.name}</span>
      </div>
    ),
  },
  { id: "window", header: "Slot", accessorFn: (b) => b.windowStart, cell: ({ row }) => <span className="whitespace-nowrap text-sm">{slot(row.original.windowStart, row.original.windowEnd)}</span> },
  { id: "worker", header: "Worker", accessorFn: (b) => b.worker?.name ?? "", cell: ({ row }) => row.original.worker?.name ?? <span className="text-muted-foreground">—</span> },
  { accessorKey: "funding", header: "Paid by", cell: ({ row }) => <span className="text-sm">{label(row.original.funding)}</span> },
  { id: "amount", header: "Price", accessorFn: (b) => b.price, meta: { className: "text-right" }, cell: ({ row }) => <span className="tabular">{money(row.original.price)}</span> },
  { accessorKey: "createdAt", header: "Booked", cell: ({ row }) => <span className="whitespace-nowrap text-xs text-muted-foreground">{ago(row.original.createdAt)}</span> },
]
