"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { CheckIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useCallback, useState } from "react"
import { toast } from "sonner"
import { z } from "zod"

import { Field, SimpleSelect, fieldErrors } from "@/components/shared/form"
import { PageHeader } from "@/components/shared/page-header"
import { phone as fmtPhone } from "@/lib/format"
import { toE164 } from "@/components/societies/phone"
import { EntryNoteField, LocationField } from "@/components/societies/location-field"
import { AllowancesEditor, ServicesEditor, setupErrors, setupFrom, setupInput, type Setup } from "@/components/societies/service-setup"
import { TowerBuilder } from "@/components/societies/tower-builder"
import type { TowerInput } from "@/components/societies/units"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { api, call } from "@/lib/api/client"
import { useLookups } from "@/lib/api/queries"
import type { CreateSociety } from "@/lib/api/types"
import { money } from "@/lib/format"
import { mapsViewUrl, pinLabel, type Pin } from "@/lib/geo"

const KINDS = ["lobby", "lift", "terrace", "parking", "garden", "office", "clubhouse", "pool", "gym", "corridor", "water_tank", "other"] as const
type Kind = (typeof KINDS)[number]
type Area = { name: string; kind: Kind; towerName: string }

const STEPS = ["Details", "Plan", "Services & prices", "Free uses & reserve", "Towers & flats", "Common areas", "Secretary", "Review"] as const
const S = { details: 0, plan: 1, services: 2, allowances: 3, towers: 4, areas: 5, secretary: 6, review: 7 } as const

const details = z.object({
  name: z.string().trim().min(2, "Enter the society’s name"),
  addressLine: z.string().trim().optional(),
  locality: z.string().trim().optional(),
  city: z.string().trim().min(2, "Enter the city"),
  state: z.string().trim().min(2, "Enter the state"),
  pincode: z.string().regex(/^[0-9]{6}$/, "6-digit pincode").or(z.literal("")),
  escalationPhone: z.string().refine((v) => !v || !!toE164(v), "Enter a 10-digit mobile"),
})
const plan = z.object({
  planId: z.string().min(1, "Pick a plan"),
  serviceAreaId: z.string().min(1, "Pick the service area workers come from"),
  billingDay: z.number().int().min(1).max(28),
  joinCode: z.string().regex(/^[A-Z0-9-]{4,24}$/, "4–24 letters, numbers or -").or(z.literal("")),
})
const secretary = z.object({
  fullName: z.string().trim().min(2, "Enter the secretary’s name"),
  phone: z.string().refine((v) => !!toE164(v), "Enter a 10-digit mobile"),
})

