"use client"

import { PlusIcon, Trash2Icon, Undo2Icon } from "lucide-react"
import { useState } from "react"

import { Field } from "@/components/shared/form"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import type { SocietyConfig, SocietyConfigInput } from "@/lib/api/types"
import { money } from "@/lib/format"

/**
 * v3 society setup typed by ops: services opted, per-society prices, free uses per resident (per-resident groups),
 * and one monthly pool for the whole society per shared group (Carpentry, mason & more; Society services, secretary only).
 * Numbers are never defaulted: free uses and pools start empty and must be typed. Prices start at the base price.
 */
export type Setup = {
  services: string[]
  prices: Record<string, string>
  allowances: Record<string, string>
  pools: Record<string, string>
  /** Sub-services taken away from this society (shared ones are hidden here only). */
  removed: string[]
  /** Names of the society's own sub-services, as edited. */
  names: Record<string, string>
  /** Sub-services added here, not saved yet. */
  added: NewItem[]
}

export type NewItem = { key: string; categoryId: string; name: string; price: string; minutes: string }

const UNIT: Record<string, string> = { visit: "visits", worker_day: "worker-days" }

export function setupFrom(cfg: SocietyConfig, { blank }: { blank: boolean }): Setup {
  const prices: Record<string, string> = {}
  for (const s of cfg.services) for (const i of s.items) prices[i.serviceItemId] = String(i.price)
  return {
    services: cfg.services.filter((s) => s.enabled).map((s) => s.categoryId),
    prices,
    allowances: Object.fromEntries(cfg.allowances.map((a) => [a.group.id, blank || !a.set ? "" : String(a.monthly)])),
    pools: Object.fromEntries(cfg.pools.map((p) => [p.group.id, blank || !p.set ? "" : String(p.monthly)])),
    removed: cfg.services.flatMap((s) => s.items.filter((i) => i.removed).map((i) => i.serviceItemId)),
    names: Object.fromEntries(cfg.services.flatMap((s) => s.items.filter((i) => i.owned).map((i) => [i.serviceItemId, i.name]))),
    added: [],
  }
}

const wholeNumber = (v: string) => /^\d+$/.test(v.trim())
const amount = (v: string) => /^\d+(\.\d{1,2})?$/.test(v.trim())

export function setupErrors(s: Setup, cfg: SocietyConfig, part: "services" | "allowances" | "all" = "all") {
  const e: Record<string, string> = {}
  if (part !== "allowances") {
    if (!s.services.length) e.services = "Pick at least one service the society opts for"
    for (const c of cfg.services.filter((c) => s.services.includes(c.categoryId))) {
      const live = c.items.filter((i) => !s.removed.includes(i.serviceItemId))
      for (const i of live) {
        if (!amount(s.prices[i.serviceItemId] ?? "")) e[`price.${i.serviceItemId}`] = "Enter a price"
        if (i.owned && !(s.names[i.serviceItemId] ?? "").trim()) e[`name.${i.serviceItemId}`] = "Give it a name"
      }
      const added = s.added.filter((a) => a.categoryId === c.categoryId)
      for (const a of added) {
        if (!a.name.trim()) e[`name.${a.key}`] = "Give it a name"
        if (!amount(a.price)) e[`price.${a.key}`] = "Enter a price"
        if (a.minutes.trim() && !(wholeNumber(a.minutes) && Number(a.minutes) > 0)) e[`minutes.${a.key}`] = "Minutes, more than 0"
      }
      if (!live.length && !added.length) e[`items.${c.categoryId}`] = "Keep at least one sub-service, or switch the service off"
    }
  }
  if (part !== "services") {
    for (const a of cfg.allowances) if (!wholeNumber(s.allowances[a.group.id] ?? "")) e[`allowance.${a.group.id}`] = "Type a number (0 for none)"
    for (const p of cfg.pools) if (!wholeNumber(s.pools[p.group.id] ?? "")) e[`pool.${p.group.id}`] = "Type a number (0 for none)"
  }
  return e
}

