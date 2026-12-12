"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { PencilIcon, PlusIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Field, SimpleSelect } from "@/components/shared/form"
import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { api, call } from "@/lib/api/client"
import type { paths } from "@/lib/api/schema"
import { money } from "@/lib/format"

type Category = paths["/v1/admin/catalog"]["get"]["responses"]["200"]["content"]["application/json"][number]
type Item = Category["items"][number]
type Targets = Item["allowedTargets"]

const TARGETS: { value: Targets; label: string }[] = [
  { value: "both", label: "Flats and common areas" },
  { value: "unit", label: "Flats only" },
  { value: "common_area", label: "Common areas only" },
]

type ItemDraft = { id?: string; category: Category; name: string; price: string; minutes: string; targets: Targets; isActive: boolean }
type CategoryDraft = { id?: string; name: string; groupId: string; tagline: string; targets: Targets; isActive: boolean }

/** Problems with a draft, keyed by field; empty when it can be saved. */
function itemProblems(d: ItemDraft) {
  const p: Partial<Record<"name" | "price" | "minutes", string>> = {}
  if (d.name.trim().length < 2) p.name = "Give it a name residents will recognise."
  if (d.price === "" || Number.isNaN(Number(d.price))) p.price = "Enter the base price in ₹ (0 for free)."
  if (d.minutes !== "" && !(Number(d.minutes) > 0)) p.minutes = "Leave empty, or enter minutes above 0."
  return p
}

function categoryProblems(d: CategoryDraft) {
  const p: Partial<Record<"name" | "groupId", string>> = {}
  if (d.name.trim().length < 2) p.name = "Give the service a name."
  if (!d.groupId) p.groupId = "Pick the group its free uses count against."
  return p
}

function useCatalogSave<T>(fn: (v: T) => Promise<unknown>, msg: string, done: () => void) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      toast.success(msg)
      qc.invalidateQueries({ queryKey: ["admin"] })
      qc.invalidateQueries({ queryKey: ["catalog"] })
      done()
    },
    onError: (e) => toast.error(e.message),
  })
}

