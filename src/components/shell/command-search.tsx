"use client"

import { useQuery } from "@tanstack/react-query"
import {
  Building2Icon,
  CalendarCheckIcon,
  FileTextIcon,
  HardHatIcon,
  LifeBuoyIcon,
  SearchIcon,
  UserIcon,
  WalletIcon,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

import { StatusBadge } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { api, call } from "@/lib/api/client"
import { label, money, phone } from "@/lib/format"

import { NAV } from "./nav"

function useDebounced<T>(value: T, ms = 250) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

/** ⌘K: jump to any booking, person, society, worker, payment, dispute or invoice — or any page. */
export function CommandSearch() {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState("")
  const term = useDebounced(q.trim())
  const router = useRouter()

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [])

  const { data, isFetching } = useQuery({
    queryKey: ["admin", "search", term],
    queryFn: () => call(api.GET("/v1/admin/search", { params: { query: { q: term } } })),
    enabled: term.length >= 2,
    placeholderData: (prev) => prev,
  })

  const go = (href: string) => {
    setOpen(false)
    setQ("")
    router.push(href)
  }
  const pages = NAV.flatMap((g) => g.items.flatMap((i) => (i.children ? i.children.map((c) => ({ title: c.title, href: c.href })) : [{ title: i.title, href: i.href }])))
  const results = term.length >= 2 ? data : undefined
  const none = results && Object.values(results).every((a) => !a.length)

  return (
    <>
      <Button variant="outline" size="sm" className="w-full justify-start gap-2 text-muted-foreground sm:w-64" onClick={() => setOpen(true)}>
        <SearchIcon />
        <span className="truncate">Search bookings, people, societies…</span>
        <kbd className="ml-auto hidden rounded border bg-muted px-1.5 font-mono text-[10px] sm:inline">⌘K</kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Search" description="Search across homiGo" className="sm:max-w-xl">
        <Command shouldFilter={false}>
          <CommandInput placeholder="HMG-1042, a phone number, a name, a society…" value={q} onValueChange={setQ} />
          <CommandList className="max-h-[60vh]">
            {term.length < 2 && (
              <CommandGroup heading="Go to">
                {pages.map((p) => (
                  <CommandItem key={p.href} value={p.href} onSelect={() => go(p.href)}>
                    {p.title}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {none && !isFetching && <CommandEmpty className="py-6 text-center text-sm">No matches for “{term}”.</CommandEmpty>}
            {results?.bookings.length ? (
              <CommandGroup heading="Bookings">
                {results.bookings.map((b) => (
                  <CommandItem key={b.id} value={`b-${b.id}`} onSelect={() => go(`/bookings/${b.id}`)}>
                    <CalendarCheckIcon />
                    <span className="font-medium">{b.ref}</span>
                    <span className="truncate text-muted-foreground">{b.issue} · {b.society}</span>
                    <StatusBadge status={b.status} className="ml-auto" />
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {results?.people.length ? (
              <CommandGroup heading="People">
                {results.people.map((p) => (
                  <CommandItem key={p.id} value={`p-${p.id}`} onSelect={() => go(`/people/${p.id}`)}>
                    <UserIcon />
                    <span className="font-medium">{p.name ?? p.email ?? "Unnamed"}</span>
                    <span className="truncate text-muted-foreground">{phone(p.phone)}</span>
                    <span className="ml-auto text-xs text-muted-foreground">{p.roles.map(label).join(", ")}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {results?.societies.length ? (
              <CommandGroup heading="Societies">
                {results.societies.map((s) => (
                  <CommandItem key={s.id} value={`s-${s.id}`} onSelect={() => go(`/societies/${s.id}`)}>
                    <Building2Icon />
                    <span className="font-medium">{s.name}</span>
                    <span className="truncate text-muted-foreground">{s.city} · {s.joinCode}</span>
                    <StatusBadge status={s.status} className="ml-auto" />
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {results?.workers.length ? (
              <CommandGroup heading="Workers">
                {results.workers.map((w) => (
                  <CommandItem key={w.id} value={`w-${w.id}`} onSelect={() => go(`/workers/${w.id}`)}>
                    <HardHatIcon />
                    <span className="font-medium">{w.name}</span>
                    <span className="truncate text-muted-foreground">{phone(w.phone)}</span>
                    <StatusBadge status={w.status} className="ml-auto" />
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {results?.disputes.length ? (
              <CommandGroup heading="Disputes">
                {results.disputes.map((d) => (
                  <CommandItem key={d.id} value={`d-${d.id}`} onSelect={() => go(`/bookings/${d.bookingId}`)}>
                    <LifeBuoyIcon />
                    <span className="font-medium">{d.ref}</span>
                    <StatusBadge status={d.status} className="ml-auto" />
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {results?.payments.length ? (
              <CommandGroup heading="Payments">
                {results.payments.map((p) => (
                  <CommandItem key={p.id} value={`pay-${p.id}`} onSelect={() => go(p.bookingId ? `/bookings/${p.bookingId}` : `/transactions/payments?q=${p.id}`)}>
                    <WalletIcon />
                    <span className="font-medium">{money(p.amount)}</span>
                    <span className="truncate text-muted-foreground">{label(p.purpose)}</span>
                    <StatusBadge status={p.status} className="ml-auto" />
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {results?.invoices.length ? (
              <CommandGroup heading="Invoices">
                {results.invoices.map((i) => (
                  <CommandItem key={i.id} value={`i-${i.id}`} onSelect={() => go(`/transactions/invoices?open=${i.id}`)}>
                    <FileTextIcon />
                    <span className="font-medium">{i.number}</span>
                    <span className="truncate text-muted-foreground">{i.society} · {money(i.total)}</span>
                    <StatusBadge status={i.status} className="ml-auto" />
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  )
}