/** Payload for the configure RPC. `since` limits prices to the ones that changed (society detail edits). */
export function setupInput(s: Setup, cfg: SocietyConfig, since?: Setup): SocietyConfigInput {
  const enabled = cfg.services.filter((c) => s.services.includes(c.categoryId))
  const live = enabled.flatMap((c) => c.items).filter((i) => !s.removed.includes(i.serviceItemId))
  const changed = (i: (typeof live)[number]) =>
    !since || since.prices[i.serviceItemId] !== s.prices[i.serviceItemId] || !i.priceSet
  const prices = live
    .filter((i) => !i.owned && changed(i))
    .map((i) => ({ serviceItemId: i.serviceItemId, price: Number(s.prices[i.serviceItemId]) }))
  // the society's own: edited ones (name or price) and new ones
  const items = [
    ...live
      .filter((i) => i.owned && (changed(i) || since?.names[i.serviceItemId] !== s.names[i.serviceItemId] || since.removed.includes(i.serviceItemId)))
      .map((i) => ({ id: i.serviceItemId, categoryId: categoryOf(cfg, i.serviceItemId), name: s.names[i.serviceItemId].trim(), price: Number(s.prices[i.serviceItemId]), estMinutes: i.estMinutes })),
    ...s.added
      .filter((a) => s.services.includes(a.categoryId))
      .map((a) => ({ categoryId: a.categoryId, name: a.name.trim(), price: Number(a.price), estMinutes: a.minutes.trim() ? Number(a.minutes) : null })),
  ]
  const wasRemoved = new Set(cfg.services.flatMap((c) => c.items.filter((i) => i.removed).map((i) => i.serviceItemId)))
  return {
    services: s.services,
    prices,
    items,
    removedItemIds: s.removed.filter((id) => !wasRemoved.has(id)),
    restoredItemIds: [...wasRemoved].filter((id) => !s.removed.includes(id)),
    allowances: cfg.allowances.map((a) => ({ groupId: a.group.id, monthly: Number(s.allowances[a.group.id]) })),
    pools: cfg.pools.map((p) => ({ groupId: p.group.id, monthly: Number(s.pools[p.group.id]) })),
  }
}

const categoryOf = (cfg: SocietyConfig, itemId: string) =>
  cfg.services.find((c) => c.items.some((i) => i.serviceItemId === itemId))!.categoryId

