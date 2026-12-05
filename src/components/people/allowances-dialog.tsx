"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { api, call } from "@/lib/api/client"
import type { ResidentAllowance } from "@/lib/api/types"

const UNIT: Record<string, string> = { visit: "visits", worker_day: "worker-days" }

/** A resident's free uses per group: society default, their own number (override) and this month's use. */
export function AllowancesDialog({ resident, onClose }: { resident: { id: string; name: string | null } | null; onClose: () => void }) {
  const id = resident?.id
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "resident-allowances", id],
    queryFn: () => call(api.GET("/v1/admin/residents/{id}/allowances", { params: { path: { id: id! } } })),
    enabled: !!id,
  })
  return (
    <Dialog open={!!resident} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Free uses · {resident?.name ?? "Resident"}</DialogTitle>
          <DialogDescription>Give this resident their own monthly number for a group. It applies to this month straight away; free uses already used still count.</DialogDescription>
        </DialogHeader>
        {isLoading || !data ? <Skeleton className="h-32 w-full" /> : <div className="flex flex-col divide-y">{data.map((a) => <Row key={a.group.id} residentId={id!} a={a} />)}</div>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Row({ residentId, a }: { residentId: string; a: ResidentAllowance }) {
  const qc = useQueryClient()
  const [value, setValue] = useState(a.override ? String(a.override.monthly) : "")
  const [note, setNote] = useState(a.override?.note ?? "")
  const save = useMutation({
    mutationFn: (monthly: number | null) =>
      call(api.PUT("/v1/admin/residents/{id}/allowances", { params: { path: { id: residentId } }, body: { groupId: a.group.id, monthly, note: note.trim() || undefined } })),
    onSuccess: (rows, monthly) => {
      qc.setQueryData(["admin", "resident-allowances", residentId], rows)
      qc.invalidateQueries({ queryKey: ["admin", "society-config"] })
      if (monthly === null) setValue("")
      toast.success(monthly === null ? "Back to the society’s number" : "Saved")
    },
    onError: (e) => toast.error(e.message),
  })
  const unit = UNIT[a.group.countingUnit] ?? a.group.countingUnit
  const valid = /^\d+$/.test(value)
  return (
    <div className="flex flex-col gap-2 py-3">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-medium">{a.group.name}</p>
        <p className="text-xs text-muted-foreground tabular">
          {a.thisMonth ? `${a.thisMonth.used} of ${a.thisMonth.total} ${unit} used this month` : "No use this month yet"}
        </p>
      </div>
      <p className="text-xs text-muted-foreground">
        Society: {a.societyDefault} {unit} / month{a.override ? ` · own number ${a.override.monthly} since ${a.override.effectiveFrom}` : ""}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Input aria-label={`${a.group.name} own number`} inputMode="numeric" placeholder="Own number" className="h-8 w-28" value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))} />
        <Input aria-label="Note" placeholder="Why (optional)" className="h-8 min-w-0 flex-1" value={note} onChange={(e) => setNote(e.target.value)} />
        <Button size="sm" disabled={!valid || save.isPending} onClick={() => save.mutate(Number(value))}>Save</Button>
        {a.override && (
          <Button size="sm" variant="ghost" disabled={save.isPending} onClick={() => save.mutate(null)}>Use society’s</Button>
        )}
      </div>
    </div>
  )
}
