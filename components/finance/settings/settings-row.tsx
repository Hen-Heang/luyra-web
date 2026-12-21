"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

/** A titled group of settings rows on one quiet surface. */
export function SettingsGroup({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  const id = `settings-group-${title.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <section aria-labelledby={id} className={cn("space-y-2", className)}>
      <h2 id={id} className="px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {title}
      </h2>
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border bg-card">{children}</ul>
    </section>
  );
}

const ROW =
  "flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left outline-none transition-colors hover:bg-secondary/50 focus-visible:bg-secondary/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

function RowBody({ icon: Icon, title, value }: { icon: LucideIcon; title: string; value?: React.ReactNode }) {
  return (
    <>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{title}</span>
        {value ? <span className="mt-0.5 block truncate text-xs text-muted-foreground">{value}</span> : null}
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </>
  );
}

/**
 * One settings entry: icon, short title, an optional one-line current value,
 * and a chevron. Pass `href` to navigate or `onClick` to open a panel.
 */
export function SettingsRow({
  id,
  icon,
  title,
  value,
  href,
  onClick,
}: {
  id?: string;
  icon: LucideIcon;
  title: string;
  value?: React.ReactNode;
  href?: string;
  onClick?: () => void;
}) {
  return (
    <li id={id}>
      {href ? (
        <Link href={href} className={ROW}>
          <RowBody icon={icon} title={title} value={value} />
        </Link>
      ) : (
        <button type="button" onClick={onClick} aria-haspopup="dialog" className={ROW}>
          <RowBody icon={icon} title={title} value={value} />
        </button>
      )}
    </li>
  );
}
