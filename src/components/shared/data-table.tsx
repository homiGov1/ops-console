"use client"

import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type VisibilityState,
} from "@tanstack/react-table"
import { ChevronLeftIcon, ChevronRightIcon, DownloadIcon, Settings2Icon } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { count } from "@/lib/format"

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData, TValue> {
    /** Value written to CSV for this column (defaults to the accessor value). */
    csv?: (row: TData) => unknown
    className?: string
  }
}

type Props<T> = {
  columns: ColumnDef<T, any>[] // eslint-disable-line @typescript-eslint/no-explicit-any
  data: T[] | undefined
  isLoading?: boolean
  /** Server paging: total row count plus the current page (1-based). Omit for a client-side list. */
  total?: number
  page?: number
  pageSize?: number
  onPageChange?: (page: number) => void
  onRowClick?: (row: T) => void
  toolbar?: React.ReactNode
  empty?: React.ReactNode
  exportName?: string
}

function toCsv<T>(rows: T[], columns: ColumnDef<T, unknown>[]) {
  const cols = columns.filter((c) => c.id !== "actions" && (c.meta?.csv || "accessorKey" in c || "accessorFn" in c))
  const head = cols.map((c) => (typeof c.header === "string" ? c.header : (c.id ?? "")))
  const value = (row: T, c: ColumnDef<T, unknown>) => {
    if (c.meta?.csv) return c.meta.csv(row)
    if ("accessorFn" in c && c.accessorFn) return c.accessorFn(row, 0)
    if ("accessorKey" in c) return (row as Record<string, unknown>)[c.accessorKey as string]
    return ""
  }
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v)
    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
  }
  return [head, ...rows.map((r) => cols.map((c) => value(r, c)))].map((line) => line.map(esc).join(",")).join("\n")
}

export function DataTable<T>({ columns, data, isLoading, total, page = 1, pageSize = 25, onPageChange, onRowClick, toolbar, empty, exportName }: Props<T>) {
  const [visibility, setVisibility] = useState<VisibilityState>({})
  const table = useReactTable({
    data: data ?? [],
    columns,
    state: { columnVisibility: visibility },
    onColumnVisibilityChange: setVisibility,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
  })

  const download = () => {
    const blob = new Blob([toCsv(data ?? [], columns as ColumnDef<T, unknown>[])], { type: "text/csv;charset=utf-8" })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = `${exportName ?? "export"}-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const from = total ? (page - 1) * pageSize + 1 : 0
  const to = total ? Math.min(page * pageSize, total) : 0
  const hideable = table.getAllLeafColumns().filter((c) => c.getCanHide() && typeof c.columnDef.header === "string")

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-1 flex-wrap items-center gap-2">{toolbar}</div>
        <div className="flex items-center gap-2">
          {exportName && (
            <Button variant="outline" size="sm" onClick={download} disabled={!data?.length}>
              <DownloadIcon /> CSV
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
              <Settings2Icon /> <span className="hidden sm:inline">Columns</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Show columns</DropdownMenuLabel>
                {hideable.map((c) => (
                  <DropdownMenuCheckboxItem key={c.id} checked={c.getIsVisible()} onCheckedChange={(v) => c.toggleVisibility(!!v)}>
                    {c.columnDef.header as string}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader className="bg-muted/40">
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id} className="hover:bg-transparent">
                {hg.headers.map((h) => (
                  <TableHead key={h.id} className={h.column.columnDef.meta?.className}>
                    {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading && !data ? (
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  {table.getVisibleLeafColumns().map((c) => (
                    <TableCell key={c.id}>
                      <Skeleton className="h-4 w-full max-w-32" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                  className={onRowClick ? "cursor-pointer" : undefined}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className={cell.column.columnDef.meta?.className}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={table.getVisibleLeafColumns().length} className="h-28 text-center text-sm text-muted-foreground">
                  {empty ?? "Nothing here yet."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {onPageChange && total !== undefined && (
        <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          <span className="tabular">{total ? `${count(from)}–${count(to)} of ${count(total)}` : "0 results"}</span>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon-sm" aria-label="Previous page" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
              <ChevronLeftIcon />
            </Button>
            <Button variant="outline" size="icon-sm" aria-label="Next page" disabled={to >= total} onClick={() => onPageChange(page + 1)}>
              <ChevronRightIcon />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
