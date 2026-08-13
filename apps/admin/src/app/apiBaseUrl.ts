// Falls back to the current page's own protocol/hostname (not a hardcoded
// 'localhost') so the frontend stays same-site with itself regardless of how
// the dev server was opened — localhost, 127.0.0.1, or a LAN IP. A hardcoded
// 'localhost' fallback broke the refresh-token cookie (SameSite=Lax):
// browsers treat localhost and 127.0.0.1 as different sites despite both
// being loopback, so a cookie set for a localhost-origin login never got
// sent back on a 127.0.0.1-origin refresh call — every page reload logged
// the user out. Same class of bug as VITE_API_BASE_URL going unset on a
// real deploy; this just covers the "forgot to set it locally" case too.
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? `${window.location.protocol}//${window.location.hostname}:8000`
