// One "add a transaction" sheet is mounted by the app shell. Anything (the
// mobile bar's Add button, an empty state, Home's quick add) can open it
// without prop-drilling or a context provider.
export const QUICK_ADD_EVENT = "luyra:quick-add";

export function openQuickAdd(): void {
  window.dispatchEvent(new Event(QUICK_ADD_EVENT));
}
