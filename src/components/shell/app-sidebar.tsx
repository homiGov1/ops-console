"use client"

import { ChevronRightIcon, ChevronsUpDownIcon, LogOutIcon, MonitorIcon, MoonIcon, SunIcon } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTheme } from "next-themes"

import { signOut } from "@/app/login/actions"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar"
import { useDashboard, useMe } from "@/lib/api/queries"
import { label } from "@/lib/format"

import { NAV, SETTINGS, type DashboardCounts, type NavItem } from "./nav"

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`)

function Badge({ n, urgent }: { n: number; urgent?: boolean }) {
  if (!n) return null
  return (
    <SidebarMenuBadge className={urgent ? "bg-amber-500/15 text-amber-700 dark:text-amber-300" : undefined}>
      {n > 99 ? "99+" : n}
    </SidebarMenuBadge>
  )
}

function Item({ item, counts, pathname }: { item: NavItem; counts?: DashboardCounts; pathname: string }) {
  const n = counts && item.badge ? item.badge(counts) : 0
  if (!item.children) {
    // "Workers" shouldn't light up on /workers/kyc, which has its own entry
    const active = item.href === "/workers" ? isActive(pathname, item.href) && !pathname.startsWith("/workers/kyc") : isActive(pathname, item.href)
    return (
      <SidebarMenuItem>
        <SidebarMenuButton isActive={active} tooltip={item.title} render={<Link href={item.href} />}>
          <item.icon />
          <span>{item.title}</span>
        </SidebarMenuButton>
        <Badge n={n} urgent={item.urgent} />
      </SidebarMenuItem>
    )
  }
  const childTotal = counts ? item.children.reduce((s, c) => s + (c.badge?.(counts) ?? 0), 0) : 0
  return (
    <Collapsible defaultOpen={isActive(pathname, item.href)} className="group/collapsible" render={<SidebarMenuItem />}>
      <CollapsibleTrigger render={<SidebarMenuButton tooltip={item.title} isActive={isActive(pathname, item.href)} />}>
        <item.icon />
        <span>{item.title}</span>
        <span className="ml-auto flex items-center gap-1.5">
          {childTotal > 0 && <span className="text-xs tabular group-data-open/collapsible:hidden">{childTotal}</span>}
          <ChevronRightIcon className="transition-transform duration-200 group-data-open/collapsible:rotate-90" />
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <SidebarMenuSub>
          {item.children.map((c) => {
            const cn = counts && c.badge ? c.badge(counts) : 0
            return (
              <SidebarMenuSubItem key={c.href}>
                <SidebarMenuSubButton isActive={isActive(pathname, c.href)} render={<Link href={c.href} />}>
                  <span>{c.title}</span>
                  {cn > 0 && <span className="ml-auto text-xs text-muted-foreground tabular">{cn}</span>}
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            )
          })}
        </SidebarMenuSub>
      </CollapsibleContent>
    </Collapsible>
  )
}

function UserMenu() {
  const { data: me } = useMe()
  const { isMobile } = useSidebar()
  const { theme, setTheme } = useTheme()
  const initials = (me?.name ?? me?.email ?? "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger render={<SidebarMenuButton size="lg" className="data-popup-open:bg-sidebar-accent" />}>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-accent text-xs font-semibold">{initials}</span>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">{me?.name ?? "…"}</span>
              <span className="truncate text-xs text-muted-foreground">{me ? label(me.role) : ""}</span>
            </div>
            <ChevronsUpDownIcon className="ml-auto size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent className="min-w-56 rounded-lg" side={isMobile ? "bottom" : "right"} align="end" sideOffset={4}>
            <DropdownMenuGroup>
              <DropdownMenuLabel className="font-normal">
                <div className="grid text-sm leading-tight">
                  <span className="truncate font-medium text-foreground">{me?.name}</span>
                  <span className="truncate text-xs">{me?.email}</span>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>Theme</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={theme ?? "system"} onValueChange={(v) => setTheme(String(v))}>
                <DropdownMenuRadioItem value="light"><SunIcon /> Light</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="dark"><MoonIcon /> Dark</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="system"><MonitorIcon /> System</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => signOut()}>
              <LogOutIcon /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

export function AppSidebar() {
  const pathname = usePathname()
  const { data: counts } = useDashboard()
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/dashboard" />}>
              <span className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sm font-semibold text-sidebar-primary-foreground">
                h
              </span>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">homiGo</span>
                <span className="truncate text-xs text-muted-foreground">Ops Console</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {NAV.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarMenu>
              {group.items.map((item) => (
                <Item key={item.href + item.title} item={item} counts={counts} pathname={pathname} />
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton isActive={isActive(pathname, SETTINGS.href)} tooltip="Settings" render={<Link href="/settings/catalog" />}>
              <SETTINGS.icon />
              <span>Settings</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <UserMenu />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
