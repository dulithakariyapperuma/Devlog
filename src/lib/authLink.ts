// What the address said when the page opened from a link in an email. Supabase
// removes this from the address, so it has to be read before Supabase starts.
const details = typeof window === "undefined" ? new URLSearchParams() : new URLSearchParams(window.location.hash.slice(1));

/** True when someone opened the link from "forgot password". */
export const cameToResetPassword = details.get("type") === "recovery" && details.has("access_token");

/** Set when the link was too old or already used. */
export const linkErrorCode = details.get("error_code") ?? details.get("error");

if (linkErrorCode) window.history.replaceState(null, "", window.location.pathname + window.location.search);

/** Supabase leaves an empty "#" behind after an email link. */
export function tidyAddress(): void {
    if (window.location.href.endsWith("#")) window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
}
