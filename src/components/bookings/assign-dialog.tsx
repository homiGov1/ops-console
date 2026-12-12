"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { StarIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { api, call } from "@/lib/api/client"
import { phone } from "@/lib/format"

/** Pick a worker and give them the booking. Add-ons list every active worker (right trade and area first). */
export function AssignDialog({ booking, open, onOpenChange }: { booking: { id: string; ref: string; issue: string; category?: { group: { kind: string } | null } } | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  const addon = booking?.category?.group?.kind === "addon"
  const qc = useQueryClient()
  const [picked, setPicked] = useState<string | null>(null)
  const workers = useQuery({
    queryKey: ["admin", "eligible", booking?.id],
    queryFn: () => call(api.GET("/v1/admin/bookings/{id}/eligible-workers", { params: { path: { id: booking!.id } } })),
    enabled: open && !!booking,
  })
  const assign = useMutation({
    mutationFn: (workerId: string) => call(api.POST("/v1/admin/bookings/{id}/assign", { params: { path: { id: booking!.id } }, body: { workerId } })),
    onSuccess: () => {
      toast.success(`${booking?.ref} assigned`)
      qc.invalidateQueries({ queryKey: ["admin"] })
      setPicked(null)
      onOpenChange(false)
    },
    onError: (e) => toast.error(e.message),
  })

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setPicked(null) }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Assign {booking?.ref}</DialogTitle>
          <DialogDescription>
            {booking?.issue}.{" "}
            {addon
              ? "Add-on: any active worker can take it. Right trade and area first, then free and online."
              : "Workers with the right trade in this society’s area; free and online first."}
          </DialogDescription>
        </DialogHeader>
        <div className="-mx-1 flex max-h-[50vh] flex-col gap-1 overflow-y-auto px-1">
          {workers.isLoading && Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}
          {workers.data?.map((w) => (
            <button
              key={w.workerId}
              type="button"
              onClick={() => setPicked(w.workerId)}
              className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted/50 ${picked === w.workerId ? "border-primary ring-2 ring-primary/20" : ""}`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  {w.name ?? "Unnamed"}
                  {w.isOnline ? <StatusBadge tone="success">Online</StatusBadge> : <StatusBadge tone="neutral">Offline</StatusBadge>}
                  {w.busy && <StatusBadge tone="warning">Busy then</StatusBadge>}
                  {!w.hasTrade && <StatusBadge tone="neutral">Other trade</StatusBadge>}
                  {!w.servesArea && <StatusBadge tone="neutral">Outside area</StatusBadge>}
                </div>
                <p className="text-xs text-muted-foreground">
                  {phone(w.phone)} · {w.jobsThisMonth}/{w.monthlyTarget} jobs this month
                </p>
              </div>
              <span className="flex shrink-0 items-center gap-1 text-sm tabular">
                <StarIcon className="size-3.5 fill-amber-400 text-amber-400" />
                {w.rating?.toFixed(1) ?? "New"}
              </span>
            </button>
          ))}
          {workers.data && !workers.data.length && (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              {addon ? "No active workers yet. Approve a worker’s KYC first." : "No active worker has this trade in this area. Approve a worker’s KYC or add the area to a worker first."}
            </p>
          )}
          {workers.error && <p className="text-sm text-destructive">{workers.error.message}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!picked || assign.isPending} onClick={() => picked && assign.mutate(picked)}>
            {assign.isPending ? "Assigning…" : "Assign worker"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
