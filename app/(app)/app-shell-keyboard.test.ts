import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// Regression: on phones the soft keyboard used to unmount the quick-add
// component, which owns the Add sheet's open state — so typing an amount
// closed the form and nothing was saved. The sheet must stay mounted while
// the keyboard is open; only the floating button may hide.

const keyboard = vi.hoisted(() => ({ open: false }));
vi.mock("@/hooks/useMobileKeyboard", () => ({ useMobileKeyboard: () => keyboard.open }));
vi.mock("@/hooks/useSidebarState", () => ({ useSidebarState: () => ({ collapsed: false, toggle: () => {} }) }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/finance",
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, prefetch: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/finance/transactions/quick-add-transaction", () => ({
  QuickAddTransaction: ({ hideButton = false }: { hideButton?: boolean }) =>
    createElement("div", { "data-testid": "quick-add", "data-hide-button": String(hideButton) }),
}));

const { AppShell } = await import("@/components/layout/AppShell");
const { QueryProvider } = await import("@/components/providers/query-provider");

function render(): string {
  return renderToStaticMarkup(createElement(QueryProvider, null, createElement(AppShell, null, "page")));
}

describe("AppShell quick add and the phone keyboard", () => {
  it("keeps the Add sheet mounted while the keyboard is open, hiding only its button", () => {
    keyboard.open = true;
    const html = render();
    expect(html).toContain('data-testid="quick-add"');
    expect(html).toContain('data-hide-button="true"');
  });

  it("shows the floating button when the keyboard is closed", () => {
    keyboard.open = false;
    expect(render()).toContain('data-hide-button="false"');
  });
});
