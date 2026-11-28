/**
 * Theme preference: "light", "dark" or "system".
 *
 * The resolved theme lives on <html data-theme="light|dark">; the user's
 * preference lives on <html data-theme-pref> and in localStorage. The inline
 * script below runs before first paint so there is never a flash of the wrong
 * theme. Dark is the default when storage is unavailable.
 */

export type ThemePref = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_KEY = "plumbline.theme";
export const THEME_EVENT = "plumbline-theme-change";
const LIGHT_QUERY = "(prefers-color-scheme: light)";

/** Inlined into <head>. Keep it dependency-free and tiny. */
export const themeScript = `(function(){var d=document.documentElement;try{var p=localStorage.getItem("${THEME_KEY}");if(p!=="light"&&p!=="dark")p="system";var r=p==="system"?(matchMedia("${LIGHT_QUERY}").matches?"light":"dark"):p;d.dataset.theme=r;d.dataset.themePref=p;}catch(e){d.dataset.theme="dark";d.dataset.themePref="system";}})();`;

export function resolveTheme(pref: ThemePref): ResolvedTheme {
  if (pref !== "system") return pref;
  return window.matchMedia(LIGHT_QUERY).matches ? "light" : "dark";
}

export function readThemePref(): ThemePref {
  const p = document.documentElement.dataset.themePref;
  return p === "light" || p === "dark" ? p : "system";
}

/** Applies and persists a preference, with a brief colour cross-fade. */
export function applyTheme(pref: ThemePref, { animate = true } = {}) {
  const root = document.documentElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (animate && !reduced) {
    root.classList.add("theme-transition");
    window.setTimeout(() => root.classList.remove("theme-transition"), 260);
  }
  root.dataset.theme = resolveTheme(pref);
  root.dataset.themePref = pref;
  try {
    window.localStorage.setItem(THEME_KEY, pref);
  } catch {
    /* storage unavailable — preference lasts for this page only */
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function subscribeTheme(callback: () => void) {
  const mql = window.matchMedia(LIGHT_QUERY);
  window.addEventListener(THEME_EVENT, callback);
  window.addEventListener("storage", callback);
  mql.addEventListener("change", callback);
  return () => {
    window.removeEventListener(THEME_EVENT, callback);
    window.removeEventListener("storage", callback);
    mql.removeEventListener("change", callback);
  };
}

export const LIGHT_MEDIA = LIGHT_QUERY;
