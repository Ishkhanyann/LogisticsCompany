import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

const STORAGE_KEY = 'traceam-theme';
const listeners = new Set();

function initial() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch { /* storage blocked */ }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

let theme = initial();
document.documentElement.dataset.theme = theme;

export function getTheme() { return theme; }

function setTheme(next) {
  theme = next;
  document.documentElement.dataset.theme = next;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'dark' ? '#06120f' : '#0d2520');
  try { localStorage.setItem(STORAGE_KEY, next); } catch { /* keep it for this visit only */ }
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTheme() {
  return useSyncExternalStore(subscribe, getTheme);
}

// The new theme grows out of the switch as a circle, like in the approved preview.
export function toggleTheme(event) {
  const next = theme === 'dark' ? 'light' : 'dark';
  const change = () => flushSync(() => setTheme(next));
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || reduce) { change(); return; }
  const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
  const x = left + width / 2;
  const y = top + height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const transition = document.startViewTransition(change);
  transition.ready.then(() => {
    document.documentElement.animate(
      { clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + radius + 'px at ' + x + 'px ' + y + 'px)'] },
      { duration: 910, easing: 'cubic-bezier(.66,0,.19,1)', pseudoElement: '::view-transition-new(root)' },
    );
  }).catch(() => {});
}
