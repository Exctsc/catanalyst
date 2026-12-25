// Day or night. The app follows the phone until the player picks one, and then keeps to that.
// The colours of both are in game.css; index.html sets the mark on the page before anything is painted.
import { useSyncExternalStore } from 'react';

export const THEME_KEY = 'catanalyst.theme';
export const themeOf = (kept, phoneIsDark) => (kept === 'day' || kept === 'night' ? kept : phoneIsDark ? 'night' : 'day');
export const other = theme => (theme === 'night' ? 'day' : 'night');

const phone = globalThis.window?.matchMedia?.('(prefers-color-scheme: dark)');
const read = () => { try { return window.localStorage.getItem(THEME_KEY); } catch { return null; } }; // storage can be switched off
const listeners = new Set();
let picked = globalThis.window ? read() : null, theme = themeOf(picked, phone?.matches);

function show() {
  const next = themeOf(picked, phone?.matches);
  if (next === theme) return;
  const change = () => {
    theme = next;
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--g-floor').trim());
    listeners.forEach(tell => tell());
  };
  // One soft fade for the whole page, where the browser can.
  if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(change);
  else change();
}

export function pickTheme(next) {
  picked = next;
  try { window.localStorage.setItem(THEME_KEY, next); } catch { /* then it lasts until the page is closed */ }
  show();
}
phone?.addEventListener?.('change', show);
globalThis.window?.addEventListener('storage', e => { if (e.key === THEME_KEY) { picked = e.newValue; show(); } }); // picked in another tab

export const themeNow = () => theme;
export const useTheme = () => useSyncExternalStore(tell => { listeners.add(tell); return () => listeners.delete(tell); }, themeNow);
