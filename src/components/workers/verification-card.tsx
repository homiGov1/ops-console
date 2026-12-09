"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { CheckCircle2Icon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { api, call } from "@/lib/api/client"
import type { WorkerDetail } from "@/lib/api/types"

/** Signed up but not yet switched on by Ops. */
export const isPending = (status: string) => ["onboarding", "kyc_pending", "in_review"].includes(status)

/** Shown until Ops switches a new worker on: what's left, or the Ready to work button once every document is approved. */
export function VerificationCard({ worker }: { worker: WorkerDetail }) {
  const qc = useQueryClient()
  const approve = useMutation({
    mutationFn: () => call(api.POST("/v1/admin/workers/{id}/approve", { params: { path: { id: worker.worker.id } } })),
    onSuccess: () => {
      toast.success("Worker is ready to work")
      qc.invalidateQueries({ queryKey: ["admin"] })
    },
    onError: (e) => toast.error(e.message),
  })
  const approved = worker.documents.filter((d) => d.status === "approved").length
  const total = worker.documents.length
  return (
    <Card size="sm">
      <CardContent className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium">{worker.canApprove ? "Every document is approved" : "Waiting on documents"}</p>
          <p className="text-sm text-muted-foreground">
            {worker.canApprove
              ? "Mark them ready to work so they can go online and get jobs."
              : `${approved} of ${total} documents approved. Review the rest in the KYC tab; they can't get jobs until then.`}
          </p>
        </div>
        {worker.canApprove && (
          <Button onClick={() => approve.mutate()} disabled={approve.isPending}>
            <CheckCircle2Icon /> {approve.isPending ? "Saving…" : "Ready to work"}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