/** Free uses (per resident) and shared pools (whole society). */
export function AllowancesEditor({ cfg, value, onChange, errors }: { cfg: SocietyConfig; value: Setup; onChange: (s: Setup) => void; errors: Record<string, string> }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {cfg.pools.map((p) => (
        <Field
          key={p.group.id}
          label={`${p.group.name}${p.group.kind === "common_area" ? " (secretary only)" : ""}: shared pool / month`}
          htmlFor={`pool-${p.group.id}`}
          error={errors[`pool.${p.group.id}`]}
          hint={`One number for the whole society, in ${UNIT[p.group.countingUnit] ?? p.group.countingUnit}. ${p.group.kind === "common_area" ? "Lift, generator, sump, watchman and other common areas: only the secretary books it; it can also cover a resident who asks" : "Residents ask the secretary to book from it"}${p.scheduled ? ` · ${p.scheduled.monthly} from ${p.scheduled.effectiveFrom}` : ""}`}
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
                    {on && <SubServices category={c} value={value} onChange={onChange} errors={errors} />}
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

type Category = SocietyConfig["services"][number]
let newKey = 0

/** One service's sub-services: price each, remove (with undo), rename the society's own, add new ones. */
function SubServices({ category: c, value, onChange, errors }: { category: Category; value: Setup; onChange: (s: Setup) => void; errors: Record<string, string> }) {
  const [draft, setDraft] = useState<NewItem | null>(null)
  const added = value.added.filter((a) => a.categoryId === c.categoryId)
  const setRemoved = (id: string, off: boolean) =>
    onChange({ ...value, removed: off ? [...value.removed, id] : value.removed.filter((x) => x !== id) })
  const setAdded = (key: string, patch: Partial<NewItem> | null) =>
    onChange({
      ...value,
      added: patch ? value.added.map((a) => (a.key === key ? { ...a, ...patch } : a)) : value.added.filter((a) => a.key !== key),
    })
  const digits = (v: string) => v.replace(/[^\d.]/g, "")
  return (
    <div className="mt-2 flex flex-col gap-2 pl-6">
      {errors[`items.${c.categoryId}`] && <p className="text-xs text-destructive">{errors[`items.${c.categoryId}`]}</p>}
      <div className="grid gap-2 sm:grid-cols-2">
        {c.items.map((i) => {
          const off = value.removed.includes(i.serviceItemId)
          const err = errors[`price.${i.serviceItemId}`] ?? errors[`name.${i.serviceItemId}`]
          if (off)
            return (
              <div key={i.serviceItemId} className="flex items-center justify-between gap-2 rounded-md border border-dashed px-2 py-1.5 text-xs text-muted-foreground">
                <span className="truncate line-through">{value.names[i.serviceItemId] ?? i.name}</span>
                <Button type="button" size="xs" variant="ghost" onClick={() => setRemoved(i.serviceItemId, false)}>
                  <Undo2Icon /> Undo
                </Button>
              </div>
            )
          return (
            <div key={i.serviceItemId} className="flex flex-col gap-1 text-xs">
              <span className="flex items-center justify-between gap-2 text-muted-foreground">
                {i.owned ? (
                  <Input
                    aria-label="Sub-service name"
                    className="h-7 text-xs"
                    value={value.names[i.serviceItemId] ?? ""}
                    onChange={(e) => onChange({ ...value, names: { ...value.names, [i.serviceItemId]: e.target.value } })}
                  />
                ) : (
                  <span className="truncate">{i.name}</span>
                )}
                <span className="shrink-0 tabular">{i.owned ? "only here" : `base ${money(i.basePrice)}`}</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="text-muted-foreground">₹</span>
                <Input
                  aria-label={`${i.name} price`}
                  aria-invalid={!!errors[`price.${i.serviceItemId}`]}
                  inputMode="decimal"
                  className="h-8"
                  value={value.prices[i.serviceItemId] ?? ""}
                  onChange={(e) => onChange({ ...value, prices: { ...value.prices, [i.serviceItemId]: digits(e.target.value) } })}
                />
                <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove ${i.name}`} onClick={() => setRemoved(i.serviceItemId, true)}>
                  <Trash2Icon />
                </Button>
              </span>
              {i.scheduled && <span className="text-muted-foreground">{money(i.scheduled.price)} from {i.scheduled.effectiveFrom}</span>}
              {err && <span className="text-destructive">{err}</span>}
            </div>
          )
        })}
        {added.map((a) => {
          const err = errors[`name.${a.key}`] ?? errors[`price.${a.key}`] ?? errors[`minutes.${a.key}`]
          return (
            <div key={a.key} className="flex flex-col gap-1 text-xs">
              <span className="flex items-center justify-between gap-2 text-muted-foreground">
                <Input aria-label="New sub-service name" className="h-7 text-xs" value={a.name} onChange={(e) => setAdded(a.key, { name: e.target.value })} />
                <span className="shrink-0">new</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="text-muted-foreground">₹</span>
                <Input aria-label="Price" inputMode="decimal" className="h-8" value={a.price} onChange={(e) => setAdded(a.key, { price: digits(e.target.value) })} />
                <Input aria-label="Minutes" inputMode="numeric" placeholder="mins" className="h-8 w-16" value={a.minutes} onChange={(e) => setAdded(a.key, { minutes: e.target.value.replace(/\D/g, "") })} />
                <Button type="button" size="icon-sm" variant="ghost" aria-label="Discard" onClick={() => setAdded(a.key, null)}>
                  <Trash2Icon />
                </Button>
              </span>
              {err && <span className="text-destructive">{err}</span>}
            </div>
          )
        })}
      </div>
      {draft ? (
        <form
          className="flex flex-wrap items-center gap-1 text-xs"
          onSubmit={(e) => {
            e.preventDefault()
            if (!draft.name.trim()) return
            onChange({ ...value, added: [...value.added, draft] })
            setDraft(null)
          }}
        >
          <Input autoFocus aria-label="Sub-service name" placeholder="e.g. Geyser descaling" className="h-8 min-w-40 flex-1" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <span className="text-muted-foreground">₹</span>
          <Input aria-label="Price" inputMode="decimal" placeholder="price" className="h-8 w-20" value={draft.price} onChange={(e) => setDraft({ ...draft, price: digits(e.target.value) })} />
          <Input aria-label="Minutes" inputMode="numeric" placeholder="mins" className="h-8 w-16" value={draft.minutes} onChange={(e) => setDraft({ ...draft, minutes: e.target.value.replace(/\D/g, "") })} />
          <Button type="submit" size="sm" disabled={!draft.name.trim()}>Add</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setDraft(null)}>Cancel</Button>
        </form>
      ) : (
        <Button
          type="button"
          size="xs"
          variant="ghost"
          className="self-start"
          onClick={() => setDraft({ key: `new-${++newKey}`, categoryId: c.categoryId, name: "", price: "", minutes: "" })}
        >
          <PlusIcon /> Add sub-service
        </Button>
      )}
    </div>
  )
}