function ItemDialog({ draft, onClose }: { draft: ItemDraft; onClose: () => void }) {
  const [d, setD] = useState(draft)
  const [tried, setTried] = useState(false)
  const problems = itemProblems(d)
  const save = useCatalogSave(
    () => {
      const body = {
        categoryId: d.category.id,
        name: d.name.trim(),
        basePrice: Number(d.price),
        estMinutes: d.minutes === "" ? null : Number(d.minutes),
        allowedTargets: d.targets,
        isActive: d.isActive,
      }
      return d.id
        ? call(api.PATCH("/v1/admin/service-items/{id}", { params: { path: { id: d.id } }, body }))
        : call(api.POST("/v1/admin/service-items", { body }))
    },
    d.id ? "Sub-service saved" : "Sub-service added",
    onClose,
  )
  const err = (k: keyof typeof problems) => (tried ? problems[k] : undefined)
  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{d.id ? "Edit sub-service" : `Add a sub-service to ${d.category.name}`}</DialogTitle>
        <DialogDescription>
          {d.id
            ? "Base price changes apply to societies that haven’t set their own price."
            : "It shows in every society that offers this service, at the base price, until the society sets its own."}
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-3">
        <Field label="Name" htmlFor="item-name" error={err("name")}>
          <Input id="item-name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="Geyser installation" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Base price (₹)" htmlFor="item-price" error={err("price")}>
            <Input id="item-price" inputMode="decimal" value={d.price} onChange={(e) => setD({ ...d, price: e.target.value.replace(/[^\d.]/g, "") })} />
          </Field>
          <Field label="Usual time (minutes)" htmlFor="item-minutes" error={err("minutes")} hint="Optional">
            <Input id="item-minutes" inputMode="numeric" value={d.minutes} onChange={(e) => setD({ ...d, minutes: e.target.value.replace(/\D/g, "") })} />
          </Field>
        </div>
        <Field label="For" htmlFor="item-targets">
          <SimpleSelect id="item-targets" value={d.targets} onChange={(v) => setD({ ...d, targets: v as Targets })} options={TARGETS} />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={d.isActive} onCheckedChange={(v) => setD({ ...d, isActive: v })} /> Offered (switch off to hide it everywhere)
        </label>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button
          disabled={save.isPending}
          onClick={() => {
            setTried(true)
            if (!Object.keys(problems).length) save.mutate(undefined)
          }}
        >
          {save.isPending ? "Saving…" : "Save"}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

function CategoryDialog({ draft, groups, onClose }: { draft: CategoryDraft; groups: { id: string; name: string }[]; onClose: () => void }) {
  const [d, setD] = useState(draft)
  const [tried, setTried] = useState(false)
  const problems = categoryProblems(d)
  const save = useCatalogSave(
    () => {
      const body = { name: d.name.trim(), groupId: d.groupId, tagline: d.tagline.trim() || null, allowedTargets: d.targets, isActive: d.isActive }
      return d.id
        ? call(api.PATCH("/v1/admin/service-categories/{id}", { params: { path: { id: d.id } }, body }))
        : call(api.POST("/v1/admin/service-categories", { body }))
    },
    d.id ? "Service saved" : "Service added",
    onClose,
  )
  const err = (k: keyof typeof problems) => (tried ? problems[k] : undefined)
  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{d.id ? "Edit service" : "Add a service"}</DialogTitle>
        <DialogDescription>Societies switch a new service on from their Setup tab. Add its sub-services and prices next.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-3">
        <Field label="Name" htmlFor="cat-name" error={err("name")}>
          <Input id="cat-name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="Painting" />
        </Field>
        <Field label="Group" htmlFor="cat-group" error={err("groupId")} hint="Its free uses count against this group">
          <SimpleSelect id="cat-group" value={d.groupId} onChange={(v) => setD({ ...d, groupId: v })} options={groups.map((g) => ({ value: g.id, label: g.name }))} placeholder="Pick a group…" />
        </Field>
        <Field label="Short line" htmlFor="cat-tagline" hint="Optional, shown under the name">
          <Input id="cat-tagline" value={d.tagline} onChange={(e) => setD({ ...d, tagline: e.target.value })} placeholder="Walls, doors and grills" />
        </Field>
        <Field label="For" htmlFor="cat-targets">
          <SimpleSelect id="cat-targets" value={d.targets} onChange={(v) => setD({ ...d, targets: v as Targets })} options={TARGETS} />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={d.isActive} onCheckedChange={(v) => setD({ ...d, isActive: v })} /> Offered
        </label>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button
          disabled={save.isPending}
          onClick={() => {
            setTried(true)
            if (!Object.keys(problems).length) save.mutate(undefined)
          }}
        >
          {save.isPending ? "Saving…" : "Save"}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

/** Settings → Catalog: every service and sub-service with its base price; add, edit and switch off. */
export function CatalogEditor({ groups }: { groups: { id: string; name: string }[] }) {
  const { data, isLoading } = useQuery({ queryKey: ["admin", "catalog"], queryFn: () => call(api.GET("/v1/admin/catalog")) })
  const [item, setItem] = useState<ItemDraft | null>(null)
  const [category, setCategory] = useState<CategoryDraft | null>(null)

  const editItem = (c: Category, i?: Item) =>
    setItem({
      id: i?.id,
      category: c,
      name: i?.name ?? "",
      price: i ? String(i.basePrice) : "",
      minutes: i?.estMinutes != null ? String(i.estMinutes) : "",
      targets: i?.allowedTargets ?? c.allowedTargets,
      isActive: i?.isActive ?? true,
    })
  const editCategory = (c?: Category) =>
    setCategory({
      id: c?.id,
      name: c?.name ?? "",
      groupId: c?.group?.id ?? "",
      tagline: c?.tagline ?? "",
      targets: c?.allowedTargets ?? "both",
      isActive: c?.isActive ?? true,
    })

  return (
    <>
      <div className="flex items-end justify-between gap-2">
        <div>
          <h2 className="font-semibold">Catalog</h2>
          <p className="text-sm text-muted-foreground">Services, sub-services and base prices. Each society’s own prices are set on its page.</p>
        </div>
        <Button size="sm" onClick={() => editCategory()}><PlusIcon /> Add service</Button>
      </div>
      {isLoading && <Skeleton className="h-40 w-full" />}
      {data?.map((c) => (
        <Card key={c.id} size="sm" className={c.isActive ? undefined : "opacity-70"}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {c.name} {!c.isActive && <StatusBadge tone="neutral">Off</StatusBadge>}
              <Button variant="ghost" size="icon-sm" className="ml-auto" aria-label={`Edit ${c.name}`} onClick={() => editCategory(c)}><PencilIcon /></Button>
            </CardTitle>
            <CardDescription>{[c.group?.name ?? "No group", c.tagline, TARGETS.find((t) => t.value === c.allowedTargets)?.label].filter(Boolean).join(" · ")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col text-sm">
            <div className="flex flex-col divide-y">
              {c.items.map((i) => (
                <div key={i.id} className={`flex items-center gap-2 py-1.5 ${i.isActive ? "" : "text-muted-foreground"}`}>
                  <span className="flex-1">{i.name}</span>
                  {!i.isActive && <StatusBadge tone="neutral">Off</StatusBadge>}
                  {i.estMinutes != null && <span className="w-16 text-right text-xs text-muted-foreground tabular">{i.estMinutes} min</span>}
                  <span className="w-20 text-right tabular">{money(i.basePrice)}</span>
                  <Button variant="ghost" size="icon-sm" aria-label={`Edit ${i.name}`} onClick={() => editItem(c, i)}><PencilIcon /></Button>
                </div>
              ))}
              {!c.items.length && <p className="py-1.5 text-muted-foreground">No sub-services yet.</p>}
            </div>
            <Button variant="ghost" size="sm" className="mt-1 self-start" onClick={() => editItem(c)}><PlusIcon /> Add sub-service</Button>
          </CardContent>
        </Card>
      ))}
      <Dialog open={!!item} onOpenChange={(o) => !o && setItem(null)}>
        {item && <ItemDialog key={item.id ?? `new-${item.category.id}`} draft={item} onClose={() => setItem(null)} />}
      </Dialog>
      <Dialog open={!!category} onOpenChange={(o) => !o && setCategory(null)}>
        {category && <CategoryDialog key={category.id ?? "new"} draft={category} groups={groups} onClose={() => setCategory(null)} />}
      </Dialog>
    </>
  )
}
