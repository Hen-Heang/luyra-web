"use client";

import { cn } from "@/lib/utils";

/**
 * On/off control. A native button with role="switch", so Space and Enter
 * toggle it and screen readers announce "on" or "off". The 44px hit area
 * wraps a smaller visual track.
 */
export function Switch({
  checked,
  onCheckedChange,
  disabled,
  className,
  ...props
}: Omit<React.ComponentProps<"button">, "onChange"> & {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "group inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    >
      <span
        aria-hidden
        className={cn(
          "relative inline-flex h-6 w-10 items-center rounded-full transition-colors motion-reduce:transition-none",
          checked ? "bg-brand" : "bg-foreground/15"
        )}
      >
        <span
          className={cn(
            "absolute left-0.5 size-5 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none",
            checked && "translate-x-4"
          )}
        />
      </span>
    </button>
  );
}
