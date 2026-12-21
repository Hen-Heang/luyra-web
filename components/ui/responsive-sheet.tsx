"use client";

import * as React from "react";

import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIsTabletUp } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/utils";

/**
 * One focused panel, shaped for the device: a drawer from the right on tablet
 * and desktop, a bottom sheet on phones. Built on the Radix dialog behind
 * `Sheet`, so Escape, focus trapping, focus return to the trigger and
 * background scroll locking all come from there.
 *
 * `size="full"` makes the phone sheet nearly full height, for long lists
 * (categories, merchants); `"auto"` lets it grow with its content.
 */
export function ResponsiveSheet({
  open,
  onOpenChange,
  title,
  description,
  footer,
  size = "auto",
  className,
  bodyClassName,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Read out with the title; also shown under it. */
  description?: string;
  /** Pinned action row (carries the safe-area padding). */
  footer?: React.ReactNode;
  size?: "auto" | "full";
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  const tabletUp = useIsTabletUp();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={tabletUp ? "right" : "bottom"}
        className={cn(
          "gap-0",
          tabletUp
            ? "w-full sm:max-w-md"
            : cn("max-h-[calc(100dvh-env(safe-area-inset-top)-0.5rem)]", size === "full" && "h-[calc(100dvh-env(safe-area-inset-top)-0.5rem)]"),
          className
        )}
      >
        {!tabletUp && <span aria-hidden className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-foreground/15" />}
        <SheetHeader className="border-b border-border pr-14">
          <SheetTitle className="text-[17px]">{title}</SheetTitle>
          {description ? (
            <SheetDescription className="text-[13px]">{description}</SheetDescription>
          ) : (
            <SheetDescription className="sr-only">{title}</SheetDescription>
          )}
        </SheetHeader>
        <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain p-4", !footer && "pb-[max(1rem,env(safe-area-inset-bottom))]", bodyClassName)}>
          {children}
        </div>
        {footer ? <SheetFooter>{footer}</SheetFooter> : null}
      </SheetContent>
    </Sheet>
  );
}
