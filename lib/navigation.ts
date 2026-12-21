import {
  BarChart3,
  ClipboardCheck,
  LayoutDashboard,
  PiggyBank,
  Receipt,
  Repeat,
  Settings,
  ShieldCheck,
  Wallet,
  WalletCards,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  id: string;
  href: string;
  label: string;
  /** Compact label for the mobile bottom bar. */
  shortLabel?: string;
  description?: string;
  icon: LucideIcon;
  color?: string;
  /** Nav destination exists in the model but has no route/UI yet. */
  soon?: boolean;
  /** Other routes this destination owns (its section tabs), so it stays lit on them. */
  matches?: string[];
};

export const financeItem: NavItem = {
  id: "finance",
  href: "/finance",
  label: "Luyra",
  icon: WalletCards,
  color: "text-teal-500",
};

export const accountItem: NavItem = {
  id: "account",
  href: "/account/security",
  label: "Account",
  icon: ShieldCheck,
  color: "text-zinc-500",
};

/** Luyra feature navigation. Desktop and tablet render this in the app shell;
 * mobile renders the same destinations as a compact tab strip. */
export const financeNavItems: NavItem[] = [
  { id: "finance-overview", href: "/finance", label: "Home", icon: LayoutDashboard, color: "text-sky-500" },
  { id: "finance-transactions", href: "/finance/transactions", label: "Transactions", shortLabel: "Activity", icon: Receipt, color: "text-teal-500" },
  { id: "finance-budgets", href: "/finance/budgets", label: "Budget", icon: Wallet, color: "text-orange-500" },
  { id: "finance-savings", href: "/finance/savings", label: "Savings", icon: PiggyBank, color: "text-amber-500" },
  { id: "finance-analytics", href: "/finance/analytics", label: "Reports", icon: BarChart3, color: "text-fuchsia-500" },
  { id: "finance-review", href: "/finance/review", label: "Monthly review", icon: ClipboardCheck, color: "text-indigo-500" },
  { id: "finance-subscriptions", href: "/finance/subscriptions", label: "Recurring", icon: Repeat, color: "text-violet-500" },
  { id: "finance-settings", href: "/finance/settings", label: "Settings", icon: Settings, color: "text-zinc-500" },
];

/**
 * The four destinations of the v2 shell (Home, Transactions, Budget, Reports).
 * Savings lives under Budget, Recurring (scheduled transactions and detected
 * subscriptions) under Transactions, and Monthly review under Reports, all
 * reached through section tabs; Settings and Account live in the profile menu. On
 * mobile an "Add" action sits in the middle of the bar.
 */
export const homeItem: NavItem = financeNavItems[0];
export const budgetItem: NavItem = { ...financeNavItems[2], matches: ["/finance/savings"] };
export const transactionsItem: NavItem = { ...financeNavItems[1], matches: ["/finance/subscriptions"] };
export const reportsItem: NavItem = { ...financeNavItems[4], matches: ["/finance/review"] };
export const settingsItem: NavItem = financeNavItems[7];

export const primaryNavItems: NavItem[] = [homeItem, transactionsItem, budgetItem, reportsItem];

/** Every titled route — used for header titles and the back button. */
export const allNavItems: NavItem[] = [...financeNavItems, accountItem];

/** Mobile bottom bar: Home, Transactions, [Add], Budget, Reports. */
export const bottomTabs: NavItem[] = primaryNavItems;
/** Where the Add action sits among the bottom tabs. */
export const BOTTOM_ADD_SLOT = 2;

/** Sub-navigation shown at the top of a section that owns several routes. */
export const sectionTabs: { owner: NavItem; tabs: { href: string; label: string }[] }[] = [
  {
    owner: budgetItem,
    tabs: [
      { href: "/finance/budgets", label: "Budget" },
      { href: "/finance/savings", label: "Savings" },
    ],
  },
  {
    owner: transactionsItem,
    tabs: [
      { href: "/finance/transactions", label: "All" },
      { href: "/finance/subscriptions", label: "Recurring" },
    ],
  },
  {
    owner: reportsItem,
    tabs: [
      { href: "/finance/analytics", label: "Trends" },
      { href: "/finance/review", label: "Monthly review" },
    ],
  },
];

export function linkPath(href: string): string {
  const qIndex = href.indexOf("?");
  return qIndex === -1 ? href : href.slice(0, qIndex);
}

export function isNavigationItemActive({
  pathname,
  item,
}: {
  pathname: string;
  item: NavItem;
}): boolean {
  const path = linkPath(item.href);
  if (path === "/") return pathname === "/";
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function getActiveNavItem(pathname: string): NavItem | undefined {
  // Prefer the most specific path. Without this, `/finance` would also win
  // for every nested finance destination.
  return allNavItems
    .filter((item) => isNavigationItemActive({ pathname, item }))
    .sort((a, b) => linkPath(b.href).length - linkPath(a.href).length)[0];
}

function ownsPath(item: NavItem, path: string): boolean {
  return linkPath(item.href) === path || (item.matches ?? []).includes(path);
}

/**
 * The primary destination for a route: the most specific titled route, mapped
 * to the section that owns it (Savings → Budget, Review → Reports). Settings
 * and Account belong to none, so nothing in the bar lights up there.
 */
export function getActivePrimaryItem(pathname: string): NavItem | undefined {
  // Resolve against every route first: `/finance` prefix-matches every nested
  // finance route, so matching the four items directly would keep Home lit.
  const active = getActiveNavItem(pathname);
  if (!active) return undefined;
  const path = linkPath(active.href);
  return primaryNavItems.find((item) => ownsPath(item, path));
}

export function getActiveBottomTabIndex(pathname: string): number {
  const active = getActivePrimaryItem(pathname);
  return active ? bottomTabs.findIndex((item) => item.id === active.id) : -1;
}

/** The section tabs for this route, if its section has more than one page. */
export function getSectionTabs(pathname: string): { href: string; label: string }[] | null {
  const active = getActivePrimaryItem(pathname);
  return sectionTabs.find((section) => section.owner.id === active?.id)?.tabs ?? null;
}

/** A route is a "detail" view when it sits below a top-level nav destination. */
export function isDetailRoute(pathname: string): boolean {
  return !allNavItems.some((item) => linkPath(item.href) === pathname);
}
