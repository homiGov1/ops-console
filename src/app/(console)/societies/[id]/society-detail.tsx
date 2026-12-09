"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { CopyIcon, PencilIcon, PlusIcon, UserMinusIcon, UserPlusIcon } from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useState } from "react"
import { toast } from "sonner"

import { bookingColumns } from "@/components/bookings/columns"
import { ResidentsTable } from "@/components/people/residents-table"
import { ActionDialog } from "@/components/shared/action-dialog"
import { ActivityLog } from "@/components/shared/activity-log"
import { DataTable } from "@/components/shared/data-table"
import { Field, SimpleSelect } from "@/components/shared/form"
import { Facts, PageHeader, Section } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { EntryNoteField, LocationField } from "@/components/societies/location-field"
import { MaintenanceTab } from "@/components/societies/maintenance-tab"
import { SetupTab } from "@/components/societies/setup-tab"
import { toE164 } from "@/components/societies/phone"
import { TowerBuilder } from "@/components/societies/tower-builder"
import type { TowerInput } from "@/components/societies/units"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { api, call } from "@/lib/api/client"
import { useLookups } from "@/lib/api/queries"
import type { SocietyDetail } from "@/lib/api/types"
import { date, label, money, phone } from "@/lib/format"
import { mapsViewUrl, pinLabel, type Pin } from "@/lib/geo"

const STATUSES = ["onboarding", "active", "grace", "suspended", "churned"] as const
const KINDS = ["lobby", "lift", "terrace", "parking", "garden", "office", "clubhouse", "pool", "gym", "corridor", "water_tank", "other"] as const
type Kind = (typeof KINDS)[number]

function useAction<T>(fn: (v: T) => Promise<unknown>, success: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      toast.success(success)
      qc.invalidateQueries({ queryKey: ["admin"] })
    },
    onError: (e) => toast.error(e.message),
  })
}

