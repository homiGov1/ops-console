"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { ColumnDef } from "@tanstack/react-table"
import { MapPinIcon, PhoneIcon } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"

import { ActionDialog } from "@/components/shared/action-dialog"
import { DataTable } from "@/components/shared/data-table"
import { Field, SimpleSelect } from "@/components/shared/form"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { useUrlState } from "@/hooks/use-url-state"
import { api, call } from "@/lib/api/client"
import type { Res } from "@/lib/api/types"
import { ago, dateTime, label, phone } from "@/lib/format"

const OPEN_DISPUTES = "reported,reviewing,awaiting_response"

function useRefresh() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ["admin"] })
}

// ── Disputes ────────────────────────────────────────────────────────────────
type Dispute = Res<"/v1/admin/disputes", "get">["rows"][number]
type DStatus = Dispute["status"]
type Outcome = "free_revisit" | "refund" | "dismissed" | "worker_penalty"

function DisputeDialog({ d, onClose }: { d: Dispute | null; onClose: () => void }) {
  const refresh = useRefresh()
  const [status, setStatus] = useState<DStatus>("reviewing")
  const [outcome, setOutcome] = useState<string>("")
  const [note, setNote] = useState("")
  const save = useMutation({
    mutationFn: () => call(api.POST("/v1/admin/disputes/{id}", { params: { path: { id: d!.id } }, body: { status, outcome: (outcome || undefined) as Outcome | undefined, note: note.trim() || undefined } })),
    onSuccess: () => {
      toast.success("Dispute updated")
      refresh()
      onClose()
    },
    onError: (e) => toast.error(e.message),
  })
  const closing = status === "resolved" || status === "dismissed"
  return (
    <Dialog open={!!d} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">{d?.ref} {d && <StatusBadge status={d.status} />}</DialogTitle>
          <DialogDescription>
            {d && <>{label(d.category)} · raised by {d.raisedBy} ({label(d.raisedByRole)}) {ago(d.createdAt)} · <Link className="underline" href={`/bookings/${d.bookingId}`}>{d.bookingRef}</Link></>}
          </DialogDescription>
        </DialogHeader>
        {d && (
          <div className="flex flex-col gap-3 text-sm">
            <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">What they said</p><p>{d.description ?? "—"}</p></div>
            <div className="rounded-lg bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">Worker’s side</p>
              <p>{d.workerResponse ?? (d.workerResponseDueAt ? `Waiting, due ${dateTime(d.workerResponseDueAt)}` : "Not asked yet")}</p>
            </div>
            {d.resolutionNote && <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Resolution note</p><p>{d.resolutionNote}</p></div>}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Status">
                <SimpleSelect value={status} onChange={(v) => setStatus(v as DStatus)} options={[
                  { value: "reviewing", label: "Reviewing" },
                  { value: "awaiting_response", label: "Ask worker for their side" },
                  { value: "resolved", label: "Resolved" },
                  { value: "dismissed", label: "Dismissed" },
                  { value: "closed", label: "Closed" },
                ]} />
              </Field>
              <Field label="Outcome" error={closing && !outcome ? "Needed to resolve or dismiss" : undefined}>
                <SimpleSelect value={outcome} onChange={setOutcome} placeholder="Pick an outcome" options={[
                  { value: "free_revisit", label: "Free revisit" },
                  { value: "refund", label: "Refund" },
                  { value: "dismissed", label: "No action" },
                  { value: "worker_penalty", label: "Worker penalty" },
                ]} />
              </Field>
            </div>
            <Field label="Note to the resident"><Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={save.isPending || (closing && !outcome)} onClick={() => save.mutate()}>{save.isPending ? "Saving…" : "Save"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function DisputesView() {
  const url = useUrlState()
  const page = url.getNumber("page", 1)
  const status = url.get("status", OPEN_DISPUTES)
  const query = { page, pageSize: 50, status: status === "all" ? undefined : status }
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "disputes", query],
    queryFn: () => call(api.GET("/v1/admin/disputes", { params: { query } })),
    placeholderData: keepPreviousData,
  })
  const [open, setOpen] = useState<Dispute | null>(null)
  const q = url.get("q")
  const rows = q ? data?.rows.filter((r) => r.ref === q || r.bookingRef === q) : data?.rows
  const columns: ColumnDef<Dispute>[] = [
    { accessorKey: "ref", header: "Ref", enableHiding: false, cell: ({ row }) => <span className="font-medium">{row.original.ref}</span> },
    { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    { accessorKey: "category", header: "Problem", cell: ({ row }) => label(row.original.category) },
    { id: "booking", header: "Booking", accessorFn: (d) => d.bookingRef ?? "", cell: ({ row }) => <span className="flex flex-col"><span>{row.original.bookingRef}</span><span className="text-xs text-muted-foreground">{row.original.society}</span></span> },
    { accessorKey: "raisedBy", header: "Raised by", cell: ({ row }) => <span>{row.original.raisedBy} <span className="text-xs text-muted-foreground">({label(row.original.raisedByRole)})</span></span> },
    { accessorKey: "outcome", header: "Outcome", cell: ({ row }) => label(row.original.outcome) },
    { accessorKey: "createdAt", header: "Raised", cell: ({ row }) => <span className="text-xs text-muted-foreground">{ago(row.original.createdAt)}</span> },
  ]
  return (
    <>
      <PageHeader title="Disputes" description="Problems residents or workers reported after a job." />
      <DataTable
        columns={columns} data={rows} total={q ? rows?.length : data?.total} isLoading={isLoading} page={page} pageSize={50}
        onPageChange={(p) => url.set({ page: p }, { resetPage: false })} onRowClick={setOpen} exportName="disputes" empty="No disputes here."
        toolbar={
          <Tabs value={status} onValueChange={(v) => url.set({ status: v === OPEN_DISPUTES ? null : String(v), q: null })}>
            <TabsList>
              <TabsTrigger value={OPEN_DISPUTES}>Open</TabsTrigger>
              <TabsTrigger value="resolved,dismissed,closed">Closed</TabsTrigger>
              <TabsTrigger value="all">All</TabsTrigger>
            </TabsList>
          </Tabs>
        }
      />
      <DisputeDialog d={open} onClose={() => setOpen(null)} key={open?.id ?? "none"} />
    </>
  )
}

// ── SOS ─────────────────────────────────────────────────────────────────────
export function SosView() {
  const url = useUrlState()
  const open = url.get("view") !== "resolved"
  const refresh = useRefresh()
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "sos", open],
    queryFn: () => call(api.GET("/v1/admin/sos", { params: { query: { open: open ? "true" : "false" } } })),
    refetchInterval: open ? 15_000 : false,
  })
  const [resolving, setResolving] = useState<string | null>(null)
  return (
    <>
      <PageHeader
        title="SOS"
        description="A worker pressed SOS in the app. Call them first, then mark it resolved."
        actions={
          <Tabs value={open ? "open" : "resolved"} onValueChange={(v) => url.set({ view: v === "open" ? null : String(v) })}>
            <TabsList><TabsTrigger value="open">Open</TabsTrigger><TabsTrigger value="resolved">Resolved</TabsTrigger></TabsList>
          </Tabs>
        }
      />
      {isLoading && <Skeleton className="h-32 w-full" />}
      <div className="grid gap-3 md:grid-cols-2">
        {data?.map((s) => (
          <Card key={s.id} size="sm" className={!s.resolvedAt ? "ring-2 ring-destructive/40" : undefined}>
            <CardContent className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/workers/${s.workerId}`} className="font-medium hover:underline">{s.worker}</Link>
                <StatusBadge status={s.resolvedAt ? "resolved" : "open"} tone={s.resolvedAt ? "success" : "danger"}>{s.resolvedAt ? "Resolved" : "Needs help"}</StatusBadge>
                <span className="ml-auto text-xs text-muted-foreground">{ago(s.createdAt)}</span>
              </div>
              {s.note && <p className="text-sm">“{s.note}”</p>}
              <div className="flex flex-wrap gap-2 text-sm">
                {s.workerPhone && <Button size="sm" variant="outline" render={<a href={`tel:${s.workerPhone}`} />}><PhoneIcon /> {phone(s.workerPhone)}</Button>}
                {s.latitude != null && <Button size="sm" variant="outline" render={<a href={`https://maps.google.com/?q=${s.latitude},${s.longitude}`} target="_blank" rel="noreferrer" />}><MapPinIcon /> Map</Button>}
                {s.bookingId && <Button size="sm" variant="ghost" render={<Link href={`/bookings/${s.bookingId}`} />}>{s.bookingRef}</Button>}
                {!s.resolvedAt && <Button size="sm" className="ml-auto" onClick={() => setResolving(s.id)}>Mark resolved</Button>}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      {data && !data.length && <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">{open ? "No open SOS. Good." : "Nothing resolved yet."}</CardContent></Card>}
      <ActionDialog
        open={!!resolving}
        onOpenChange={(o) => !o && setResolving(null)}
        title="Mark SOS resolved?"
        confirmLabel="Resolve"
        reason={{ label: "What happened? (kept in the activity log)" }}
        onConfirm={async (note) => {
          await call(api.POST("/v1/admin/sos/{id}/resolve", { params: { path: { id: resolving! } }, body: { note: note || undefined } }))
          toast.success("SOS resolved")
          refresh()
        }}
      />
    </>
  )
}

// ── Problems (booking incidents) ─────────────────────────────────────────────
type Incident = Res<"/v1/admin/incidents", "get">[number]
const detailText = (d: unknown) => {
  if (!d || typeof d !== "object") return ""
  return Object.entries(d as Record<string, unknown>).map(([k, v]) => `${label(k)}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`).join(" · ")
}

export function ProblemsView() {
  const url = useUrlState()
  const open = url.get("view") !== "resolved"
  const refresh = useRefresh()
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "incidents", open],
    queryFn: () => call(api.GET("/v1/admin/incidents", { params: { query: { open: open ? "true" : "false" } } })),
  })
  const resolve = useMutation({
    mutationFn: (id: string) => call(api.POST("/v1/admin/incidents/{id}/resolve", { params: { path: { id } }, body: {} })),
    onSuccess: () => { toast.success("Marked resolved"); refresh() },
    onError: (e) => toast.error(e.message),
  })
  const columns: ColumnDef<Incident>[] = [
    { accessorKey: "kind", header: "Problem", cell: ({ row }) => <span className="font-medium">{label(row.original.kind)}</span> },
    { id: "booking", header: "Booking", accessorFn: (i) => i.bookingRef ?? "", cell: ({ row }) => <Link className="hover:underline" href={`/bookings/${row.original.bookingId}`}>{row.original.bookingRef}</Link> },
    { accessorKey: "reportedBy", header: "Reported by", cell: ({ row }) => row.original.reportedBy ?? "—" },
    { id: "details", header: "Details", accessorFn: (i) => detailText(i.details), cell: ({ row }) => <span className="line-clamp-2 max-w-md text-xs text-muted-foreground">{detailText(row.original.details) || "—"}</span> },
    { accessorKey: "createdAt", header: "When", cell: ({ row }) => <span className="text-xs text-muted-foreground">{ago(row.original.createdAt)}</span> },
    {
      id: "actions", header: "", enableHiding: false,
      cell: ({ row }) => (!row.original.resolvedAt ? <Button size="xs" variant="outline" disabled={resolve.isPending} onClick={() => resolve.mutate(row.original.id)}>Resolve</Button> : <StatusBadge status="resolved" />),
    },
  ]
  return (
    <>
      <PageHeader title="Problems" description="Reported during jobs: resident not home, door-code lockouts, safety, couldn’t finish." />
      <DataTable
        columns={columns} data={data} isLoading={isLoading} exportName="problems" empty="No problems here."
        toolbar={
          <Tabs value={open ? "open" : "resolved"} onValueChange={(v) => url.set({ view: v === "open" ? null : String(v) })}>
            <TabsList><TabsTrigger value="open">Open</TabsTrigger><TabsTrigger value="resolved">Resolved</TabsTrigger></TabsList>
          </Tabs>
        }
      />
    </>
  )
}

// ── Change requests ─────────────────────────────────────────────────────────
type Request = Res<"/v1/admin/change-requests", "get">[number]
type RStatus = Request["status"]

export function RequestsView() {
  const url = useUrlState()
  const status = url.get("status", "open,in_progress")
  const refresh = useRefresh()
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "change-requests", status],
    queryFn: () => call(api.GET("/v1/admin/change-requests", { params: { query: { status: status === "all" ? undefined : status } } })),
  })
  const [target, setTarget] = useState<{ r: Request; to: RStatus } | null>(null)
  const columns: ColumnDef<Request>[] = [
    { id: "society", header: "Society", accessorFn: (r) => r.society.name, cell: ({ row }) => <Link className="font-medium hover:underline" href={`/societies/${row.original.society.id}`}>{row.original.society.name}</Link> },
    { accessorKey: "kind", header: "Wants", cell: ({ row }) => label(row.original.kind) },
    { accessorKey: "details", header: "Details", cell: ({ row }) => <span className="line-clamp-2 max-w-md text-sm">{row.original.details ?? "—"}</span> },
    { accessorKey: "requestedBy", header: "From", cell: ({ row }) => row.original.requestedBy ?? "—" },
    { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    { accessorKey: "createdAt", header: "Asked", cell: ({ row }) => <span className="text-xs text-muted-foreground">{ago(row.original.createdAt)}</span> },
    {
      id: "actions", header: "", enableHiding: false,
      cell: ({ row }) => {
        const r = row.original
        if (r.status === "done" || r.status === "rejected") return null
        return (
          <div className="flex justify-end gap-1">
            {r.status === "open" && <Button size="xs" variant="outline" onClick={() => setTarget({ r, to: "in_progress" })}>Start</Button>}
            <Button size="xs" onClick={() => setTarget({ r, to: "done" })}>Done</Button>
            <Button size="xs" variant="ghost" onClick={() => setTarget({ r, to: "rejected" })}>Decline</Button>
          </div>
        )
      },
    },
  ]
  return (
    <>
      <PageHeader title="Change requests" description="Secretaries asking for service, flats, common-area or handover changes. Make the change on the society’s page, then mark it done." />
      <DataTable
        columns={columns} data={data} isLoading={isLoading} exportName="change-requests" empty="No requests here."
        toolbar={
          <Tabs value={status} onValueChange={(v) => url.set({ status: v === "open,in_progress" ? null : String(v) })}>
            <TabsList>
              <TabsTrigger value="open,in_progress">Open</TabsTrigger>
              <TabsTrigger value="done,rejected">Closed</TabsTrigger>
              <TabsTrigger value="all">All</TabsTrigger>
            </TabsList>
          </Tabs>
        }
      />
      <ActionDialog
        open={!!target}
        onOpenChange={(o) => !o && setTarget(null)}
        title={target?.to === "done" ? "Mark as done?" : target?.to === "rejected" ? "Decline this request?" : "Start working on it?"}
        description={target?.to === "in_progress" ? undefined : "The secretary is notified."}
        confirmLabel={target?.to === "done" ? "Mark done" : target?.to === "rejected" ? "Decline" : "Start"}
        destructive={target?.to === "rejected"}
        reason={target?.to === "in_progress" ? undefined : { label: "Note to the secretary (optional)" }}
        onConfirm={async (note) => {
          await call(api.POST("/v1/admin/change-requests/{id}", { params: { path: { id: target!.r.id } }, body: { status: target!.to, note: note || undefined } }))
          toast.success("Request updated")
          refresh()
        }}
      />
    </>
  )
}
