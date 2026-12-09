"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { PencilIcon, PlusIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { ActivityLog } from "@/components/shared/activity-log"
import { Field, SimpleSelect } from "@/components/shared/form"
import { StatusBadge } from "@/components/shared/status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { api, call } from "@/lib/api/client"
import { useLookups, useMe } from "@/lib/api/queries"
import { date, label, money, phone } from "@/lib/format"

function useSuper() {
  const { data } = useMe()
  return data?.role === "super_admin"
}

function ReadOnly() {
  return (
    <Alert>
      <AlertDescription>Only a super admin can change these.</AlertDescription>
    </Alert>
  )
}

function useSave<T>(fn: (v: T) => Promise<unknown>, msg: string, done?: () => void) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      toast.success(msg)
      qc.invalidateQueries({ queryKey: ["admin"] })
      done?.()
    },
    onError: (e) => toast.error(e.message),
  })
}

// ── Plans ───────────────────────────────────────────────────────────────────
export function PlansSettings() {
  const isSuper = useSuper()
  const { data: lk, isLoading } = useLookups()
  const [edit, setEdit] = useState<{ id?: string; name: string; fee: string; isActive: boolean } | null>(null)
  const save = useSave(
    () => call(api.POST("/v1/admin/settings/plans", { body: { id: edit!.id, name: edit!.name.trim(), fee: Number(edit!.fee), isActive: edit!.isActive } })),
    "Plan saved",
    () => setEdit(null),
  )
  return (
    <>
      {!isSuper && <ReadOnly />}
      <div className="flex items-end justify-between gap-2">
        <div>
          <h2 className="font-semibold">Plans</h2>
          <p className="text-sm text-muted-foreground">Free visits a society gets each month and what it pays. Changing a plan doesn’t touch a society’s current month.</p>
        </div>
        {isSuper && <Button size="sm" onClick={() => setEdit({ name: "", fee: "", isActive: true })}><PlusIcon /> Add plan</Button>}
      </div>
      {isLoading && <Skeleton className="h-32 w-full" />}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {lk?.plans.map((p) => (
          <Card key={p.id} size="sm" className={p.isActive ? undefined : "opacity-60"}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">{p.name} {!p.isActive && <StatusBadge tone="neutral">Off</StatusBadge>}</CardTitle>
              <CardDescription>Monthly fee · reserve size is set per society</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between">
              <span className="text-lg font-semibold tabular">{money(p.fee)}<span className="text-xs font-normal text-muted-foreground"> / month</span></span>
              {isSuper && <Button variant="ghost" size="icon-sm" aria-label="Edit plan" onClick={() => setEdit({ id: p.id, name: p.name, fee: String(p.fee), isActive: p.isActive })}><PencilIcon /></Button>}
            </CardContent>
          </Card>
        ))}
      </div>
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>{edit?.id ? "Edit plan" : "Add plan"}</DialogTitle></DialogHeader>
          {edit && (
            <div className="grid gap-3">
              <Field label="Name"><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="Starter 25" /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Monthly fee (₹)"><Input inputMode="numeric" value={edit.fee} onChange={(e) => setEdit({ ...edit, fee: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
              </div>
              <label className="flex items-center gap-2 text-sm"><Switch checked={edit.isActive} onCheckedChange={(v) => setEdit({ ...edit, isActive: v })} /> Offered to new societies</label>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEdit(null)}>Cancel</Button>
            <Button disabled={!edit?.name.trim() || edit?.fee === "" || save.isPending} onClick={() => save.mutate(undefined)}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

// ── Service areas ───────────────────────────────────────────────────────────
export function AreasSettings() {
  const isSuper = useSuper()
  const { data: lk, isLoading } = useLookups()
  const [edit, setEdit] = useState<{ id?: string; name: string; city: string; state: string; isActive: boolean } | null>(null)
  const save = useSave(
    () => call(api.POST("/v1/admin/settings/service-areas", { body: { id: edit!.id, name: edit!.name.trim(), city: edit!.city.trim(), state: edit!.state.trim(), isActive: edit!.isActive } })),
    "Service area saved",
    () => setEdit(null),
  )
  return (
    <>
      {!isSuper && <ReadOnly />}
      <div className="flex items-end justify-between gap-2">
        <div>
          <h2 className="font-semibold">Service areas</h2>
          <p className="text-sm text-muted-foreground">Workers pick the areas they serve; a society gets jobs done by workers from its area.</p>
        </div>
        {isSuper && <Button size="sm" onClick={() => setEdit({ name: "", city: "Bengaluru", state: "Karnataka", isActive: true })}><PlusIcon /> Add area</Button>}
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader className="bg-muted/40"><TableRow><TableHead>Area</TableHead><TableHead>City</TableHead><TableHead>State</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={5}><Skeleton className="h-6 w-full" /></TableCell></TableRow>}
            {lk?.serviceAreas.map((a) => (
              <TableRow key={a.id}>
                <TableCell className="font-medium">{a.name}</TableCell><TableCell>{a.city}</TableCell><TableCell>{a.state}</TableCell>
                <TableCell><StatusBadge status={a.isActive ? "active" : "deactivated"}>{a.isActive ? "Active" : "Off"}</StatusBadge></TableCell>
                <TableCell className="text-right">{isSuper && <Button variant="ghost" size="icon-xs" aria-label="Edit" onClick={() => setEdit({ ...a })}><PencilIcon /></Button>}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>{edit?.id ? "Edit service area" : "Add service area"}</DialogTitle></DialogHeader>
          {edit && (
            <div className="grid gap-3">
              <Field label="Area name"><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="Whitefield" /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="City"><Input value={edit.city} onChange={(e) => setEdit({ ...edit, city: e.target.value })} /></Field>
                <Field label="State"><Input value={edit.state} onChange={(e) => setEdit({ ...edit, state: e.target.value })} /></Field>
              </div>
              <label className="flex items-center gap-2 text-sm"><Switch checked={edit.isActive} onCheckedChange={(v) => setEdit({ ...edit, isActive: v })} /> Active</label>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEdit(null)}>Cancel</Button>
            <Button disabled={!edit?.name.trim() || save.isPending} onClick={() => save.mutate(undefined)}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

// ── App settings ────────────────────────────────────────────────────────────
export function AppSettings() {
  const isSuper = useSuper()
  const { data, isLoading } = useQuery({ queryKey: ["admin", "app-settings"], queryFn: () => call(api.GET("/v1/admin/settings/app")) })
  const [edit, setEdit] = useState<{ key: string; text: string; isNew: boolean } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const save = useSave(
    (value: unknown) => call(api.PUT("/v1/admin/settings/app/{key}", { params: { path: { key: edit!.key } }, body: { value } })),
    "Setting saved",
    () => setEdit(null),
  )
  const submit = () => {
    if (!edit) return
    let value: unknown = edit.text
    try {
      value = JSON.parse(edit.text)
    } catch {
      value = edit.text // plain strings don't need quotes
    }
    if (!/^[a-z0-9_]{2,64}$/.test(edit.key)) return setError("Key: lowercase letters, numbers and _")
    setError(null)
    save.mutate(value)
  }
  const hasSupport = data?.some((s) => s.key === "support_phone")
  return (
    <>
      {!isSuper && <ReadOnly />}
      <div className="flex items-end justify-between gap-2">
        <div>
          <h2 className="font-semibold">App settings</h2>
          <p className="text-sm text-muted-foreground">Values the apps and matching read at runtime. Changes apply straight away.</p>
        </div>
        {isSuper && <Button size="sm" onClick={() => setEdit({ key: hasSupport ? "" : "support_phone", text: hasSupport ? "" : "+91", isNew: true })}><PlusIcon /> Add setting</Button>}
      </div>
      {!hasSupport && data && (
        <Alert><AlertDescription>No <code>support_phone</code> yet, so the “Call Homigo” buttons are hidden in all three apps.</AlertDescription></Alert>
      )}
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader className="bg-muted/40"><TableRow><TableHead>Key</TableHead><TableHead>Value</TableHead><TableHead>What it does</TableHead><TableHead>Updated</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={5}><Skeleton className="h-6 w-full" /></TableCell></TableRow>}
            {data?.map((s) => (
              <TableRow key={s.key}>
                <TableCell><code className="text-xs">{s.key}</code></TableCell>
                <TableCell><code className="text-xs">{JSON.stringify(s.value)}</code></TableCell>
                <TableCell className="max-w-sm text-xs whitespace-normal text-muted-foreground">{s.description ?? "—"}</TableCell>
                <TableCell className="text-xs">{date(s.updatedAt)}</TableCell>
                <TableCell className="text-right">{isSuper && <Button variant="ghost" size="icon-xs" aria-label="Edit" onClick={() => setEdit({ key: s.key, text: typeof s.value === "string" ? s.value : JSON.stringify(s.value), isNew: false })}><PencilIcon /></Button>}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>{edit?.isNew ? "Add setting" : `Edit ${edit?.key}`}</DialogTitle></DialogHeader>
          {edit && (
            <div className="grid gap-3">
              {edit.isNew && <Field label="Key"><Input value={edit.key} onChange={(e) => setEdit({ ...edit, key: e.target.value })} /></Field>}
              <Field label="Value" hint="Numbers and true/false are saved as such; anything else as text"><Input value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} /></Field>
              {error && <p className="text-sm text-destructive">{error}</p>}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEdit(null)}>Cancel</Button>
            <Button disabled={save.isPending} onClick={submit}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

// ── Admin users ─────────────────────────────────────────────────────────────
export function AdminsSettings() {
  const isSuper = useSuper()
  const { data: me } = useMe()
  const { data, isLoading } = useQuery({ queryKey: ["admin", "admins"], queryFn: () => call(api.GET("/v1/admin/settings/admins")) })
  const [edit, setEdit] = useState<{ email: string; fullName: string; role: "super_admin" | "ops"; isActive: boolean; password: string; isNew: boolean } | null>(null)
  const save = useSave(
    () =>
      call(api.POST("/v1/admin/settings/admins", {
        body: { email: edit!.email.trim(), fullName: edit!.fullName.trim(), role: edit!.role, isActive: edit!.isActive, password: edit!.password || undefined },
      })),
    "Admin saved",
    () => setEdit(null),
  )
  if (me && !isSuper) return <ReadOnly />
  const pwOk = !edit?.password || edit.password.length >= 10
  return (
    <>
      <div className="flex items-end justify-between gap-2">
        <div>
          <h2 className="font-semibold">Admin users</h2>
          <p className="text-sm text-muted-foreground">Ops handle day-to-day work (societies, KYC, bookings, money, support). Super admins also manage settings and admins.</p>
        </div>
        <Button size="sm" onClick={() => setEdit({ email: "", fullName: "", role: "ops", isActive: true, password: "", isNew: true })}><PlusIcon /> Add admin</Button>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader className="bg-muted/40"><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Role</TableHead><TableHead>Status</TableHead><TableHead>Can sign in</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={6}><Skeleton className="h-6 w-full" /></TableCell></TableRow>}
            {data?.map((a) => (
              <TableRow key={a.profileId}>
                <TableCell className="font-medium">{a.name}<span className="block text-xs font-normal text-muted-foreground">{phone(a.phone)}</span></TableCell>
                <TableCell>{a.email ?? "—"}</TableCell>
                <TableCell>{label(a.role)}</TableCell>
                <TableCell><StatusBadge status={a.isActive ? "active" : "deactivated"} /></TableCell>
                <TableCell>{a.hasLogin ? "Yes" : <span className="text-muted-foreground">No password set</span>}</TableCell>
                <TableCell className="text-right">
                  {a.email && <Button variant="ghost" size="icon-xs" aria-label="Edit" onClick={() => setEdit({ email: a.email!, fullName: a.name ?? "", role: a.role, isActive: a.isActive, password: "", isNew: false })}><PencilIcon /></Button>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>{edit?.isNew ? "Add admin" : `Edit ${edit?.fullName}`}</DialogTitle></DialogHeader>
          {edit && (
            <div className="grid gap-3">
              <Field label="Full name"><Input value={edit.fullName} onChange={(e) => setEdit({ ...edit, fullName: e.target.value })} /></Field>
              <Field label="Email" hint="They sign in with this"><Input type="email" disabled={!edit.isNew} value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></Field>
              <Field label="Role">
                <SimpleSelect value={edit.role} onChange={(v) => setEdit({ ...edit, role: v as "ops" | "super_admin" })} options={[{ value: "ops", label: "Ops" }, { value: "super_admin", label: "Super admin" }]} />
              </Field>
              <Field label={edit.isNew ? "Password" : "New password (leave empty to keep)"} error={pwOk ? undefined : "At least 10 characters"} hint="Share it with them privately; they can’t change it themselves yet">
                <Input type="password" autoComplete="new-password" value={edit.password} onChange={(e) => setEdit({ ...edit, password: e.target.value })} />
              </Field>
              {!edit.isNew && <label className="flex items-center gap-2 text-sm"><Switch checked={edit.isActive} onCheckedChange={(v) => setEdit({ ...edit, isActive: v })} /> Can use the console</label>}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEdit(null)}>Cancel</Button>
            <Button disabled={!edit?.email || !edit.fullName.trim() || (edit.isNew && edit.password.length < 10) || !pwOk || save.isPending} onClick={() => save.mutate(undefined)}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

// ── Catalog (read-only) ─────────────────────────────────────────────────────
const KIND: Record<string, string> = {
  resident_allowance: "Free uses per resident",
  common_area: "Secretary only · society reserve and maintenance",
  addon: "Paid add-ons · one-off or monthly pack",
}

/** How a group's free uses work, for the catalog cards. */
const groupKind = (g: { kind: string; pooling: string }) =>
  g.kind === "resident_allowance" && g.pooling === "society_shared" ? "Shared pool for the whole society · the secretary books it" : (KIND[g.kind] ?? g.kind)

export function CatalogSettings() {
  const { data, isLoading } = useQuery({ queryKey: ["catalog"], queryFn: () => call(api.GET("/v1/catalog")) })
  const { data: groups } = useQuery({ queryKey: ["admin", "groups"], queryFn: () => call(api.GET("/v1/admin/groups")) })
  return (
    <>
      <div>
        <h2 className="font-semibold">Service groups</h2>
        <p className="text-sm text-muted-foreground">Free uses are counted per group. Each society’s numbers are set on its page. Read-only.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {groups?.map((g) => (
          <Card key={g.id} size="sm">
            <CardHeader>
              <CardTitle>{g.name}</CardTitle>
              <CardDescription>
                {groupKind(g)}
                {g.countingUnit === "worker_day" ? " · 1 use = 1 worker-day" : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              {g.categories.filter((c) => c.isActive).map((c) => c.name).join(", ") || "No services"}
            </CardContent>
          </Card>
        ))}
      </div>
      <div>
        <h2 className="font-semibold">Catalog</h2>
        <p className="text-sm text-muted-foreground">Services and base prices. Each society’s own prices are set on its page.</p>
      </div>
      {isLoading && <Skeleton className="h-40 w-full" />}
      {data?.categories.map((c) => (
        <Card key={c.id} size="sm">
          <CardHeader>
            <CardTitle>{c.name}</CardTitle>
            <CardDescription>{c.group ? `${c.group.name} · ` : ""}{c.tagline ?? c.description} · for {label(c.allowedTargets)}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col divide-y text-sm">
            {c.items.map((i) => (
              <div key={i.id} className="flex items-center gap-2 py-1.5">
                <span className="flex-1">{i.name}</span>
                <span className="w-20 text-right tabular">{money(i.price)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
    </>
  )
}

export function ActivitySettings() {
  return (
    <>
      <div>
        <h2 className="font-semibold">Activity log</h2>
        <p className="text-sm text-muted-foreground">Every change made from this console, and by whom.</p>
      </div>
      <ActivityLog />
    </>
  )
}
