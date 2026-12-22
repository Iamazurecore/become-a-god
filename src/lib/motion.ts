/** Whether non-essential motion should run. Driven by the OS setting and the in-app override. */
export function motionOK(): boolean {
  const html = document.documentElement;
  if (html.classList.contains('reduce-motion')) return false;
  if (html.classList.contains('force-motion')) return true;
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export function applyMotionPref(pref: 'system' | 'on' | 'off') {
  const html = document.documentElement;
  html.classList.toggle('reduce-motion', pref === 'on');
  html.classList.toggle('force-motion', pref === 'off');
}
