"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { CheckIcon, ExternalLinkIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { ActionDialog } from "@/components/shared/action-dialog"
import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import { api, call } from "@/lib/api/client"
import type { WorkerDetail } from "@/lib/api/types"
import { ago, label } from "@/lib/format"

type Doc = WorkerDetail["documents"][number]

const TITLES: Record<Doc["type"], string> = {
  government_id: "Government ID",
  address_proof: "Address proof",
  police_verification: "Police verification",
  bank_account: "Bank account",
}

function DocImage({ url, side, empty }: { url: string | null; side: string; empty?: string }) {
  if (!url) return <div className="flex h-20 items-center justify-center rounded-md border border-dashed bg-muted/40 text-xs text-muted-foreground">{empty ?? `No ${side} image uploaded`}</div>
  return (
    <a href={url} target="_blank" rel="noreferrer" className="group relative block overflow-hidden rounded-md border bg-muted">
      {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
      <img src={url} alt={`${side} of document`} className="aspect-[4/3] w-full object-contain transition-transform group-hover:scale-[1.02]" />
      <span className="absolute top-1.5 right-1.5 rounded bg-background/80 p-1 opacity-0 transition-opacity group-hover:opacity-100"><ExternalLinkIcon className="size-3.5" /></span>
    </a>
  )
}

/** Every current KYC document with approve / reject. All approved → Ops marks the worker ready to work. */
export function DocumentsReview({ worker }: { worker: WorkerDetail }) {
  const qc = useQueryClient()
  const [rejecting, setRejecting] = useState<Doc | null>(null)
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin"] })
  const approve = useMutation({
    mutationFn: (d: Doc) => call(api.POST("/v1/admin/documents/{id}/review", { params: { path: { id: d.id } }, body: { approve: true } })),
    onSuccess: (_, d) => {
      toast.success(`${TITLES[d.type]} approved`)
      refresh()
    },
    onError: (e) => toast.error(e.message),
  })
  const pending = worker.documents.filter((d) => d.status === "in_review")

  return (
    <div className="flex flex-col gap-4">
      {pending.length > 1 && (
        <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 p-3 text-sm">
          <span>{pending.length} documents waiting for review</span>
          <Button size="sm" variant="outline" disabled={approve.isPending} onClick={async () => { for (const d of pending) await approve.mutateAsync(d).catch(() => {}) }}>
            <CheckIcon /> Approve all
          </Button>
        </div>
      )}
      {worker.documents.map((d) => (
        <div key={d.id} className="flex flex-col gap-3 rounded-lg border p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold">{TITLES[d.type]}</h3>
            <StatusBadge status={d.status} />
            {d.subtype && <span className="text-xs text-muted-foreground">{label(d.subtype)}</span>}
            {d.last4 && <span className="text-xs text-muted-foreground">ends {d.last4}</span>}
            {d.version > 1 && <span className="text-xs text-muted-foreground">attempt {d.version}</span>}
            <span className="ml-auto text-xs text-muted-foreground">{d.submittedAt ? `submitted ${ago(d.submittedAt)}` : "not submitted"}</span>
          </div>
          {d.type === "bank_account" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-md bg-muted/40 p-3 text-sm">
                {worker.bank ? (
                  <>
                    <p className="font-medium">{worker.bank.holder}</p>
                    <p className="text-muted-foreground">{worker.bank.bankName} · IFSC {worker.bank.ifsc} · A/c ending {worker.bank.last4}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Check the holder name matches the ID. Verification: {label(worker.bank.verification)}</p>
                  </>
                ) : (
                  <p className="text-muted-foreground">No bank account saved yet.</p>
                )}
              </div>
              {worker.bank && <DocImage url={worker.bank.chequeUrl} side="cancelled cheque" empty="No cancelled cheque (optional)" />}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <DocImage url={d.frontUrl} side="front" />
              <DocImage url={d.backUrl} side="back" />
            </div>
          )}
          {d.status === "rejected" && d.rejectionReason && <p className="text-sm text-destructive">Rejected: {d.rejectionReason}</p>}
          {d.status === "in_review" && (
            <div className="flex gap-2">
              <Button size="sm" onClick={() => approve.mutate(d)} disabled={approve.isPending}><CheckIcon /> Approve</Button>
              <Button size="sm" variant="outline" onClick={() => setRejecting(d)}><XIcon /> Reject</Button>
            </div>
          )}
        </div>
      ))}
      <ActionDialog
        open={!!rejecting}
        onOpenChange={(o) => !o && setRejecting(null)}
        title={`Reject ${rejecting ? TITLES[rejecting.type].toLowerCase() : ""}?`}
        description="The worker sees this reason in the app and can upload it again."
        confirmLabel="Reject document"
        destructive
        reason={{ label: "What should they fix?", required: true, placeholder: "e.g. The photo is blurry. Retake it in good light." }}
        onConfirm={async (reason) => {
          await call(api.POST("/v1/admin/documents/{id}/review", { params: { path: { id: rejecting!.id } }, body: { approve: false, reason } }))
          toast.success("Document rejected; the worker was told")
          refresh()
        }}
      />
    </div>
  )
}
