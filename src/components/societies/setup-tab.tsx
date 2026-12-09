"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { PencilIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { MaintenanceSummary } from "@/components/societies/maintenance-summary"
import { AllowancesEditor, ServicesEditor, setupErrors, setupFrom, setupInput, type Setup } from "@/components/societies/service-setup"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { api, call } from "@/lib/api/client"
import type { SocietyConfig, SocietyConfigInput } from "@/lib/api/types"
import { money } from "@/lib/format"

const UNIT: Record<string, string> = { visit: "visits", worker_day: "worker-days" }

export function useSocietyConfig(id: string) {
  return useQuery({ queryKey: ["admin", "society-config", id], queryFn: () => call(api.GET("/v1/admin/societies/{id}/config", { params: { path: { id } } })) })
}

/** Society detail → "Services & free uses": everything ops typed for this society, editable. */
export function SetupTab({ id }: { id: string }) {
  const { data: cfg, isLoading } = useSocietyConfig(id)
  if (isLoading || !cfg) return <Skeleton className="h-60 w-full" />
  const notSet = cfg.allowances.some((a) => !a.set) || cfg.pools.some((p) => !p.set)
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <AllowancesCard id={id} cfg={cfg} notSet={notSet} />
      <ServicesCard id={id} cfg={cfg} />
    </div>
  )
}

function useSave(id: string, done: () => void) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: SocietyConfigInput) => call(api.PUT("/v1/admin/societies/{id}/config", { params: { path: { id } }, body })),
    onSuccess: (cfg) => {
      qc.setQueryData(["admin", "society-config", id], cfg)
      qc.invalidateQueries({ queryKey: ["admin"] })
      toast.success("Saved")
      done()
    },
    onError: (e) => toast.error(e.message),
  })
}

function AllowancesCard({ id, cfg, notSet }: { id: string; cfg: SocietyConfig; notSet: boolean }) {
  const [edit, setEdit] = useState<Setup | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = useSave(id, () => setEdit(null))
  const submit = () => {
    if (!edit) return
    const e = setupErrors(edit, cfg, "allowances")
    setErrors(e)
    if (Object.keys(e).length) return
    const { allowances, pools, reservePool } = setupInput(edit, cfg)
    save.mutate({ allowances, pools, reservePool })
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Free uses & reserve</CardTitle>
        <CardDescription>Shared pools are one number for the society; free uses are per resident. Changes apply to this month straight away</CardDescription>
        {!edit && (
          <CardAction>
            <Button size="sm" variant="ghost" onClick={() => setEdit(setupFrom(cfg, { blank: false }))}><PencilIcon /> Edit</Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {edit ? (
          <AllowancesEditor cfg={cfg} value={edit} onChange={setEdit} errors={errors} />
        ) : (
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {cfg.pools.map((p) => (
              <div key={p.group.id}>
                <dt className="text-xs text-muted-foreground">{p.group.name} · shared pool</dt>
                <dd className="text-lg font-medium tabular">
                  {p.set ? p.monthly : <span className="text-sm font-normal text-destructive">Not set</span>}
                  {p.set && <span className="text-xs font-normal text-muted-foreground"> {UNIT[p.group.countingUnit]} / month, whole society</span>}
                </dd>
                {p.thisMonth && <dd className="text-xs text-muted-foreground">{p.thisMonth.used} of {p.thisMonth.total} used this month</dd>}
                {p.scheduled && <dd className="text-xs text-muted-foreground">{p.scheduled.monthly} from {p.scheduled.effectiveFrom}</dd>}
              </div>
            ))}
            {cfg.allowances.map((a) => (
              <div key={a.group.id}>
                <dt className="text-xs text-muted-foreground">{a.group.name}</dt>
                <dd className="text-lg font-medium tabular">
                  {a.set ? a.monthly : <span className="text-sm font-normal text-destructive">Not set</span>}
                  {a.set && <span className="text-xs font-normal text-muted-foreground"> {UNIT[a.group.countingUnit]} / resident</span>}
                </dd>
                {a.scheduled && <dd className="text-xs text-muted-foreground">{a.scheduled.monthly} from {a.scheduled.effectiveFrom}</dd>}
              </div>
            ))}
            <div>
              <dt className="text-xs text-muted-foreground">Society reserve</dt>
              <dd className="text-lg font-medium tabular">{cfg.reservePool}<span className="text-xs font-normal text-muted-foreground"> visits / month</span></dd>
              {cfg.reserveThisMonth && <dd className="text-xs text-muted-foreground">{cfg.reserveThisMonth.used} used this month</dd>}
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Residents with their own numbers</dt>
              <dd className="text-lg font-medium tabular">{cfg.overrides}</dd>
              <dd className="text-xs text-muted-foreground">Set from the Residents tab</dd>
            </div>
            {notSet && <p className="text-xs text-destructive sm:col-span-2">A group gives 0 free uses until you set it.</p>}
          </dl>
        )}
      </CardContent>
      {edit && (
        <CardFooter className="justify-end gap-2">
          <Button variant="outline" onClick={() => { setEdit(null); setErrors({}) }}>Cancel</Button>
          <Button disabled={save.isPending} onClick={submit}>{save.isPending ? "Saving…" : "Save"}</Button>
        </CardFooter>
      )}
    </Card>
  )
}

function ServicesCard({ id, cfg }: { id: string; cfg: SocietyConfig }) {
  const [edit, setEdit] = useState<{ value: Setup; since: Setup } | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = useSave(id, () => setEdit(null))
  const submit = () => {
    if (!edit) return
    const e = setupErrors(edit.value, cfg, "services")
    setErrors(e)
    if (Object.keys(e).length) return
    const { services, prices } = setupInput(edit.value, cfg, edit.since)
    save.mutate({ services, prices })
  }
  const opted = cfg.services.filter((s) => s.enabled)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Services & prices</CardTitle>
        <CardDescription>What residents and the secretary can book here, at this society’s prices. New prices apply from today.</CardDescription>
        {!edit && (
          <CardAction>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                const v = setupFrom(cfg, { blank: false })
                setEdit({ value: v, since: v })
              }}
            >
              <PencilIcon /> Edit
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <MaintenanceSummary setup={edit?.value ?? setupFrom(cfg, { blank: false })} societyId={id} />
        {edit ? (
          <ServicesEditor cfg={cfg} value={edit.value} onChange={(value) => setEdit({ ...edit, value })} errors={errors} />
        ) : (
          <div className="flex flex-col gap-4 text-sm">
            {!opted.length && <p className="text-destructive">No services opted yet. Residents can’t book anything.</p>}
            {cfg.groups.map((g) => {
              const cats = opted.filter((c) => c.groupId === g.id)
              if (!cats.length) return null
              return (
                <div key={g.id}>
                  <p className="text-xs font-medium text-muted-foreground">{g.name}</p>
                  <ul className="divide-y">
                    {cats.map((c) => (
                      <li key={c.categoryId} className="py-1.5">
                        <span>{c.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          {c.items.map((i) => `${i.name} ${money(i.price)}${i.priceSet ? "" : " (base)"}`).join(" · ")}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
      {edit && (
        <CardFooter className="justify-end gap-2">
          <Button variant="outline" onClick={() => { setEdit(null); setErrors({}) }}>Cancel</Button>
          <Button disabled={save.isPending} onClick={submit}>{save.isPending ? "Saving…" : "Save"}</Button>
        </CardFooter>
      )}
    </Card>
  )
}
