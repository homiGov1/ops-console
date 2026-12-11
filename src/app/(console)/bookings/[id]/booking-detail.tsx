"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { KeyRoundIcon, RefreshCwIcon, StarIcon, UserPlusIcon, XCircleIcon } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"

import { AssignDialog } from "@/components/bookings/assign-dialog"
import { ActionDialog } from "@/components/shared/action-dialog"
import { Facts, PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { api, call } from "@/lib/api/client"
import { date, dateTime, label, money, phone, slot, time } from "@/lib/format"

const ASSIGNABLE = ["searching", "pool_widened", "escalated", "worker_no_show"]
// Ops can also cancel once the worker is at the door, or after a no-show.
const CANCELLABLE = ["pending_payment", "searching", "pool_widened", "escalated", "assigned", "en_route", "arrived", "worker_no_show"]
// The door code can be unlocked or replaced until the worker has entered it.
const CODE_RESETTABLE = ["assigned", "en_route", "arrived"]

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">{children}</p>
}

const EXTENSION_STATUS = {
  applied: "Added",
  pending_payment: "Waiting for payment",
  awaiting_secretary: "Asked the secretary",
  declined: "Secretary declined",
  cancelled: "Cancelled",
} as const

export function BookingDetailView({ id }: { id: string }) {
  const qc = useQueryClient()
  const [assignOpen, setAssignOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [codeAction, setCodeAction] = useState<"unlock" | "reissue" | null>(null)
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "booking", id],
    queryFn: () => call(api.GET("/v1/admin/bookings/{id}", { params: { path: { id } } })),
  })
  const cancel = useMutation({
    mutationFn: (reason: string) => call(api.POST("/v1/admin/bookings/{id}/cancel", { params: { path: { id } }, body: { reason } })),
    onSuccess: () => {
      toast.success("Booking cancelled; the resident and worker were told")
      qc.invalidateQueries({ queryKey: ["admin"] })
    },
  })

  const resetCode = useMutation({
    mutationFn: ({ action, note }: { action: "unlock" | "reissue"; note: string }) =>
      call(api.POST("/v1/admin/bookings/{id}/door-code", { params: { path: { id } }, body: { action, note: note || undefined } })),
    onSuccess: (_d, { action }) => {
      toast.success(action === "reissue" ? "New code sent; the resident and worker were told" : "Code unlocked; the worker can try again")
      qc.invalidateQueries({ queryKey: ["admin"] })
    },
  })

  if (error) return <p className="text-sm text-destructive">{error.message}</p>
  if (isLoading || !data) return <Skeleton className="h-96 w-full" />
  const b = data.booking

  return (
    <>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            {b.ref} <StatusBadge status={b.status} />
            {b.kind === "emergency" && <StatusBadge tone="danger">Emergency</StatusBadge>}
          </span>
        }
        description={`${b.issue} · ${b.place.label} · ${b.society.name}`}
        actions={
          <>
            {ASSIGNABLE.includes(b.status) && (
              <Button onClick={() => setAssignOpen(true)}>
                <UserPlusIcon /> Assign worker
              </Button>
            )}
            {CODE_RESETTABLE.includes(b.status) && !b.codeVerifiedAt && (
              <>
                <Button variant={data.codeLocked ? "default" : "outline"} onClick={() => setCodeAction("unlock")}>
                  <KeyRoundIcon /> Unlock code
                </Button>
                <Button variant="outline" onClick={() => setCodeAction("reissue")}>
                  <RefreshCwIcon /> Send a new code
                </Button>
              </>
            )}
            {CANCELLABLE.includes(b.status) && (
              <Button variant="outline" onClick={() => setCancelOpen(true)}>
                <XCircleIcon /> Cancel booking
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          <Tabs defaultValue="timeline">
            <TabsList className="max-w-full overflow-x-auto">
              <TabsTrigger value="timeline">Timeline</TabsTrigger>
              <TabsTrigger value="matching">Matching ({data.offers.length})</TabsTrigger>
              <TabsTrigger value="photos">Photos ({data.photos.length})</TabsTrigger>
              <TabsTrigger value="parts">Parts ({data.parts.length})</TabsTrigger>
              <TabsTrigger value="money">Payments ({data.payments.length})</TabsTrigger>
              <TabsTrigger value="issues">Problems ({data.incidents.length + data.disputes.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="timeline" className="pt-2">
              <ol className="relative ml-2 border-l pl-5">
                {data.timeline.map((e, i) => (
                  <li key={i} className="mb-4 last:mb-0">
                    <span className="absolute -left-[5px] mt-1.5 size-2.5 rounded-full border-2 border-background bg-primary" />
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <StatusBadge status={e.to} />
                      <span className="text-muted-foreground">{e.actorRole ? `by ${label(e.actorRole)}` : ""}</span>
                      <span className="ml-auto text-xs text-muted-foreground tabular">{dateTime(e.at)}</span>
                    </div>
                    {e.note && <p className="mt-1 text-sm text-muted-foreground">{e.note}</p>}
                  </li>
                ))}
              </ol>
              {!data.timeline.length && <Empty>No status changes recorded.</Empty>}
            </TabsContent>

            <TabsContent value="matching" className="flex flex-col gap-4 pt-2">
              {data.offers.length ? (
                <div className="overflow-hidden rounded-lg border">
                  <Table>
                    <TableHeader className="bg-muted/40">
                      <TableRow><TableHead>Worker</TableHead><TableHead>Wave</TableHead><TableHead>Answer</TableHead><TableHead>Sent</TableHead><TableHead>Answered</TableHead></TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.offers.map((o) => (
                        <TableRow key={o.id}>
                          <TableCell><Link className="hover:underline" href={`/workers/${o.workerId}`}>{o.workerName}</Link></TableCell>
                          <TableCell>{label(o.wave)}</TableCell>
                          <TableCell><StatusBadge status={o.response} />{o.declineReason && <span className="ml-2 text-xs text-muted-foreground">{o.declineReason}</span>}</TableCell>
                          <TableCell className="text-xs tabular">{time(o.sentAt)}</TableCell>
                          <TableCell className="text-xs tabular">{o.respondedAt ? time(o.respondedAt) : "—"}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <Empty>No workers were offered this job.</Empty>
              )}
              {data.assignments.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h3 className="text-sm font-semibold">Assignments</h3>
                  {data.assignments.map((a) => (
                    <div key={a.id} className="flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm">
                      <Link className="font-medium hover:underline" href={`/workers/${a.workerId}`}>{a.workerName}</Link>
                      <span className="text-muted-foreground">{dateTime(a.assignedAt)}{a.endedAt ? ` → ${dateTime(a.endedAt)}` : " → now"}</span>
                      {a.endReason && <StatusBadge status={a.endReason} tone="neutral" />}
                      {a.cancelReason && <span className="text-xs text-muted-foreground">({label(a.cancelReason)})</span>}
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="photos" className="pt-2">
              {data.photos.length ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {data.photos.map((p) => (
                    <figure key={p.id} className="overflow-hidden rounded-lg border">
                      {p.url ? (
                        <a href={p.url} target="_blank" rel="noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URLs */}
                          <img src={p.url} alt={p.caption ?? p.kind} className="aspect-square w-full object-cover" />
                        </a>
                      ) : (
                        <div className="flex aspect-square items-center justify-center bg-muted text-xs text-muted-foreground">File missing</div>
                      )}
                      <figcaption className="flex items-center justify-between gap-2 p-2 text-xs">
                        <StatusBadge tone="neutral">{label(p.kind)}</StatusBadge>
                        <span className="text-muted-foreground">{time(p.createdAt)}</span>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              ) : (
                <Empty>No photos uploaded.</Empty>
              )}
            </TabsContent>

            <TabsContent value="parts" className="flex flex-col gap-3 pt-2">
              {data.parts.map((p) => (
                <Card key={p.id} size="sm">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-sm">
                      Parts request <StatusBadge status={p.status} />
                      <span className="ml-auto tabular">{money(p.total, true)}</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-1 text-sm">
                    {p.items.map((i, k) => (
                      <div key={k} className="flex justify-between gap-2">
                        <span>{i.quantity} × {i.name}{i.brand ? ` (${i.brand})` : ""}</span>
                        <span className="tabular">{money(i.lineTotal, true)}</span>
                      </div>
                    ))}
                    {p.note && <p className="text-xs text-muted-foreground">{p.note}</p>}
                  </CardContent>
                </Card>
              ))}
              {!data.parts.length && <Empty>No parts were requested.</Empty>}
            </TabsContent>

            <TabsContent value="money" className="pt-2">
              {data.payments.length ? (
                <div className="overflow-hidden rounded-lg border">
                  <Table>
                    <TableHeader className="bg-muted/40">
                      <TableRow><TableHead>For</TableHead><TableHead>Method</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Amount</TableHead><TableHead>When</TableHead></TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.payments.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell>{label(p.purpose)}</TableCell>
                          <TableCell>{label(p.method)}{p.provider ? ` · ${p.provider}` : ""}</TableCell>
                          <TableCell><StatusBadge status={p.status} />{p.failureReason && <p className="text-xs text-muted-foreground">{p.failureReason}</p>}</TableCell>
                          <TableCell className="text-right tabular">{money(p.amount, true)}</TableCell>
                          <TableCell className="text-xs">{dateTime(p.paidAt ?? p.createdAt)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <Empty>No payments on this booking.</Empty>
              )}
            </TabsContent>

            <TabsContent value="issues" className="flex flex-col gap-3 pt-2">
              {data.disputes.map((d) => (
                <div key={d.id} className="flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm">
                  <span className="font-medium">{d.ref}</span> {label(d.category)} <StatusBadge status={d.status} />
                  {d.outcome && <span className="text-xs text-muted-foreground">Outcome: {label(d.outcome)}</span>}
                  <Button variant="link" size="sm" className="ml-auto" render={<Link href={`/support/disputes?q=${d.ref}`} />}>Open</Button>
                </div>
              ))}
              {data.incidents.map((i) => (
                <div key={i.id} className="flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm">
                  <span className="font-medium">{label(i.kind)}</span>
                  <StatusBadge status={i.resolvedAt ? "resolved" : "open"} />
                  <span className="ml-auto text-xs text-muted-foreground">{dateTime(i.createdAt)}</span>
                </div>
              ))}
              {!data.disputes.length && !data.incidents.length && <Empty>No problems reported.</Empty>}
            </TabsContent>
          </Tabs>
        </div>

        <div className="flex flex-col gap-4">
          <Card size="sm">
            <CardHeader><CardTitle>Job</CardTitle></CardHeader>
            <CardContent>
              <Facts
                items={[
                  ["Service", `${b.category.name}${b.item ? ` · ${b.item.name}` : ""}`],
                  ["Slot", slot(b.windowStart, b.windowEnd)],
                  ...(b.days.total > 1 || data.extensions.length
                    ? ([[
                        "Days",
                        `Day ${b.days.index} of ${b.days.total} · same slot until ${date(b.days.endsOn)}${b.days.doneToday ? " · today marked done" : ""}`,
                      ]] as [string, string][])
                    : []),
                  ["Paid by", label(b.funding)],
                  ["Price", `${money(b.price)} (covered ${money(b.coveredAmount)}, payable ${money(b.payableAmount)})`],
                  ["Booked by", label(b.bookedByRole)],
                  ["Created", dateTime(b.createdAt)],
                  ...(b.note ? ([["Resident note", b.note]] as [string, string][]) : []),
                  ...(b.cancelReason ? ([["Cancel reason", `${b.cancelReason}${b.cancelledByRole ? ` (${label(b.cancelledByRole)})` : ""}`]] as [string, string][]) : []),
                  ...(b.completionNote ? ([["Worker’s note", b.completionNote]] as [string, string][]) : []),
                  ...(b.incompleteReason ? ([["Not finished", `${label(b.incompleteReason)}${b.incompleteNote ? ` — ${b.incompleteNote}` : ""}`]] as [string, string][]) : []),
                  ["Door code attempts", `${data.codeAttempts}${data.codeLocked ? " · locked" : ""}`],
                ]}
              />
            </CardContent>
          </Card>
          {data.extensions.length > 0 && (
            <Card size="sm">
              <CardHeader><CardTitle>Extra days</CardTitle></CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm">
                {data.extensions.map((x) => (
                  <div key={x.id} className="flex flex-col gap-0.5">
                    <div className="flex flex-wrap items-center gap-2 font-medium">
                      +{x.extraDays} {x.extraDays === 1 ? "day" : "days"}, until {date(x.newEndDate)}
                      <StatusBadge tone={x.status === "applied" ? "success" : x.status === "pending_payment" || x.status === "awaiting_secretary" ? "warning" : "neutral"}>
                        {EXTENSION_STATUS[x.status]}
                      </StatusBadge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {[
                        x.freeDays - x.coverDays ? `${x.freeDays - x.coverDays} from free uses` : null,
                        x.coverDays ? `${x.coverDays} covered by the secretary${x.coverPool ? ` from ${x.coverPool}` : ""}` : null,
                        x.status === "declined" ? `declined by the secretary${x.declineNote ? `: “${x.declineNote}”` : ""}` : null,
                        x.paidDays ? `${x.paidDays} paid · ${money(x.amount)}` : null,
                        x.requestedBy ? `asked by ${x.requestedBy}` : null,
                        dateTime(x.appliedAt ?? x.createdAt),
                      ].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
          <Card size="sm">
            <CardHeader><CardTitle>People</CardTitle></CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              {[
                ["Resident", data.resident],
                ["Booked by", data.bookedBy],
              ].map(([k, p]) =>
                p && typeof p === "object" ? (
                  <div key={k as string} className="flex flex-col">
                    <span className="text-xs text-muted-foreground">{k as string}</span>
                    <Link href={`/people/${p.profileId}`} className="font-medium hover:underline">{p.name ?? "Unnamed"}</Link>
                    <span className="text-xs text-muted-foreground">{phone(p.phone)}</span>
                  </div>
                ) : null,
              )}
              <div className="flex flex-col">
                <span className="text-xs text-muted-foreground">Worker</span>
                {b.worker ? (
                  <>
                    <Link href={`/workers/${b.worker.id}`} className="font-medium hover:underline">{b.worker.name}</Link>
                    <span className="text-xs text-muted-foreground">{phone(b.worker.phone)} · {b.worker.rating?.toFixed(1) ?? "New"}★</span>
                  </>
                ) : (
                  <span className="text-muted-foreground">Not assigned</span>
                )}
              </div>
              <div className="flex flex-col">
                <span className="text-xs text-muted-foreground">Society</span>
                <Link href={`/societies/${b.society.id}`} className="font-medium hover:underline">{b.society.name}</Link>
              </div>
            </CardContent>
          </Card>
          {data.ratings.map((r, i) => (
            <Card key={i} size="sm">
              <CardHeader><CardTitle className="flex items-center gap-1">{Array.from({ length: r.stars }).map((_, k) => <StarIcon key={k} className="size-4 fill-amber-400 text-amber-400" />)}</CardTitle></CardHeader>
              <CardContent className="text-sm">
                <p>{r.comment ?? <span className="text-muted-foreground">No comment</span>}</p>
                <p className="mt-1 text-xs text-muted-foreground">{r.byName} · {dateTime(r.createdAt)}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <AssignDialog booking={{ id: b.id, ref: b.ref, issue: b.issue, category: b.category }} open={assignOpen} onOpenChange={setAssignOpen} />
      <ActionDialog
        open={!!codeAction}
        onOpenChange={(o) => !o && setCodeAction(null)}
        title={codeAction === "reissue" ? `Send a new door code for ${b.ref}?` : `Unlock the door code for ${b.ref}?`}
        description={
          codeAction === "reissue"
            ? "The old code stops working. The code holder sees the new code in their app and the worker gets fresh tries."
            : "The same code keeps working and the worker gets fresh tries. Earlier wrong tries stay on record."
        }
        confirmLabel={codeAction === "reissue" ? "Send new code" : "Unlock code"}
        reason={{ label: "Note (for the audit log)", placeholder: "e.g. Resident read the code out wrong" }}
        onConfirm={(note) => resetCode.mutateAsync({ action: codeAction ?? "unlock", note })}
      />
      <ActionDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title={`Cancel ${b.ref}?`}
        description="The resident and any assigned worker are notified. A free use taken by this booking is given back."
        confirmLabel="Cancel booking"
        destructive
        reason={{ label: "Reason (shown to the resident)", required: true, placeholder: "e.g. Resident asked Homigo support to cancel" }}
        onConfirm={(r) => cancel.mutateAsync(r)}
      />
    </>
  )
}
