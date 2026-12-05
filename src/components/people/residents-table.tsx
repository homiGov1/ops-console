"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import { MoreHorizontalIcon } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"

import { AllowancesDialog } from "@/components/people/allowances-dialog"
import { ActionDialog } from "@/components/shared/action-dialog"
import { DataTable } from "@/components/shared/data-table"
import { SearchInput, SimpleSelect } from "@/components/shared/form"
import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { api, call } from "@/lib/api/client"
import { useLookups } from "@/lib/api/queries"
import type { ResidentRow } from "@/lib/api/types"
import { ago, label, phone } from "@/lib/format"

type Reason = "wrong_flat" | "not_resident" | "duplicate" | "other"

/** Residents across societies (or one society), with approve / reject / remove. */
export function ResidentsTable({
  societyId,
  url,
}: {
  societyId?: string
  /** URL-synced filters on the People page; local state inside a society page. */
  url?: { get: (k: string) => string; getNumber: (k: string, d: number) => number; set: (p: Record<string, string | number | null>, o?: { resetPage?: boolean }) => void }
}) {
  const qc = useQueryClient()
  const { data: lk } = useLookups()
  const [local, setLocal] = useState<Record<string, string>>({})
  const st = url ?? {
    get: (k: string) => local[k] ?? "",
    getNumber: (k: string, d: number) => Number(local[k] ?? d) || d,
    set: (p: Record<string, string | number | null>) => setLocal((s) => ({ ...s, page: "", ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v == null ? "" : String(v)])) })),
  }
  const page = st.getNumber("page", 1)
  const query = {
    page,
    pageSize: 25,
    societyId: societyId ?? (st.get("society") || undefined),
    status: (st.get("status") || undefined) as "pending" | undefined,
    q: st.get("q") || undefined,
  }
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "residents", query],
    queryFn: () => call(api.GET("/v1/admin/residents", { params: { query } })),
    placeholderData: keepPreviousData,
  })
  const [rejecting, setRejecting] = useState<ResidentRow | null>(null)
  const [reason, setReason] = useState<Reason>("wrong_flat")
  const [removing, setRemoving] = useState<ResidentRow | null>(null)
  const [allowances, setAllowances] = useState<ResidentRow | null>(null)
  const done = (msg: string) => {
    toast.success(msg)
    qc.invalidateQueries({ queryKey: ["admin"] })
  }
  const approve = useMutation({
    mutationFn: (r: ResidentRow) => call(api.POST("/v1/admin/residents/{id}/approve", { params: { path: { id: r.id } }, body: {} })),
    onSuccess: (_, r) => done(`${r.name ?? "Resident"} approved`),
    onError: (e) => toast.error(e.message),
  })

  const columns: ColumnDef<ResidentRow>[] = [
    {
      accessorKey: "name",
      header: "Resident",
      enableHiding: false,
      cell: ({ row }) => (
        <div className="flex flex-col">
          <Link href={`/people/${row.original.profileId}`} onClick={(e) => e.stopPropagation()} className="font-medium hover:underline">{row.original.name ?? "Unnamed"}</Link>
          <span className="text-xs text-muted-foreground">{phone(row.original.phone)}</span>
        </div>
      ),
      meta: { csv: (r) => r.name },
    },
    ...(!societyId ? ([{ id: "society", header: "Society", accessorFn: (r: ResidentRow) => r.society.name }] as ColumnDef<ResidentRow>[]) : []),
    { id: "flat", header: "Flat", accessorFn: (r) => [r.flat, r.tower].filter(Boolean).join(", "), cell: ({ row }) => <span>{[row.original.flat, row.original.tower].filter(Boolean).join(", ")}{!row.original.unitId && row.original.status === "pending" && <span className="block text-xs text-amber-700 dark:text-amber-400">Not matched to a flat</span>}</span> },
    { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    { accessorKey: "joinedVia", header: "Joined via", cell: ({ row }) => <span className="text-sm">{label(row.original.joinedVia)}</span> },
    { accessorKey: "requestedAt", header: "Requested", cell: ({ row }) => <span className="text-xs text-muted-foreground">{ago(row.original.requestedAt)}</span> },
    {
      id: "actions",
      header: "",
      enableHiding: false,
      cell: ({ row }) => {
        const r = row.original
        if (r.status === "pending")
          return (
            <div className="flex justify-end gap-1">
              <Button size="xs" onClick={() => approve.mutate(r)} disabled={approve.isPending}>Approve</Button>
              <Button size="xs" variant="outline" onClick={() => setRejecting(r)}>Reject</Button>
            </div>
          )
        if (r.status === "approved")
          return (
            <div className="flex justify-end">
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="ghost" size="icon-xs" aria-label="More" />}>
                  <MoreHorizontalIcon />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => setAllowances(r)}>Free uses…</DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" onClick={() => setRemoving(r)}>Remove from society</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )
        return null
      },
    },
  ]

  return (
    <>
      <DataTable
        columns={columns}
        data={data?.rows}
        total={data?.total}
        isLoading={isLoading}
        page={page}
        onPageChange={(p) => st.set({ page: p }, { resetPage: false })}
        exportName="residents"
        empty="No residents match."
        toolbar={
          <>
            <SearchInput value={st.get("q")} onChange={(v) => st.set({ q: v })} placeholder="Name or phone" />
            <SimpleSelect
              value={st.get("status")}
              onChange={(v) => st.set({ status: v })}
              allowClear="All statuses"
              size="sm"
              className="w-36"
              options={["pending", "approved", "rejected", "removed"].map((s) => ({ value: s, label: label(s) }))}
            />
            {!societyId && (
              <SimpleSelect
                value={st.get("society")}
                onChange={(v) => st.set({ society: v })}
                allowClear="All societies"
                size="sm"
                className="w-44"
                options={(lk?.societies ?? []).map((s) => ({ value: s.id, label: s.name }))}
              />
            )}
          </>
        }
      />
      <ActionDialog
        open={!!rejecting}
        onOpenChange={(o) => !o && setRejecting(null)}
        title={`Reject ${rejecting?.name ?? "this request"}?`}
        description="They’re told the request was declined and can ask again."
        confirmLabel="Reject"
        destructive
        reason={{ label: "Note (optional)" }}
        onConfirm={async (note) => {
          await call(api.POST("/v1/admin/residents/{id}/reject", { params: { path: { id: rejecting!.id } }, body: { reason, note: note || undefined } }))
          done("Request rejected")
        }}
      >
        <SimpleSelect
          value={reason}
          onChange={(v) => setReason(v as Reason)}
          options={[
            { value: "wrong_flat", label: "Wrong flat" },
            { value: "not_resident", label: "Doesn’t live here" },
            { value: "duplicate", label: "Duplicate request" },
            { value: "other", label: "Other" },
          ]}
        />
      </ActionDialog>
      <ActionDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Remove ${removing?.name ?? "resident"}?`}
        description="They lose their free uses and can’t book for the flat any more. Their past bookings stay."
        confirmLabel="Remove"
        destructive
        onConfirm={async () => {
          await call(api.POST("/v1/admin/residents/{id}/remove", { params: { path: { id: removing!.id } } }))
          done("Resident removed")
        }}
      />
      <AllowancesDialog resident={allowances} onClose={() => setAllowances(null)} />
    </>
  )
}
