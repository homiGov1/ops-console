"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { BanIcon, CheckCircle2Icon, StarIcon, UserXIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

import { bookingColumns } from "@/components/bookings/columns"
import { ActionDialog } from "@/components/shared/action-dialog"
import { ActivityLog } from "@/components/shared/activity-log"
import { DataTable } from "@/components/shared/data-table"
import { Field } from "@/components/shared/form"
import { Facts, PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { DocumentsReview } from "@/components/workers/documents-review"
import { isPending, VerificationCard } from "@/components/workers/verification-card"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { api, call } from "@/lib/api/client"
import type { WorkerDetail } from "@/lib/api/types"
import { ago, date, label, money, month, phone } from "@/lib/format"

function PayForm({ w }: { w: WorkerDetail["worker"] }) {
  const qc = useQueryClient()
  const [f, setF] = useState({ salary: w.monthlySalary?.toString() ?? "", target: String(w.monthlyJobTarget), bonus: w.bonusPerExtraJob?.toString() ?? "" })
  const save = useMutation({
    mutationFn: () =>
      call(api.POST("/v1/admin/workers/{id}/pay", {
        params: { path: { id: w.id } },
        body: { salary: f.salary ? Number(f.salary) : null, target: Math.max(1, Number(f.target) || 1), bonus: f.bonus ? Number(f.bonus) : null },
      })),
    onSuccess: () => {
      toast.success("Pay updated")
      qc.invalidateQueries({ queryKey: ["admin"] })
    },
    onError: (e) => toast.error(e.message),
  })
  return (
    <Card size="sm">
      <CardHeader><CardTitle>Pay</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Monthly salary (₹)"><Input inputMode="numeric" value={f.salary} onChange={(e) => setF({ ...f, salary: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
          <Field label="Jobs target / month"><Input inputMode="numeric" value={f.target} onChange={(e) => setF({ ...f, target: e.target.value.replace(/\D/g, "") })} /></Field>
          <Field label="Bonus per extra job (₹)"><Input inputMode="numeric" value={f.bonus} onChange={(e) => setF({ ...f, bonus: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
        </div>
        <Button size="sm" className="self-start" onClick={() => save.mutate()} disabled={save.isPending}>{save.isPending ? "Saving…" : "Save pay"}</Button>
      </CardContent>
    </Card>
  )
}

export function WorkerView({ id }: { id: string }) {
  const router = useRouter()
  const qc = useQueryClient()
  const [statusDialog, setStatusDialog] = useState<"suspended" | "active" | null>(null)
  const [removing, setRemoving] = useState(false)
  const [typed, setTyped] = useState("")
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "worker", id],
    queryFn: () => call(api.GET("/v1/admin/workers/{id}", { params: { path: { id } } })),
  })
  if (error) return <p className="text-sm text-destructive">{error.message}</p>
  if (isLoading || !data) return <Skeleton className="h-96 w-full" />
  const w = data.worker
  const inReview = data.documents.filter((d) => d.status === "in_review").length

  return (
    <>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            {w.name ?? "Unnamed"} <StatusBadge status={w.status}>{w.status === "deactivated" ? "Removed" : undefined}</StatusBadge>
            {w.isOnline && <StatusBadge tone="success">Online</StatusBadge>}
          </span>
        }
        description={`${phone(w.phone)} · ${w.trades.join(", ") || "No trade"} · ${w.areas.join(", ") || "No area"}`}
        actions={
          w.status === "deactivated" ? null : (
            <>
              {w.status === "active" && <Button variant="outline" onClick={() => setStatusDialog("suspended")}><BanIcon /> Suspend</Button>}
              {w.status === "suspended" && <Button onClick={() => setStatusDialog("active")}><CheckCircle2Icon /> Reactivate</Button>}
              <Button variant="ghost" className="text-destructive" onClick={() => setRemoving(true)}><UserXIcon /> Remove from homiGo</Button>
            </>
          )
        }
      />
      {isPending(w.status) && <VerificationCard worker={data} />}
      {w.suspendedReason && <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">Reason: {w.suspendedReason}</p>}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["Rating", w.rating ? `${w.rating.toFixed(1)} ★ (${w.ratingCount})` : "New"],
          ["Jobs completed", String(w.jobsCompleted)],
          ["Offers accepted", `${w.offersAccepted} / ${w.offersReceived}`],
          ["Cancellations", String(w.cancellations)],
        ].map(([k, v]) => (
          <Card key={k} size="sm"><CardContent><p className="text-xs text-muted-foreground">{k}</p><p className="text-lg font-semibold tabular">{v}</p></CardContent></Card>
        ))}
      </div>

      <Tabs defaultValue={inReview ? "kyc" : "profile"}>
        <TabsList className="max-w-full overflow-x-auto">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="kyc">KYC {inReview ? `(${inReview} to review)` : ""}</TabsTrigger>
          <TabsTrigger value="jobs">Jobs</TabsTrigger>
          <TabsTrigger value="pay">Pay & payouts</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>
        <TabsContent value="profile" className="grid gap-4 pt-3 lg:grid-cols-2">
          <Card size="sm">
            <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
            <CardContent>
              <Facts
                items={[
                  ["Phone", phone(w.phone)],
                  ["Email", w.email ?? "—"],
                  ["Experience", w.yearsExperience != null ? `${w.yearsExperience} years` : "—"],
                  ["KYC", label(w.kycStatus)],
                  ["Approved", date(w.approvedAt)],
                  ["Last online", ago(w.lastOnlineAt)],
                  ["Joined", date(w.createdAt)],
                  ["Bio", w.bio ?? "—"],
                ]}
              />
            </CardContent>
          </Card>
          <Card size="sm">
            <CardHeader><CardTitle>Recent ratings</CardTitle></CardHeader>
            <CardContent className="flex flex-col divide-y text-sm">
              {data.ratings.map((r, i) => (
                <div key={i} className="py-2 first:pt-0">
                  <div className="flex items-center gap-1">
                    {Array.from({ length: r.stars }).map((_, k) => <StarIcon key={k} className="size-3.5 fill-amber-400 text-amber-400" />)}
                    <span className="ml-auto text-xs text-muted-foreground">{date(r.createdAt)}</span>
                  </div>
                  {r.comment && <p className="mt-1 text-muted-foreground">{r.comment}</p>}
                </div>
              ))}
              {!data.ratings.length && <p className="text-muted-foreground">No ratings yet.</p>}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="kyc" className="pt-3"><DocumentsReview worker={data} /></TabsContent>
        <TabsContent value="jobs" className="flex flex-col gap-4 pt-3">
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader className="bg-muted/40"><TableRow><TableHead>Month</TableHead><TableHead className="text-right">Jobs</TableHead><TableHead className="text-right">Target</TableHead><TableHead className="text-right">Bonus jobs</TableHead><TableHead className="text-right">Bonus</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.months.map((m) => (
                  <TableRow key={m.month}><TableCell>{month(m.month)}</TableCell><TableCell className="text-right tabular">{m.jobsCompleted}</TableCell><TableCell className="text-right tabular">{m.target}</TableCell><TableCell className="text-right tabular">{m.bonusJobs}</TableCell><TableCell className="text-right tabular">{money(m.bonusAmount)}</TableCell></TableRow>
                ))}
                {!data.months.length && <TableRow><TableCell colSpan={5} className="h-16 text-center text-sm text-muted-foreground">No completed months yet.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
          <DataTable columns={bookingColumns} data={data.recentJobs} onRowClick={(b) => router.push(`/bookings/${b.id}`)} empty="No jobs yet." />
        </TabsContent>
        <TabsContent value="pay" className="flex flex-col gap-4 pt-3">
          <PayForm w={w} key={`${w.monthlySalary}-${w.monthlyJobTarget}-${w.bonusPerExtraJob}`} />
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader className="bg-muted/40"><TableRow><TableHead>Month</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Total</TableHead><TableHead>Paid</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.payouts.map((p) => (
                  <TableRow key={p.id}><TableCell>{month(p.month)}</TableCell><TableCell><StatusBadge status={p.status} /></TableCell><TableCell className="text-right tabular">{money(p.total)}</TableCell><TableCell>{date(p.paidAt)}</TableCell></TableRow>
                ))}
                {!data.payouts.length && <TableRow><TableCell colSpan={4} className="h-16 text-center text-sm text-muted-foreground">No payouts yet.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
        <TabsContent value="activity" className="pt-3"><ActivityLog entityType="worker" entityId={id} /></TabsContent>
      </Tabs>

      <ActionDialog
        open={!!statusDialog}
        onOpenChange={(o) => !o && setStatusDialog(null)}
        title={statusDialog === "active" ? "Reactivate worker?" : "Suspend worker?"}
        description={statusDialog === "active" ? "They can go online and get jobs again." : "They go offline straight away and stop getting jobs. The worker sees the reason."}
        confirmLabel={statusDialog === "active" ? "Reactivate" : "Suspend"}
        destructive={statusDialog !== "active"}
        reason={statusDialog === "active" ? undefined : { label: "Reason", required: true }}
        onConfirm={async (reason) => {
          await call(api.POST("/v1/admin/workers/{id}/status", { params: { path: { id } }, body: { status: statusDialog!, reason: reason || undefined } }))
          toast.success("Worker updated")
          await qc.invalidateQueries({ queryKey: ["admin"] })
        }}
      />

      <ActionDialog
        open={removing}
        onOpenChange={(o) => {
          setRemoving(o)
          if (!o) setTyped("")
        }}
        title={`Remove ${w.name ?? "this worker"} from homiGo?`}
        description="They're signed out of work for good: offline now, no new offers, and their upcoming jobs go to the Escalations queue for you to assign. Their job and pay history stays. This can't be undone."
        confirmLabel="Remove worker"
        destructive
        reason={{ label: "Reason (the worker sees this)", required: true }}
        onConfirm={async (reason) => {
          if (typed.trim().toUpperCase() !== "REMOVE") throw new Error("Type REMOVE to confirm.")
          await call(api.POST("/v1/admin/workers/{id}/remove", { params: { path: { id } }, body: { reason } }))
          toast.success("Worker removed")
          setTyped("")
          await qc.invalidateQueries({ queryKey: ["admin"] })
        }}
      >
        <Field label="Type REMOVE to confirm" htmlFor="remove-confirm">
          <Input id="remove-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        </Field>
      </ActionDialog>
    </>
  )
}
