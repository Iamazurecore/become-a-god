/** Short tones via Web Audio (no audio files, works offline) and haptics where available. */
let ctx: AudioContext | null = null;

function ac(): AudioContext | null {
  try {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx ??= new C();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Must be called from a user gesture once, so iOS allows later playback. */
export function unlockAudio() {
  const c = ac();
  if (!c) return;
  const b = c.createBuffer(1, 1, 22050);
  const s = c.createBufferSource();
  s.buffer = b;
  s.connect(c.destination);
  s.start(0);
}

export function tone(freq = 880, ms = 120, gain = 0.18, type: OscillatorType = 'sine') {
  const c = ac();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, c.currentTime);
  g.gain.linearRampToValueAtTime(gain, c.currentTime + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + ms / 1000);
  o.connect(g).connect(c.destination);
  o.start();
  o.stop(c.currentTime + ms / 1000 + 0.02);
}

export const sounds = {
  tick: () => tone(660, 90, 0.12),
  go: () => {
    tone(880, 140, 0.2);
    setTimeout(() => tone(1320, 220, 0.18), 120);
  },
  done: () => {
    tone(523, 120, 0.16);
    setTimeout(() => tone(784, 140, 0.16), 110);
    setTimeout(() => tone(1046, 260, 0.16), 220);
  },
  metal: () => {
    tone(220, 500, 0.12, 'triangle');
    tone(440, 380, 0.07, 'sawtooth');
    setTimeout(() => tone(1760, 700, 0.05, 'sine'), 80);
  },
};

export function buzz(pattern: number | number[] = 30) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* unsupported (e.g. iOS Safari) */
  }
}

export function speak(text: string) {
  try {
    if (!('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.05;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {
    /* ignore */
  }
}
