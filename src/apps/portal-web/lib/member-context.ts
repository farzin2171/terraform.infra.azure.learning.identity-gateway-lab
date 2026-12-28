// Runs in the browser. Remembers which member THIS TAB shows. sessionStorage is
// separate for each tab, so two tabs can show two members, and a copied address
// carries nothing. The handle alone is useless: policy-service also checks who asks.
const KEY = "member-context";

export const memberContext = {
  get: () => sessionStorage.getItem(KEY),
  set: (handle: string) => sessionStorage.setItem(KEY, handle),
  clear: () => sessionStorage.removeItem(KEY),
};

const MESSAGES: Record<number, string> = {
  401: "Your session has ended. Sign in again.",
  403: "This member was opened by another user or in another session. Open the member from the CRM.",
  404: "This member was not found.",
  410: "This link has expired or was already used. Open the member from the CRM again.",
};

export const messageFor = (status: number) =>
  MESSAGES[status] ?? "The member could not be loaded. Please try again.";
