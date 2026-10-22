"use client"

import { cn } from "cn"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { useMe } from "@/lib/api/queries"

const ITEMS = [
  { href: "/settings/plans", title: "Plans" },
  { href: "/settings/areas", title: "Service areas" },
  { href: "/settings/app", title: "App settings" },
  { href: "/settings/catalog", title: "Catalog" },
  { href: "/settings/admins", title: "Admin users", superOnly: true },
  { href: "/settings/activity", title: "Activity log" },
]

export function SettingsNav() {
  const pathname = usePathname()
  const { data: me } = useMe()
  return (
    <nav className="flex shrink-0 gap-1 overflow-x-auto md:w-48 md:flex-col">
      {ITEMS.filter((i) => !i.superOnly || me?.role === "super_admin").map((i) => (
        <Link
          key={i.href}
          href={i.href}
          className={cn(
            "rounded-md px-3 py-1.5 text-sm whitespace-nowrap transition-colors hover:bg-muted",
            pathname === i.href ? "bg-muted font-medium" : "text-muted-foreground",
          )}
        >
          {i.title}
        </Link>
      ))}
    </nav>
  )
}
