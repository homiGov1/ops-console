"use client"

import { Field } from "@/components/shared/form"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import type { SocietyConfig, SocietyConfigInput } from "@/lib/api/types"
import { money } from "@/lib/format"

/**
 * v3 society setup typed by ops: services opted, per-society prices, free uses per resident (per-resident groups),
 * one monthly pool for the whole society (shared groups), and the reserve.
 * Numbers are never defaulted: free uses, pools and reserve start empty and must be typed. Prices start at the base price.
 */
export type Setup = {
  services: string[]
  prices: Record<string, string>
  allowances: Record<string, string>
  pools: Record<string, string>
  reserve: string
}

const UNIT: Record<string, string> = { visit: "visits", worker_day: "worker-days" }

export function setupFrom(cfg: SocietyConfig, { blank }: { blank: boolean }): Setup {
  const prices: Record<string, string> = {}
  for (const s of cfg.services) for (const i of s.items) prices[i.serviceItemId] = String(i.price)
  return {
    services: cfg.services.filter((s) => s.enabled).map((s) => s.categoryId),
    prices,
    allowances: Object.fromEntries(cfg.allowances.map((a) => [a.group.id, blank || !a.set ? "" : String(a.monthly)])),
    pools: Object.fromEntries(cfg.pools.map((p) => [p.group.id, blank || !p.set ? "" : String(p.monthly)])),
    reserve: blank ? "" : String(cfg.reservePool),
  }
}

const wholeNumber = (v: string) => /^\d+$/.test(v.trim())
const amount = (v: string) => /^\d+(\.\d{1,2})?$/.test(v.trim())

export function setupErrors(s: Setup, cfg: SocietyConfig, part: "services" | "allowances" | "all" = "all") {
  const e: Record<string, string> = {}
  if (part !== "allowances") {
    if (!s.services.length) e.services = "Pick at least one service the society opts for"
    for (const c of cfg.services.filter((c) => s.services.includes(c.categoryId)))
      for (const i of c.items) if (!amount(s.prices[i.serviceItemId] ?? "")) e[`price.${i.serviceItemId}`] = "Enter a price"
  }
  if (part !== "services") {
    for (const a of cfg.allowances) if (!wholeNumber(s.allowances[a.group.id] ?? "")) e[`allowance.${a.group.id}`] = "Type a number (0 for none)"
    for (const p of cfg.pools) if (!wholeNumber(s.pools[p.group.id] ?? "")) e[`pool.${p.group.id}`] = "Type a number (0 for none)"
    if (!wholeNumber(s.reserve)) e.reserve = "Type a number (0 for none)"
  }
  return e
}

/** Payload for the configure RPC. `since` limits prices to the ones that changed (society detail edits). */
export function setupInput(s: Setup, cfg: SocietyConfig, since?: Setup): SocietyConfigInput {
  const enabled = cfg.services.filter((c) => s.services.includes(c.categoryId))
  const prices = enabled
    .flatMap((c) => c.items)
    .filter((i) => !since || since.prices[i.serviceItemId] !== s.prices[i.serviceItemId] || !i.priceSet)
    .map((i) => ({ serviceItemId: i.serviceItemId, price: Number(s.prices[i.serviceItemId]) }))
  return {
    services: s.services,
    prices,
    allowances: cfg.allowances.map((a) => ({ groupId: a.group.id, monthly: Number(s.allowances[a.group.id]) })),
    pools: cfg.pools.map((p) => ({ groupId: p.group.id, monthly: Number(s.pools[p.group.id]) })),
    reservePool: Number(s.reserve),
  }
}

