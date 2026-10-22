import {
  ActivityIcon,
  AlertTriangleIcon,
  BadgeCheckIcon,
  Building2Icon,
  CalendarCheckIcon,
  HardHatIcon,
  LayoutDashboardIcon,
  LifeBuoyIcon,
  ReceiptIndianRupeeIcon,
  Settings2Icon,
  SirenIcon,
  UserRoundCheckIcon,
  UsersIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react"

export type DashboardCounts = {
  escalated: number
  kycPending: number
  openDisputes: number
  activeSos: number
  openIncidents: number
  pendingJoins: number
  openChangeRequests: number
}

export type NavItem = {
  title: string
  href: string
  icon: LucideIcon
  badge?: (c: DashboardCounts) => number
  urgent?: boolean
  children?: { title: string; href: string; badge?: (c: DashboardCounts) => number }[]
}

export const NAV: { label: string; items: NavItem[] }[] = [
  {
    label: "Overview",
    items: [{ title: "Dashboard", href: "/dashboard", icon: LayoutDashboardIcon }],
  },
  {
    label: "Operations",
    items: [
      { title: "Bookings", href: "/bookings", icon: CalendarCheckIcon },
      { title: "Escalations", href: "/escalations", icon: AlertTriangleIcon, badge: (c) => c.escalated, urgent: true },
    ],
  },
  {
    label: "Network",
    items: [
      { title: "Societies", href: "/societies", icon: Building2Icon },
      {
        title: "People",
        href: "/people",
        icon: UsersIcon,
        children: [
          { title: "Residents", href: "/people/residents", badge: (c) => c.pendingJoins },
          { title: "Secretaries", href: "/people/secretaries" },
        ],
      },
      { title: "Workers", href: "/workers", icon: HardHatIcon },
      { title: "KYC review", href: "/workers/kyc", icon: BadgeCheckIcon, badge: (c) => c.kycPending, urgent: true },
    ],
  },
  {
    label: "Money",
    items: [
      {
        title: "Transactions",
        href: "/transactions",
        icon: WalletIcon,
        children: [
          { title: "Payments", href: "/transactions/payments" },
          { title: "Refunds", href: "/transactions/refunds" },
          { title: "Ledger", href: "/transactions/ledger" },
          { title: "Payouts", href: "/transactions/payouts" },
        ],
      },
      { title: "Invoices", href: "/transactions/invoices", icon: ReceiptIndianRupeeIcon },
    ],
  },
  {
    label: "Support",
    items: [
      { title: "Disputes", href: "/support/disputes", icon: LifeBuoyIcon, badge: (c) => c.openDisputes },
      { title: "SOS", href: "/support/sos", icon: SirenIcon, badge: (c) => c.activeSos, urgent: true },
      { title: "Problems", href: "/support/problems", icon: ActivityIcon, badge: (c) => c.openIncidents },
      { title: "Change requests", href: "/support/requests", icon: UserRoundCheckIcon, badge: (c) => c.openChangeRequests },
    ],
  },
]

export const SETTINGS: NavItem = { title: "Settings", href: "/settings", icon: Settings2Icon }

/** Breadcrumb labels for path segments. */
export const SEGMENT_LABELS: Record<string, string> = {
  dashboard: "Dashboard", bookings: "Bookings", escalations: "Escalations", societies: "Societies", new: "Register society",
  people: "People", residents: "Residents", secretaries: "Secretaries", workers: "Workers", kyc: "KYC review",
  transactions: "Transactions", payments: "Payments", refunds: "Refunds", ledger: "Ledger", invoices: "Invoices",
  payouts: "Payouts", support: "Support", disputes: "Disputes", sos: "SOS", problems: "Problems", requests: "Change requests",
  settings: "Settings", plans: "Plans", areas: "Service areas", app: "App settings", admins: "Admin users", catalog: "Catalog",
  activity: "Activity log",
}
