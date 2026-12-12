"use client"

import { PlusIcon, Trash2Icon } from "lucide-react"
import { useEffect, useMemo, useState } from "react"

import { SimpleSelect } from "@/components/shared/form"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"

import { generateUnits, parseUnitList, type NumberStyle, type TowerInput, type TowerPlan } from "./units"

const nextName = (plans: TowerPlan[]) => `Tower ${String.fromCharCode(65 + plans.length)}`

/**
 * Towers and flats, either generated (towers × floors × flats per floor) or pasted as a list.
 * Calls `onChange` with the towers to create whenever anything changes.
 */
export function TowerBuilder({ onChange, initial }: { onChange: (towers: TowerInput[]) => void; initial?: { plans: TowerPlan[]; style: NumberStyle } }) {
  const [mode, setMode] = useState<"generate" | "paste">("generate")
  const [plans, setPlans] = useState<TowerPlan[]>(initial?.plans ?? [{ name: "Tower A", floors: 4, perFloor: 4, firstFloor: 1 }])
  const [style, setStyle] = useState<NumberStyle>(initial?.style ?? "prefixed")
  const [text, setText] = useState("")

  const generated = useMemo(() => plans.filter((p) => p.name.trim() && p.floors > 0 && p.perFloor > 0).map((p) => generateUnits(p, style)), [plans, style])
  const pasted = useMemo(() => parseUnitList(text), [text])
  const towers = mode === "generate" ? generated : pasted.towers
  const total = towers.reduce((s, t) => s + t.units.length, 0)

  useEffect(() => onChange(towers), [towers, onChange])

  const update = (i: number, patch: Partial<TowerPlan>) => setPlans((ps) => ps.map((p, k) => (k === i ? { ...p, ...patch } : p)))
  const num = (v: string, min: number, max: number) => Math.max(min, Math.min(max, Number(v) || 0))

  return (
    <Tabs value={mode} onValueChange={(v) => setMode(v as "generate" | "paste")}>
      <TabsList>
        <TabsTrigger value="generate">Generate</TabsTrigger>
        <TabsTrigger value="paste">Paste a list</TabsTrigger>
      </TabsList>

      <TabsContent value="generate" className="flex flex-col gap-3 pt-3">
        <div className="hidden grid-cols-[1fr_6rem_6rem_7rem_2rem] gap-2 px-1 text-xs text-muted-foreground sm:grid">
          <span>Tower</span><span>Floors</span><span>Flats / floor</span><span>Lowest floor</span><span />
        </div>
        {plans.map((p, i) => (
          <div key={i} className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_6rem_6rem_7rem_2rem]">
            <Input aria-label="Tower name" className="col-span-2 sm:col-span-1" value={p.name} onChange={(e) => update(i, { name: e.target.value })} />
            <Input aria-label="Floors" type="number" min={1} max={200} value={p.floors} onChange={(e) => update(i, { floors: num(e.target.value, 0, 200) })} />
            <Input aria-label="Flats per floor" type="number" min={1} max={50} value={p.perFloor} onChange={(e) => update(i, { perFloor: num(e.target.value, 0, 50) })} />
            <SimpleSelect value={String(p.firstFloor)} onChange={(v) => update(i, { firstFloor: Number(v) })} options={[{ value: "0", label: "Ground (G)" }, { value: "1", label: "1st" }]} />
            <Button variant="ghost" size="icon" aria-label="Remove tower" disabled={plans.length === 1} onClick={() => setPlans((ps) => ps.filter((_, k) => k !== i))}>
              <Trash2Icon />
            </Button>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => setPlans((ps) => [...ps, { ...(ps.at(-1) ?? { floors: 4, perFloor: 4, firstFloor: 1 }), name: nextName(ps) }])}>
            <PlusIcon /> Add tower
          </Button>
          <div className="flex items-center gap-2">
            <Label className="text-xs text-muted-foreground">Flat numbers</Label>
            <SimpleSelect value={style} onChange={(v) => setStyle(v as NumberStyle)} size="sm" className="w-36" options={[{ value: "prefixed", label: "A-101, A-102" }, { value: "plain", label: "101, 102" }]} />
          </div>
        </div>
      </TabsContent>

      <TabsContent value="paste" className="flex flex-col gap-2 pt-3">
        <Label htmlFor="unit-list">One flat per line: tower, flat number, floor (optional)</Label>
        <Textarea id="unit-list" rows={8} className="font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} placeholder={"Tower A, A-101, 1\nTower A, A-102, 1\nTower B, B-G01, 0"} />
        {pasted.bad.length > 0 && <p className="text-xs text-destructive">Couldn’t read line{pasted.bad.length > 1 ? "s" : ""} {pasted.bad.slice(0, 8).join(", ")}.</p>}
      </TabsContent>

      <div className="mt-3 rounded-lg border bg-muted/30 p-3">
        <p className="text-sm font-medium">
          {towers.length} tower{towers.length === 1 ? "" : "s"}, {total} flat{total === 1 ? "" : "s"}
        </p>
        <div className="mt-2 flex flex-col gap-1.5">
          {towers.slice(0, 6).map((t) => (
            <p key={t.name} className="truncate text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{t.name}:</span> {t.units.slice(0, 8).map((u) => u.number).join(", ")}
              {t.units.length > 8 ? ` … ${t.units.at(-1)?.number}` : ""}
            </p>
          ))}
        </div>
      </div>
    </Tabs>
  )
}
