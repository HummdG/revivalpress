/**
 * Remembers who was last signed in, so the header's account button can be
 * drawn right at first paint (see account-button.tsx). Its own module, not
 * part of the "use client" button: the root layout, a server component,
 * inlines ACCOUNT_HINT_SCRIPT, and a value imported from a client module
 * would reach it as a client reference rather than the string.
 *
 * Only the display name is stored, on the reader's own device.
 */
export const ACCOUNT_HINT_KEY = "rp-account-name";

/** Runs in <head> before the first paint. */
export const ACCOUNT_HINT_SCRIPT = `try{var n=localStorage.getItem(${JSON.stringify(
  ACCOUNT_HINT_KEY,
)});if(n){var d=document.documentElement;d.dataset.account="in";d.style.setProperty("--rp-account-name",JSON.stringify(n))}}catch(e){}`;