export function RegisterSociety() {
  const router = useRouter()
  const qc = useQueryClient()
  const { data: lk } = useLookups()
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [d, setD] = useState({ name: "", addressLine: "", locality: "", city: "Bengaluru", state: "Karnataka", pincode: "", escalationPhone: "" })
  const [pin, setPin] = useState<Pin | null>(null)
  const [entryNote, setEntryNote] = useState("")
  const [p, setP] = useState({ planId: "", serviceAreaId: "", billingDay: 1, joinCode: "" })
  const [towers, setTowers] = useState<TowerInput[]>([])
  const onTowers = useCallback((t: TowerInput[]) => setTowers(t), [])
  const [areas, setAreas] = useState<Area[]>([{ name: "Main lobby", kind: "lobby", towerName: "" }])
  const [sec, setSec] = useState({ fullName: "", phone: "", skip: false, towerName: "", flat: "" })
  const secTower = towers.find((t) => t.name === sec.towerName)
  const [activate, setActivate] = useState(true)
  const { data: catalog } = useQuery({ queryKey: ["admin", "service-catalog"], queryFn: () => call(api.GET("/v1/admin/service-catalog")), staleTime: 60_000 })
  const [edited, setSetup] = useState<Setup | null>(null)
  const setup = edited ?? (catalog ? setupFrom(catalog, { blank: true }) : null)

  const plans = (lk?.plans ?? []).filter((x) => x.isActive)
  const chosenPlan = plans.find((x) => x.id === p.planId)
  const chosenArea = lk?.serviceAreas.find((a) => a.id === p.serviceAreaId)
  const unitCount = towers.reduce((s, t) => s + t.units.length, 0)

  const validate = (i: number) => {
    if (i === S.services || i === S.allowances) {
      if (!catalog || !setup) return false
      const e = setupErrors(setup, catalog, i === S.services ? "services" : "allowances")
      setErrors(e)
      return !Object.keys(e).length
    }
    const r =
      i === S.details ? details.safeParse(d) : i === S.plan ? plan.safeParse(p) : i === S.secretary && !sec.skip ? secretary.safeParse(sec) : { success: true as const }
    if (i === S.areas && areas.some((a) => !a.name.trim())) {
      setErrors({ areas: "Give every common area a name, or remove it" })
      return false
    }
    setErrors(r.success ? {} : fieldErrors(r.error.issues))
    return r.success
  }
  const next = () => validate(step) && setStep((s) => Math.min(s + 1, STEPS.length - 1))

  const create = useMutation({
    mutationFn: () => {
      const body: CreateSociety = {
        name: d.name.trim(),
        addressLine: d.addressLine.trim() || undefined,
        locality: d.locality.trim() || undefined,
        city: d.city.trim(),
        state: d.state.trim(),
        pincode: d.pincode || undefined,
        latitude: pin?.latitude,
        longitude: pin?.longitude,
        entryNote: entryNote.trim() || undefined,
        escalationPhone: d.escalationPhone ? toE164(d.escalationPhone)! : undefined,
        planId: p.planId,
        serviceAreaId: p.serviceAreaId,
        billingDay: p.billingDay,
        joinCode: p.joinCode || undefined,
        activate,
        towers,
        commonAreas: areas.filter((a) => a.name.trim()).map((a) => ({ name: a.name.trim(), kind: a.kind, towerName: a.towerName || undefined, isActive: true })),
        secretary: sec.skip
          ? undefined
          : {
              fullName: sec.fullName.trim(),
              phone: toE164(sec.phone)!,
              flat: secTower && sec.flat ? { towerName: secTower.name, number: sec.flat } : undefined,
            },
        config: catalog && setup ? setupInput(setup, catalog) : undefined,
      }
      return call(api.POST("/v1/admin/societies", { body }))
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["admin"] })
      if (res.warnings.length) toast.warning(`Society created, but: ${res.warnings.join("; ")}`)
      else toast.success(`${d.name} registered`)
      router.push(`/societies/${res.id}?created=1`)
    },
    onError: (e) => toast.error(e.message),
  })

  const err = (k: string) => errors[k]

  return (
    <>
      <PageHeader title="Register a society" description="Set up the society, its flats and its secretary. Residents can join with the join code once you’re done." />

      <ol className="flex flex-wrap gap-x-2 gap-y-2 text-sm">
        {STEPS.map((s, i) => (
          <li key={s} className="flex items-center gap-2">
            <button
              type="button"
              disabled={i > step}
              onClick={() => i < step && setStep(i)}
              className={`flex items-center gap-2 rounded-full border px-3 py-1 transition-colors ${i === step ? "border-primary bg-primary text-primary-foreground" : i < step ? "hover:bg-muted" : "text-muted-foreground"}`}
            >
              <span className="flex size-4 items-center justify-center text-xs">{i < step ? <CheckIcon className="size-3.5" /> : i + 1}</span>
              {s}
            </button>
          </li>
        ))}
      </ol>

      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle>{STEPS[step]}</CardTitle>
          <CardDescription>
            {[
              "Where the society is and how workers get in. The name is what residents see.",
              "The plan fee, and which workers serve the society.",
              "The services this society opts for, and what each costs here. Prices start at the base price.",
              "Free services each resident gets every month, per group, and the reserve only the secretary books from. Type every number: nothing is filled in for you.",
              "Every flat residents can join. You can add more later.",
              "Places only the secretary books for (lobby, lifts, terrace…).",
              "The secretary approves residents and books common areas. They sign in with this phone number.",
              "Check everything before creating the society.",
            ][step]}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {step === S.details && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Society name" htmlFor="name" error={err("name")} className="sm:col-span-2">
                <Input id="name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="Prestige Lakeside Habitat" autoFocus />
              </Field>
              <Field label="Address" htmlFor="addr" className="sm:col-span-2">
                <Input id="addr" value={d.addressLine} onChange={(e) => setD({ ...d, addressLine: e.target.value })} placeholder="Varthur Main Road" />
              </Field>
              <Field label="Locality" htmlFor="loc">
                <Input id="loc" value={d.locality} onChange={(e) => setD({ ...d, locality: e.target.value })} placeholder="Whitefield" />
              </Field>
              <Field label="Pincode" htmlFor="pin" error={err("pincode")}>
                <Input id="pin" inputMode="numeric" maxLength={6} value={d.pincode} onChange={(e) => setD({ ...d, pincode: e.target.value.replace(/\D/g, "") })} />
              </Field>
              <Field label="City" htmlFor="city" error={err("city")}>
                <Input id="city" value={d.city} onChange={(e) => setD({ ...d, city: e.target.value })} />
              </Field>
              <Field label="State" htmlFor="state" error={err("state")}>
                <Input id="state" value={d.state} onChange={(e) => setD({ ...d, state: e.target.value })} />
              </Field>
              <div className="sm:col-span-2">
                <LocationField value={pin} onChange={setPin} />
              </div>
              <div className="sm:col-span-2">
                <EntryNoteField value={entryNote} onChange={setEntryNote} />
              </div>
              <Field label="Escalation phone (optional)" htmlFor="esc" error={err("escalationPhone")} hint="Society office or security desk ops can call" className="sm:col-span-2">
                <Input id="esc" inputMode="tel" value={d.escalationPhone} onChange={(e) => setD({ ...d, escalationPhone: e.target.value })} placeholder="98450 12345" />
              </Field>
            </div>
          )}

          {step === S.plan && (
            <div className="flex flex-col gap-5">
              <div className="grid gap-1.5">
                <Label>Plan</Label>
                <div className="grid gap-2 sm:grid-cols-3">
                  {plans.map((x) => (
                    <button
                      type="button"
                      key={x.id}
                      onClick={() => setP({ ...p, planId: x.id })}
                      className={`rounded-lg border p-3 text-left transition-colors hover:bg-muted/50 ${p.planId === x.id ? "border-primary ring-2 ring-primary/20" : ""}`}
                    >
                      <p className="text-sm font-medium">{x.name}</p>
                      <p className="mt-1 text-sm tabular">{money(x.fee)}<span className="text-xs text-muted-foreground"> / month</span></p>
                    </button>
                  ))}
                </div>
                {err("planId") && <p className="text-xs text-destructive">{err("planId")}</p>}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Service area" error={err("serviceAreaId")} hint="Only workers who serve this area get its jobs">
                  <SimpleSelect
                    value={p.serviceAreaId}
                    onChange={(v) => setP({ ...p, serviceAreaId: v })}
                    placeholder="Pick an area"
                    options={(lk?.serviceAreas ?? []).filter((a) => a.isActive).map((a) => ({ value: a.id, label: `${a.name}, ${a.city}` }))}
                  />
                </Field>
                <Field label="Billing day" hint="Day of the month the invoice is raised">
                  <SimpleSelect value={String(p.billingDay)} onChange={(v) => setP({ ...p, billingDay: Number(v) })} options={Array.from({ length: 28 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))} />
                </Field>
                <Field label="Join code (optional)" htmlFor="code" error={err("joinCode")} hint="Leave empty to generate one, e.g. PRESTIGELA-7K3Q" className="sm:col-span-2">
                  <Input id="code" value={p.joinCode} onChange={(e) => setP({ ...p, joinCode: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "") })} />
                </Field>
              </div>
            </div>
          )}

          {step === S.services && (catalog && setup ? <ServicesEditor cfg={catalog} value={setup} onChange={setSetup} errors={errors} /> : <p className="text-sm text-muted-foreground">Loading services…</p>)}

          {step === S.allowances && (catalog && setup ? <AllowancesEditor cfg={catalog} value={setup} onChange={setSetup} errors={errors} /> : <p className="text-sm text-muted-foreground">Loading…</p>)}

          {step === S.towers && <TowerBuilder onChange={onTowers} />}

          {step === S.areas && (
            <div className="flex flex-col gap-2">
              {areas.map((a, i) => (
                <div key={i} className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_10rem_10rem_2rem]">
                  <Input aria-label="Area name" className="col-span-2 sm:col-span-1" value={a.name} onChange={(e) => setAreas(areas.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} placeholder="e.g. Terrace" />
                  <SimpleSelect value={a.kind} onChange={(v) => setAreas(areas.map((x, k) => (k === i ? { ...x, kind: v as Kind } : x)))} options={KINDS.map((k) => ({ value: k, label: k.replace("_", " ").replace(/^./, (c) => c.toUpperCase()) }))} />
                  <SimpleSelect value={a.towerName} onChange={(v) => setAreas(areas.map((x, k) => (k === i ? { ...x, towerName: v } : x)))} allowClear="Whole society" options={towers.map((t) => ({ value: t.name, label: t.name }))} />
                  <Button variant="ghost" size="icon" aria-label="Remove area" onClick={() => setAreas(areas.filter((_, k) => k !== i))}>
                    <Trash2Icon />
                  </Button>
                </div>
              ))}
              {err("areas") && <p className="text-xs text-destructive">{err("areas")}</p>}
              <div className="flex flex-wrap gap-2 pt-1">
                <Button variant="outline" size="sm" onClick={() => setAreas([...areas, { name: "", kind: "other", towerName: "" }])}>
                  <PlusIcon /> Add area
                </Button>
                {(["terrace", "parking", "garden", "clubhouse", "gym", "water_tank"] as Kind[])
                  .filter((k) => !areas.some((a) => a.kind === k))
                  .map((k) => (
                    <Button key={k} variant="ghost" size="sm" onClick={() => setAreas([...areas, { name: k.replace("_", " ").replace(/^./, (c) => c.toUpperCase()), kind: k, towerName: "" }])}>
                      + {k.replace("_", " ")}
                    </Button>
                  ))}
              </div>
            </div>
          )}

          {step === S.secretary && (
            <div className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name" htmlFor="sname" error={err("fullName")}>
                  <Input id="sname" disabled={sec.skip} value={sec.fullName} onChange={(e) => setSec({ ...sec, fullName: e.target.value })} />
                </Field>
                <Field label="Mobile" htmlFor="sphone" error={err("phone")} hint="They sign in to the Secretary app with this number">
                  <Input id="sphone" inputMode="tel" disabled={sec.skip} value={sec.phone} onChange={(e) => setSec({ ...sec, phone: e.target.value })} placeholder="98450 12345" />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Lives in tower (optional)" hint="Their own flat, so they can book for it as “My flat”">
                  <SimpleSelect
                    value={sec.towerName}
                    onChange={(v) => setSec({ ...sec, towerName: v, flat: "" })}
                    allowClear="Not a resident here"
                    options={towers.map((t) => ({ value: t.name, label: t.name }))}
                  />
                </Field>
                <Field label="Flat">
                  <SimpleSelect
                    value={sec.flat}
                    onChange={(v) => setSec({ ...sec, flat: v })}
                    placeholder={secTower ? "Pick their flat" : "Pick a tower first"}
                    options={(secTower?.units ?? []).map((u) => ({ value: u.number, label: u.number }))}
                  />
                </Field>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={sec.skip} onCheckedChange={(v) => { setSec({ ...sec, skip: v }); setErrors({}) }} />
                Add the secretary later
              </label>
            </div>
          )}

          {step === S.review && (
            <div className="flex flex-col gap-4 text-sm">
              <dl className="grid gap-3 sm:grid-cols-2">
                <div><dt className="text-xs text-muted-foreground">Society</dt><dd className="font-medium">{d.name}</dd><dd className="text-muted-foreground">{[d.addressLine, d.locality, d.city, d.state, d.pincode].filter(Boolean).join(", ")}</dd></div>
                <div>
                  <dt className="text-xs text-muted-foreground">Location pin</dt>
                  <dd>{pin ? <a href={mapsViewUrl(pin)} target="_blank" rel="noreferrer" className="tabular text-primary underline-offset-4 hover:underline">{pinLabel(pin)}</a> : "Not set"}</dd>
                  {entryNote.trim() && <dd className="text-muted-foreground">{entryNote.trim()}</dd>}
                </div>
                <div><dt className="text-xs text-muted-foreground">Plan</dt><dd className="font-medium">{chosenPlan?.name}</dd><dd className="text-muted-foreground">{money(chosenPlan?.fee)} / month · bills on day {p.billingDay}</dd></div>
                <div>
                  <dt className="text-xs text-muted-foreground">Services</dt>
                  <dd>{catalog?.services.filter((c) => setup?.services.includes(c.categoryId)).map((c) => c.name).join(", ") || "None"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Free uses / month</dt>
                  <dd>{catalog?.allowances.map((a) => `${a.group.name} ${setup?.allowances[a.group.id] || 0}`).join(" · ")}</dd>
                  {catalog?.pools.map((p) => (
                    <dd key={p.group.id}>{p.group.name} {setup?.pools[p.group.id] || 0} / month, shared by the society</dd>
                  ))}
                  <dd className="text-muted-foreground">Society reserve {setup?.reserve || 0} visits / month</dd>
                </div>
                <div><dt className="text-xs text-muted-foreground">Workers from</dt><dd>{chosenArea ? `${chosenArea.name}, ${chosenArea.city}` : "—"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Join code</dt><dd>{p.joinCode || "Generated when created"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Flats</dt><dd>{towers.length} towers, {unitCount} flats</dd></div>
                <div><dt className="text-xs text-muted-foreground">Common areas</dt><dd>{areas.filter((a) => a.name.trim()).map((a) => a.name).join(", ") || "None"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Secretary</dt><dd>{sec.skip ? "Added later" : `${sec.fullName} · ${fmtPhone(toE164(sec.phone))}`}</dd>{!sec.skip && secTower && sec.flat && <dd className="text-muted-foreground">Lives in {sec.flat}, {secTower.name}</dd>}</div>
              </dl>
              {!pin && (
                <Alert><AlertDescription>No location pin. Workers will navigate by address, which can land on the wrong gate. You can add it later from the society page.</AlertDescription></Alert>
              )}
              {unitCount === 0 && (
                <Alert><AlertDescription>No flats yet. Residents can’t join until you add some from the society page.</AlertDescription></Alert>
              )}
              <label className="flex items-start gap-2">
                <Switch checked={activate} onCheckedChange={setActivate} className="mt-0.5" />
                <span>
                  Make the society active now
                  <span className="block text-xs text-muted-foreground">Leave off to keep it in onboarding while you finish setting up.</span>
                </span>
              </label>
            </div>
          )}
        </CardContent>
        <CardFooter className="flex justify-between gap-2">
          <Button variant="outline" onClick={() => (step ? setStep(step - 1) : router.push("/societies"))}>
            {step ? "Back" : "Cancel"}
          </Button>
          {step < STEPS.length - 1 ? (
            <Button onClick={next}>Continue</Button>
          ) : (
            <Button onClick={() => create.mutate()} disabled={create.isPending}>
              {create.isPending ? "Creating…" : "Create society"}
            </Button>
          )}
        </CardFooter>
      </Card>
    </>
  )
}
