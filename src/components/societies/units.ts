export type TowerPlan = { name: string; floors: number; perFloor: number; firstFloor: number }
export type NumberStyle = "prefixed" | "plain"
export type TowerInput = { name: string; units: { number: string; floor?: number }[] }

/** "Tower A" → "A", "Block 2" → "2", "Orchid" → "O". */
export function towerCode(name: string) {
  const last = name.trim().split(/\s+/).at(-1) ?? ""
  return (/^[A-Za-z0-9]{1,3}$/.test(last) ? last : last.charAt(0)).toUpperCase()
}

/** Flats for a tower: floor × flats-per-floor, numbered 101, 102 … or A-101, A-102 … */
export function generateUnits(t: TowerPlan, style: NumberStyle): TowerInput {
  const units: TowerInput["units"] = []
  for (let f = t.firstFloor; f < t.firstFloor + t.floors; f++) {
    for (let u = 1; u <= t.perFloor; u++) {
      const n = `${f === 0 ? "G" : f}${String(u).padStart(2, "0")}`
      units.push({ number: style === "prefixed" ? `${towerCode(t.name)}-${n}` : n, floor: f })
    }
  }
  return { name: t.name.trim(), units }
}

/** "Tower A, A-101, 1" per line (floor optional) → towers. Returns the bad line numbers too. */
export function parseUnitList(text: string): { towers: TowerInput[]; bad: number[] } {
  const map = new Map<string, TowerInput>()
  const bad: number[] = []
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return
    const [tower, number, floor] = line.split(/[,\t]/).map((s) => s.trim())
    if (!tower || !number || (floor && !/^-?\d+$/.test(floor))) return bad.push(i + 1)
    const t = map.get(tower) ?? { name: tower, units: [] }
    t.units.push({ number, ...(floor ? { floor: Number(floor) } : {}) })
    map.set(tower, t)
  })
  return { towers: [...map.values()], bad }
}
