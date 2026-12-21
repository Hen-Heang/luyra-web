import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// Regression: on phones the soft keyboard used to unmount the quick-add
// component, which owns the Add sheet's open state — so typing an amount
// closed the form and nothing was saved. The sheet must stay mounted while
// the keyboard is open. (It no longer has a floating button: the header and
// the bottom bar own the single Add action.)

const keyboard = vi.hoisted(() => ({ open: false }));
vi.mock("@/hooks/useMobileKeyboard", () => ({ useMobileKeyboard: () => keyboard.open }));
vi.mock("@/hooks/useSidebarState", () => ({ useSidebarState: () => ({ collapsed: false, toggle: () => {} }) }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/finance",
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, prefetch: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/finance/transactions/quick-add-transaction", () => ({
  QuickAddTransaction: () => createElement("div", { "data-testid": "quick-add" }),
}));

const { AppShell } = await import("@/components/layout/AppShell");
const { QueryProvider } = await import("@/components/providers/query-provider");

function render(): string {
  return renderToStaticMarkup(createElement(QueryProvider, null, createElement(AppShell, null, "page")));
}

describe("AppShell quick add and the phone keyboard", () => {
  it("keeps the Add sheet mounted while the keyboard is open", () => {
    keyboard.open = true;
    expect(render()).toContain('data-testid="quick-add"');
  });

  it("keeps it mounted when the keyboard is closed", () => {
    keyboard.open = false;
    expect(render()).toContain('data-testid="quick-add"');
  });

  it("renders exactly one Add transaction action in the shell markup per layout", () => {
    keyboard.open = false;
    const html = render();
    // Header button (tablet/desktop) + bottom-bar button (phone); CSS shows one at a time.
    expect(html.match(/Add transaction/g)?.length).toBe(2);
    expect(html).toContain('aria-label="Add transaction"');
  });
});