function SecretaryCard({ s }: { s: SocietyDetail }) {
  const [inviteOpen, setInviteOpen] = useState(false)
  const [removing, setRemoving] = useState<SocietyDetail["secretaries"][number] | null>(null)
  const [linking, setLinking] = useState<SocietyDetail["secretaries"][number] | null>(null)
  const [form, setForm] = useState({ fullName: "", phone: "" })
  const [err, setErr] = useState<string | null>(null)
  const qc = useQueryClient()
  const current = s.secretaries.filter((x) => x.status !== "removed")
  const invite = useAction(
    () => call(api.POST("/v1/admin/societies/{id}/secretary", { params: { path: { id: s.society.id } }, body: { fullName: form.fullName.trim(), phone: toE164(form.phone)! } })),
    "Secretary registered",
  )
  const submit = async () => {
    if (form.fullName.trim().length < 2) return setErr("Enter their name")
    if (!toE164(form.phone)) return setErr("Enter a 10-digit mobile")
    setErr(null)
    try {
      await invite.mutateAsync(undefined)
      setInviteOpen(false)
      setForm({ fullName: "", phone: "" })
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed")
    }
  }
  const hasActive = current.some((x) => x.status === "active")
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Secretary</CardTitle>
        <CardDescription>Approves residents and books common areas</CardDescription>
        <CardAction>
          {!hasActive && (
            <Button size="sm" variant="outline" onClick={() => setInviteOpen(true)}>
              <UserPlusIcon /> {current.length ? "Replace invite" : "Add secretary"}
            </Button>
          )}
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {current.map((x) => (
          <div key={x.id} className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <Link href={`/people/${x.profileId}`} className="font-medium hover:underline">{x.name ?? "Unnamed"}</Link>
              <p className="text-xs text-muted-foreground">{phone(x.phone)}</p>
              <div className="mt-1 flex items-center gap-2">
                <StatusBadge status={x.status} />
                <span className="text-xs text-muted-foreground">
                  {x.status === "active" ? `since ${date(x.acceptedAt)}` : "becomes active on their first sign-in to the Secretary app"}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {x.flat ? `Lives in ${x.flat.label}` : "No flat linked"} ·{" "}
                <button type="button" className="text-primary underline-offset-4 hover:underline" onClick={() => setLinking(x)}>
                  {x.flat ? "Change" : "Link their flat"}
                </button>
              </p>
            </div>
            <Button variant="ghost" size="icon-sm" aria-label="Remove secretary" onClick={() => setRemoving(x)}>
              <UserMinusIcon />
            </Button>
          </div>
        ))}
        {!current.length && <p className="text-sm text-muted-foreground">No secretary yet. Residents can still join, but nobody can approve them.</p>}
        {hasActive && <p className="text-xs text-muted-foreground">To hand over, remove the current secretary and add the new one.</p>}
      </CardContent>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Add secretary</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <Field label="Full name" htmlFor="sec-name"><Input id="sec-name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
            <Field label="Mobile" htmlFor="sec-phone" hint="They sign in to the Secretary app with this number"><Input id="sec-phone" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="98450 12345" /></Field>
            {err && <p className="text-sm text-destructive">{err}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button>
            <Button onClick={submit} disabled={invite.isPending}>{invite.isPending ? "Saving…" : "Add secretary"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <SecretaryFlatDialog s={s} seat={linking} onClose={() => setLinking(null)} />
      <ActionDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Remove ${removing?.name ?? "secretary"}?`}
        description="They lose access to the Secretary app for this society straight away."
        confirmLabel="Remove"
        destructive
        onConfirm={async () => {
          await call(api.DELETE("/v1/admin/secretaries/{id}", { params: { path: { id: removing!.id } } }))
          toast.success("Secretary removed")
          await qc.invalidateQueries({ queryKey: ["admin"] })
        }}
      />
    </Card>
  )
}

/** Ops link the flat the secretary lives in, so they can book for it as "My flat" in the Secretary app. */
function SecretaryFlatDialog({ s, seat, onClose }: { s: SocietyDetail; seat: SocietyDetail["secretaries"][number] | null; onClose: () => void }) {
  const [towerId, setTowerId] = useState("")
  const [unitId, setUnitId] = useState("")
  const qc = useQueryClient()
  const link = useMutation({
    mutationFn: () => call(api.PUT("/v1/admin/secretaries/{id}/flat", { params: { path: { id: seat!.id } }, body: { unitId } })),
    onSuccess: async () => {
      toast.success("Flat linked")
      await qc.invalidateQueries({ queryKey: ["admin"] })
      close()
    },
  })
  const close = () => {
    setTowerId("")
    setUnitId("")
    link.reset()
    onClose()
  }
  const towers = s.towers.filter((t) => t.units.some((u) => u.isActive))
  const tower = towers.find((t) => t.id === towerId) ?? (towers.length === 1 ? towers[0] : undefined)
  return (
    <Dialog open={!!seat} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{seat?.name ?? "Secretary"}’s flat</DialogTitle>
          <DialogDescription>They become its resident at once (no approval) and book for it as “My flat”.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tower">
            <SimpleSelect value={tower?.id ?? ""} onChange={(v) => { setTowerId(v); setUnitId("") }} options={towers.map((t) => ({ value: t.id, label: t.name }))} />
          </Field>
          <Field label="Flat">
            <SimpleSelect
              value={unitId}
              onChange={setUnitId}
              placeholder={tower ? "Pick a flat" : "Pick a tower first"}
              options={(tower?.units ?? []).filter((u) => u.isActive).map((u) => ({ value: u.id, label: u.number }))}
            />
          </Field>
        </div>
        {link.isError && <p className="text-sm text-destructive">{link.error.message}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={close}>Cancel</Button>
          <Button onClick={() => link.mutate()} disabled={!unitId || link.isPending}>{link.isPending ? "Saving…" : "Link flat"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function EditDetailsDialog({ s, open, onOpenChange }: { s: SocietyDetail; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { data: lk } = useLookups()
  const x = s.society
  const [f, setF] = useState({
    name: x.name, addressLine: x.addressLine ?? "", locality: x.locality ?? "", city: x.city, state: x.state, pincode: x.pincode ?? "",
    escalationPhone: x.escalationPhone ?? "", billingDay: x.billingDay, serviceAreaId: x.serviceArea?.id ?? "", joinCode: x.joinCode,
    entryNote: x.entryNote ?? "",
  })
  const [pin, setPin] = useState<Pin | null>(x.latitude != null && x.longitude != null ? { latitude: x.latitude, longitude: x.longitude } : null)
  const save = useAction(
    () =>
      call(
        api.PATCH("/v1/admin/societies/{id}", {
          params: { path: { id: x.id } },
          body: {
            name: f.name.trim(), addressLine: f.addressLine.trim() || undefined, locality: f.locality.trim() || undefined, city: f.city.trim(),
            state: f.state.trim(), pincode: f.pincode || undefined, billingDay: f.billingDay, serviceAreaId: f.serviceAreaId || undefined,
            escalationPhone: f.escalationPhone ? (toE164(f.escalationPhone) ?? f.escalationPhone) : undefined, joinCode: f.joinCode,
            latitude: pin?.latitude ?? null, longitude: pin?.longitude ?? null, entryNote: f.entryNote.trim() || null,
          },
        }),
      ),
    "Society updated",
  )
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>Edit society</DialogTitle></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name" className="sm:col-span-2"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Address" className="sm:col-span-2"><Input value={f.addressLine} onChange={(e) => setF({ ...f, addressLine: e.target.value })} /></Field>
          <Field label="Locality"><Input value={f.locality} onChange={(e) => setF({ ...f, locality: e.target.value })} /></Field>
          <Field label="Pincode"><Input value={f.pincode} maxLength={6} onChange={(e) => setF({ ...f, pincode: e.target.value.replace(/\D/g, "") })} /></Field>
          <Field label="City"><Input value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></Field>
          <Field label="State"><Input value={f.state} onChange={(e) => setF({ ...f, state: e.target.value })} /></Field>
          <div className="sm:col-span-2"><LocationField value={pin} onChange={setPin} /></div>
          <div className="sm:col-span-2"><EntryNoteField value={f.entryNote} onChange={(v) => setF({ ...f, entryNote: v })} /></div>
          <Field label="Service area">
            <SimpleSelect value={f.serviceAreaId} onChange={(v) => setF({ ...f, serviceAreaId: v })} options={(lk?.serviceAreas ?? []).map((a) => ({ value: a.id, label: `${a.name}, ${a.city}` }))} />
          </Field>
          <Field label="Billing day">
            <SimpleSelect value={String(f.billingDay)} onChange={(v) => setF({ ...f, billingDay: Number(v) })} options={Array.from({ length: 28 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))} />
          </Field>
          <Field label="Escalation phone"><Input value={f.escalationPhone} onChange={(e) => setF({ ...f, escalationPhone: e.target.value })} /></Field>
          <Field label="Join code" hint="Changing it stops the old code working"><Input value={f.joinCode} onChange={(e) => setF({ ...f, joinCode: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "") })} /></Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={save.isPending} onClick={() => save.mutateAsync(undefined).then(() => onOpenChange(false)).catch(() => {})}>
            {save.isPending ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function TowersTab({ s }: { s: SocietyDetail }) {
  const [adding, setAdding] = useState(false)
  const [towers, setTowers] = useState<TowerInput[]>([])
  const onTowers = useCallback((t: TowerInput[]) => setTowers(t), [])
  const add = useAction(
    () => call(api.POST("/v1/admin/societies/{id}/units", { params: { path: { id: s.society.id } }, body: { towers } })),
    "Flats added",
  )
  const toggle = useAction((v: { id: string; active: boolean }) => call(api.POST("/v1/admin/units/{id}/active", { params: { path: { id: v.id } }, body: { active: v.active } })), "Flat updated")
  const nextLetter = String.fromCharCode(65 + s.towers.length)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setAdding(true)}><PlusIcon /> Add towers or flats</Button>
      </div>
      {s.towers.map((t) => (
        <Section key={t.id} title={t.name} description={`${t.units.filter((u) => u.isActive).length} active flats · ${t.units.reduce((n, u) => n + u.residents, 0)} residents`}>
          <div className="flex flex-wrap gap-1.5">
            {t.units.map((u) => (
              <button
                key={u.id}
                type="button"
                title={u.isActive ? `${u.residents} resident(s). Click to switch off.` : "Switched off. Click to switch on."}
                onClick={() => toggle.mutate({ id: u.id, active: !u.isActive })}
                className={`min-w-14 rounded-md border px-2 py-1 text-xs tabular transition-colors hover:bg-muted ${u.isActive ? (u.residents ? "border-primary/40 bg-primary/5" : "") : "border-dashed text-muted-foreground line-through"}`}
              >
                {u.number}
              </button>
            ))}
          </div>
        </Section>
      ))}
      {!s.towers.length && <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No towers yet. Add flats so residents can join.</p>}
      <p className="text-xs text-muted-foreground">Highlighted flats have residents. Click a flat to switch it off (it stays in history) or back on.</p>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader><DialogTitle>Add towers or flats</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Use an existing tower’s name to add flats to it. Flats that already exist are skipped.</p>
          <TowerBuilder onChange={onTowers} initial={{ plans: [{ name: `Tower ${nextLetter}`, floors: 4, perFloor: 4, firstFloor: 1 }], style: "prefixed" }} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdding(false)}>Cancel</Button>
            <Button disabled={!towers.length || add.isPending} onClick={() => add.mutateAsync(undefined).then(() => setAdding(false)).catch(() => {})}>
              {add.isPending ? "Adding…" : "Add flats"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function CommonAreasTab({ s }: { s: SocietyDetail }) {
  const [edit, setEdit] = useState<{ id?: string; name: string; kind: Kind; towerId: string; isActive: boolean } | null>(null)
  const save = useAction(
    () =>
      call(
        api.POST("/v1/admin/societies/{id}/common-areas", {
          params: { path: { id: s.society.id } },
          body: { id: edit!.id, name: edit!.name.trim(), kind: edit!.kind, towerId: edit!.towerId || null, isActive: edit!.isActive },
        }),
      ),
    "Common area saved",
  )
  const towerName = (id: string | null) => s.towers.find((t) => t.id === id)?.name ?? "Whole society"
  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setEdit({ name: "", kind: "other", towerId: "", isActive: true })}><PlusIcon /> Add area</Button>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader className="bg-muted/40"><TableRow><TableHead>Name</TableHead><TableHead>Kind</TableHead><TableHead>Tower</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {s.commonAreas.map((a) => (
              <TableRow key={a.id}>
                <TableCell className="font-medium">{a.name}</TableCell>
                <TableCell>{label(a.kind)}</TableCell>
                <TableCell>{towerName(a.towerId)}</TableCell>
                <TableCell><StatusBadge status={a.isActive ? "active" : "deactivated"}>{a.isActive ? "Active" : "Off"}</StatusBadge></TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="icon-xs" aria-label="Edit" onClick={() => setEdit({ id: a.id, name: a.name, kind: a.kind, towerId: a.towerId ?? "", isActive: a.isActive })}><PencilIcon /></Button>
                </TableCell>
              </TableRow>
            ))}
            {!s.commonAreas.length && <TableRow><TableCell colSpan={5} className="h-20 text-center text-sm text-muted-foreground">No common areas.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>{edit?.id ? "Edit common area" : "Add common area"}</DialogTitle></DialogHeader>
          {edit && (
            <div className="grid gap-3">
              <Field label="Name"><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
              <Field label="Kind"><SimpleSelect value={edit.kind} onChange={(v) => setEdit({ ...edit, kind: v as Kind })} options={KINDS.map((k) => ({ value: k, label: label(k) }))} /></Field>
              <Field label="Tower"><SimpleSelect value={edit.towerId} onChange={(v) => setEdit({ ...edit, towerId: v })} allowClear="Whole society" options={s.towers.map((t) => ({ value: t.id, label: t.name }))} /></Field>
              <label className="flex items-center gap-2 text-sm"><Switch checked={edit.isActive} onCheckedChange={(v) => setEdit({ ...edit, isActive: v })} /> Bookable</label>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEdit(null)}>Cancel</Button>
            <Button disabled={!edit?.name.trim() || save.isPending} onClick={() => save.mutateAsync(undefined).then(() => setEdit(null)).catch(() => {})}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export function SocietyDetailView({ id }: { id: string }) {
  const params = useSearchParams()
  const router = useRouter()
  const { data: lk } = useLookups()
  const [editing, setEditing] = useState(false)
  const [planOpen, setPlanOpen] = useState(false)
  const [planId, setPlanId] = useState("")
  const qc = useQueryClient()
  const { data: s, isLoading, error } = useQuery({
    queryKey: ["admin", "society", id],
    queryFn: () => call(api.GET("/v1/admin/societies/{id}", { params: { path: { id } } })),
  })
  const setStatus = useAction((status: (typeof STATUSES)[number]) => call(api.POST("/v1/admin/societies/{id}/status", { params: { path: { id } }, body: { status } })), "Status updated")

  if (error) return <p className="text-sm text-destructive">{error.message}</p>
  if (isLoading || !s) return <Skeleton className="h-96 w-full" />
  const x = s.society
  const copy = () => navigator.clipboard.writeText(x.joinCode).then(() => toast.success("Join code copied"))

  return (
    <>
      <PageHeader
        title={<span className="flex flex-wrap items-center gap-2">{x.name} <StatusBadge status={x.status} /></span>}
        description={[x.addressLine, x.locality, x.city, x.state, x.pincode].filter(Boolean).join(", ")}
        actions={
          <>
            <SimpleSelect value={x.status} onChange={(v) => v && v !== x.status && setStatus.mutate(v as (typeof STATUSES)[number])} options={STATUSES.map((v) => ({ value: v, label: label(v) }))} className="w-36" />
            <Button variant="outline" onClick={() => setEditing(true)}><PencilIcon /> Edit</Button>
          </>
        }
      />

      {params.get("created") && (
        <Alert>
          <AlertTitle>Society registered</AlertTitle>
          <AlertDescription>
            Share the join code <button onClick={copy} className="mx-1 inline-flex items-center gap-1 rounded bg-muted px-1.5 font-mono text-foreground">{x.joinCode}<CopyIcon className="size-3" /></button>
            with residents. {s.secretaries.some((q) => q.status === "invited") && "The secretary becomes active when they first sign in to the Secretary app with their phone number."}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Card size="sm">
          <CardHeader><CardTitle>Join code</CardTitle><CardDescription>Residents enter this in the app</CardDescription></CardHeader>
          <CardContent>
            <button onClick={copy} className="flex items-center gap-2 font-mono text-xl font-semibold tracking-wide hover:opacity-80">{x.joinCode}<CopyIcon className="size-4 text-muted-foreground" /></button>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardTitle>{x.plan?.name ?? "No plan"}</CardTitle>
            <CardDescription>Society reserve this month</CardDescription>
            <CardAction><Button size="sm" variant="ghost" onClick={() => { setPlanId(x.plan?.id ?? ""); setPlanOpen(true) }}>Change</Button></CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <span className="text-xl font-semibold tabular">{x.pool ? `${x.pool.used} / ${x.pool.total}` : "—"}</span>
            {x.pool && <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (x.pool.used / Math.max(1, x.pool.total)) * 100)}%` }} /></div>}
          </CardContent>
        </Card>
        <SecretaryCard s={s} />
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="max-w-full overflow-x-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="setup">Services & free uses</TabsTrigger>
          <TabsTrigger value="flats">Towers & flats ({x.units})</TabsTrigger>
          <TabsTrigger value="areas">Common areas ({s.commonAreas.length})</TabsTrigger>
          <TabsTrigger value="residents">Residents ({x.residents})</TabsTrigger>
          <TabsTrigger value="bookings">Bookings</TabsTrigger>
          <TabsTrigger value="maintenance">Maintenance</TabsTrigger>
          <TabsTrigger value="billing">Billing</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="grid gap-4 pt-3 lg:grid-cols-2">
          <Card size="sm">
            <CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent>
              <Facts
                items={[
                  ["Service area", x.serviceArea?.name ?? "—"],
                  ["Billing day", String(x.billingDay)],
                  ["Plan started", date(x.planStartedOn)],
                  ["Renews", date(x.planRenewsOn)],
                  ["Escalation phone", phone(x.escalationPhone)],
                  ["Registered", date(x.createdAt)],
                  ["Residents", Object.entries(s.residentCounts).map(([k, v]) => `${v} ${k}`).join(", ") || "None"],
                  [
                    "Location pin",
                    x.latitude != null && x.longitude != null ? (
                      <a href={mapsViewUrl({ latitude: x.latitude, longitude: x.longitude })} target="_blank" rel="noreferrer" className="tabular text-primary underline-offset-4 hover:underline">
                        {pinLabel({ latitude: x.latitude, longitude: x.longitude })}
                      </a>
                    ) : (
                      <span className="text-muted-foreground">Not set · workers navigate by address</span>
                    ),
                  ],
                  ["Entry instructions", x.entryNote ?? "—"],
                ]}
              />
            </CardContent>
          </Card>
          <Card size="sm">
            <CardHeader><CardTitle>Change requests</CardTitle><CardDescription>From the secretary</CardDescription></CardHeader>
            <CardContent className="flex flex-col divide-y text-sm">
              {s.changeRequests.map((r) => (
                <div key={r.id} className="flex items-center gap-2 py-2 first:pt-0">
                  <div className="min-w-0 flex-1"><p className="font-medium">{label(r.kind)}</p><p className="truncate text-xs text-muted-foreground">{r.details}</p></div>
                  <StatusBadge status={r.status} />
                </div>
              ))}
              {!s.changeRequests.length && <p className="text-muted-foreground">None.</p>}
              {s.changeRequests.length > 0 && <Link href="/support/requests" className="pt-2 text-xs text-muted-foreground hover:underline">Handle in Change requests →</Link>}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="setup" className="pt-3"><SetupTab id={id} /></TabsContent>
        <TabsContent value="flats" className="pt-3"><TowersTab s={s} /></TabsContent>
        <TabsContent value="areas" className="pt-3"><CommonAreasTab s={s} /></TabsContent>
        <TabsContent value="residents" className="pt-3"><ResidentsTable societyId={id} /></TabsContent>
        <TabsContent value="bookings" className="flex flex-col gap-2 pt-3">
          <DataTable columns={bookingColumns} data={s.recentBookings} empty="No bookings yet." />
          <Link href={`/bookings?society=${id}`} className="text-sm text-muted-foreground hover:underline">All bookings for this society →</Link>
        </TabsContent>
        <TabsContent value="billing" className="pt-3">
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader className="bg-muted/40"><TableRow><TableHead>Invoice</TableHead><TableHead>Period</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Total</TableHead><TableHead>Paid</TableHead></TableRow></TableHeader>
              <TableBody>
                {s.invoices.map((i) => (
                  <TableRow key={i.id} className="cursor-pointer" onClick={() => router.push(`/transactions/invoices?open=${i.id}`)}>
                    <TableCell className="font-medium">{i.number}</TableCell><TableCell>{date(i.periodStart)}</TableCell><TableCell><StatusBadge status={i.status} /></TableCell>
                    <TableCell className="text-right tabular">{money(i.total)}</TableCell><TableCell>{date(i.paidAt)}</TableCell>
                  </TableRow>
                ))}
                {!s.invoices.length && <TableRow><TableCell colSpan={5} className="h-20 text-center text-sm text-muted-foreground">No invoices yet.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
        <TabsContent value="maintenance" className="pt-3"><MaintenanceTab id={id} /></TabsContent>
        <TabsContent value="activity" className="pt-3"><ActivityLog entityType="society" entityId={id} /></TabsContent>
      </Tabs>

      <EditDetailsDialog s={s} open={editing} onOpenChange={setEditing} key={editing ? "open" : "closed"} />
      <ActionDialog
        open={planOpen}
        onOpenChange={setPlanOpen}
        title="Change plan"
        description="The plan sets the monthly fee. Free uses and the reserve don’t change; edit them under Services & free uses."
        confirmLabel="Change plan"
        onConfirm={() => call(api.POST("/v1/admin/societies/{id}/plan", { params: { path: { id } }, body: { planId } })).then(() => { toast.success("Plan changed"); return qc.invalidateQueries({ queryKey: ["admin"] }) })}
      >
        <SimpleSelect value={planId} onChange={setPlanId} options={(lk?.plans ?? []).filter((p) => p.isActive).map((p) => ({ value: p.id, label: `${p.name} · ${money(p.fee)} / month` }))} />
      </ActionDialog>
    </>
  )
}