/** Free uses (per resident), shared pools (whole society) and the reserve. */
export function AllowancesEditor({ cfg, value, onChange, errors }: { cfg: SocietyConfig; value: Setup; onChange: (s: Setup) => void; errors: Record<string, string> }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {cfg.pools.map((p) => (
        <Field
          key={p.group.id}
          label={`${p.group.name}: shared pool / month`}
          htmlFor={`pool-${p.group.id}`}
          error={errors[`pool.${p.group.id}`]}
          hint={`One number for the whole society, in ${UNIT[p.group.countingUnit] ?? p.group.countingUnit}. Residents ask the secretary to book from it${p.scheduled ? ` · ${p.scheduled.monthly} from ${p.scheduled.effectiveFrom}` : ""}`}
        >
          <Input
            id={`pool-${p.group.id}`}
            inputMode="numeric"
            value={value.pools[p.group.id] ?? ""}
            onChange={(e) => onChange({ ...value, pools: { ...value.pools, [p.group.id]: e.target.value.replace(/\D/g, "") } })}
          />
        </Field>
      ))}
      {cfg.allowances.map((a) => (
        <Field
          key={a.group.id}
          label={`${a.group.name}: free per resident / month`}
          htmlFor={`al-${a.group.id}`}
          error={errors[`allowance.${a.group.id}`]}
          hint={`Counted in ${UNIT[a.group.countingUnit] ?? a.group.countingUnit}${a.scheduled ? ` · ${a.scheduled.monthly} from ${a.scheduled.effectiveFrom}` : ""}`}
        >
          <Input
            id={`al-${a.group.id}`}
            inputMode="numeric"
            value={value.allowances[a.group.id] ?? ""}
            onChange={(e) => onChange({ ...value, allowances: { ...value.allowances, [a.group.id]: e.target.value.replace(/\D/g, "") } })}
          />
        </Field>
      ))}
      <Field label="Society reserve: visits / month" htmlFor="reserve" error={errors.reserve} hint="Only the secretary books from it, for a resident who asks, or for common areas" className="sm:col-span-2">
        <Input id="reserve" inputMode="numeric" className="sm:max-w-[12rem]" value={value.reserve} onChange={(e) => onChange({ ...value, reserve: e.target.value.replace(/\D/g, "") })} />
      </Field>
    </div>
  )
}

export function ServicesEditor({ cfg, value, onChange, errors }: { cfg: SocietyConfig; value: Setup; onChange: (s: Setup) => void; errors: Record<string, string> }) {
  const toggle = (id: string, on: boolean) =>
    onChange({ ...value, services: on ? [...value.services, id] : value.services.filter((x) => x !== id) })
  return (
    <div className="flex flex-col gap-6">
      {errors.services && <p className="text-xs text-destructive">{errors.services}</p>}
      {cfg.groups.map((g) => {
        const cats = cfg.services.filter((c) => c.groupId === g.id)
        if (!cats.length) return null
        const all = cats.every((c) => value.services.includes(c.categoryId))
        return (
          <section key={g.id} className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium">{g.name}</h3>
              <button
                type="button"
                className="text-xs text-primary underline-offset-4 hover:underline"
                onClick={() =>
                  onChange({
                    ...value,
                    services: all
                      ? value.services.filter((x) => !cats.some((c) => c.categoryId === x))
                      : [...new Set([...value.services, ...cats.map((c) => c.categoryId)])],
                  })
                }
              >
                {all ? "Clear all" : "Select all"}
              </button>
            </div>
            <div className="divide-y rounded-lg border">
              {cats.map((c) => {
                const on = value.services.includes(c.categoryId)
                return (
                  <div key={c.categoryId} className="p-3">
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox checked={on} onCheckedChange={(v) => toggle(c.categoryId, !!v)} />
                      {c.name}
                    </label>
                    {on && (
                      <div className="mt-2 grid gap-2 pl-6 sm:grid-cols-2">
                        {c.items.map((i) => {
                          const err = errors[`price.${i.serviceItemId}`]
                          return (
                            <label key={i.serviceItemId} className="flex flex-col gap-1 text-xs">
                              <span className="flex justify-between gap-2 text-muted-foreground">
                                <span className="truncate">{i.name}</span>
                                <span className="tabular">base {money(i.basePrice)}</span>
                              </span>
                              <span className="flex items-center gap-1">
                                <span className="text-muted-foreground">₹</span>
                                <Input
                                  aria-label={`${i.name} price`}
                                  aria-invalid={!!err}
                                  inputMode="decimal"
                                  className="h-8"
                                  value={value.prices[i.serviceItemId] ?? ""}
                                  onChange={(e) => onChange({ ...value, prices: { ...value.prices, [i.serviceItemId]: e.target.value.replace(/[^\d.]/g, "") } })}
                                />
                              </span>
                              {i.scheduled && <span className="text-muted-foreground">{money(i.scheduled.price)} from {i.scheduled.effectiveFrom}</span>}
                              {err && <span className="text-destructive">{err}</span>}
                            </label>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}
