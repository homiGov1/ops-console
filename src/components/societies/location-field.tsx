"use client"

import { useMutation } from "@tanstack/react-query"
import { ExternalLinkIcon, MapPinIcon, XIcon } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { api, call } from "@/lib/api/client"
import { mapsViewUrl, pinLabel, type Pin } from "@/lib/geo"

export const ENTRY_NOTE_MAX = 300

/**
 * The society's navigation pin. Ops paste a Google Maps link (a maps.app.goo.gl share link works) or
 * "lat, lng"; the API turns it into coordinates, and the worker app navigates to them.
 */
export function LocationField({ value, onChange }: { value: Pin | null; onChange: (p: Pin | null) => void }) {
  const [text, setText] = useState("")
  const resolve = useMutation({
    mutationFn: (url: string) => call(api.POST("/v1/admin/geo/resolve-maps-link", { body: { url } })),
    onSuccess: (p) => {
      onChange(p)
      setText("")
    },
  })
  const submit = (raw = text) => raw.trim().length >= 3 && resolve.mutate(raw.trim())

  return (
    <div className="grid gap-1.5">
      <Label htmlFor="pin-link">Location pin</Label>
      {value ? (
        <div className="flex flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-sm">
          <MapPinIcon className="size-4 text-muted-foreground" />
          <span className="tabular">{pinLabel(value)}</span>
          <a href={mapsViewUrl(value)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline">
            Verify on Google Maps <ExternalLinkIcon className="size-3.5" />
          </a>
          <Button variant="ghost" size="sm" className="ml-auto" onClick={() => onChange(null)}>
            <XIcon /> Change
          </Button>
        </div>
      ) : (
        <div className="flex gap-2">
          <Input
            id="pin-link"
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              resolve.reset()
            }}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData("text")
              if (pasted) {
                e.preventDefault()
                setText(pasted)
                submit(pasted)
              }
            }}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), submit())}
            placeholder="Paste a Google Maps link, or 12.9539, 77.7342"
          />
          <Button variant="outline" onClick={() => submit()} disabled={resolve.isPending || text.trim().length < 3}>
            {resolve.isPending ? "Finding…" : "Set pin"}
          </Button>
        </div>
      )}
      {resolve.isError ? (
        <p className="text-xs text-destructive">{resolve.error.message}</p>
      ) : (
        <p className="text-xs text-muted-foreground">
          {value
            ? "Workers get turn-by-turn directions to this pin. Check it’s on the gate staff use."
            : "In Google Maps, long-press the gate staff use, tap Share and paste the link. Without a pin, workers navigate by address."}
        </p>
      )}
    </div>
  )
}

export function EntryNoteField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor="entry-note">Entry instructions for workers (optional)</Label>
      <Textarea
        id="entry-note"
        rows={2}
        maxLength={ENTRY_NOTE_MAX}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Use Gate 3 (service gate) on Varthur Road. Show the booking at the security desk."
      />
      <p className="text-xs text-muted-foreground">Shown on the worker’s “On the way” screen · {value.length}/{ENTRY_NOTE_MAX}</p>
    </div>
  )
}
