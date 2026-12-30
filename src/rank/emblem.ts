/**
 * Rank emblems, built as bevelled metal rather than flat outlines.
 *
 * Every piece (shield, blades, feathers, crown, dumbbell) is a polygon passed through `chisel`, which
 * insets it and shades each bevel facet by the angle it faces, lit from the top left. Returns SVG
 * markup as a string so the app and the icon build script share one source.
 */

type Pt = [number, number];

interface Metal {
  hi: string;
  mid: string;
  lo: string;
  face: string;
}

const METAL = {
  iron: { hi: '#a19c98', mid: '#5f5b58', lo: '#1f1d1c', face: '#45413f' },
  steel: { hi: '#e3e8ee', mid: '#87909a', lo: '#272c32', face: '#66707a' },
  silver: { hi: '#ffffff', mid: '#b9c1ca', lo: '#4a525b', face: '#98a2ad' },
  gold: { hi: '#fff0b8', mid: '#dba23a', lo: '#5e3806', face: '#bd7f1f' },
  obsidian: { hi: '#8d8890', mid: '#2c2a2e', lo: '#000000', face: '#17161a' },
  crimson: { hi: '#ff8a7a', mid: '#c8101c', lo: '#3a0207', face: '#960a14' },
  bone: { hi: '#ffffff', mid: '#e6e1da', lo: '#7d746c', face: '#f4f1ec' },
  locked: { hi: '#48484a', mid: '#2c2c2e', lo: '#111112', face: '#222224' },
} satisfies Record<string, Metal>;

type MetalName = keyof typeof METAL;

const n = (v: number) => v.toFixed(2);
const path = (p: Pt[]) => `M${p.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`;
const mirror = (p: Pt[]): Pt[] => p.map(([x, y]): Pt => [200 - x, y]).reverse();

function mix(a: string, b: string, t: number) {
  const h = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(h(a, i) + (h(b, i) - h(a, i)) * t).toString(16).padStart(2, '0')).join('');
}

const clockwise = (p: Pt[]) => p.reduce((s, [x, y], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0) > 0;

/** Moves every edge inwards by d and re-intersects neighbours. */
function inset(p: Pt[], d: number): Pt[] {
  const edges = p.map(([x, y], i) => {
    const [x2, y2] = p[(i + 1) % p.length];
    const l = Math.hypot(x2 - x, y2 - y) || 1;
    const dx = (x2 - x) / l;
    const dy = (y2 - y) / l;
    return { x: x - dy * d, y: y + dx * d, dx, dy };
  });
  return edges.map((e, i): Pt => {
    const q = edges[(i + edges.length - 1) % edges.length];
    const det = q.dx * e.dy - q.dy * e.dx;
    if (Math.abs(det) < 0.02) return [e.x, e.y];
    const t = ((e.x - q.x) * e.dy - (e.y - q.y) * e.dx) / det;
    return [q.x + q.dx * t, q.y + q.dy * t];
  });
}

function shade(m: Metal, nx: number, ny: number) {
  const v = nx * -0.5 + ny * -0.866; // light direction
  return v > 0 ? mix(m.mid, m.hi, v) : mix(m.mid, m.lo, -v);
}

function chisel(points: Pt[], depth: number, m: Metal, face: string = m.face, outline = '#000') {
  const p = clockwise(points) ? points : [...points].reverse();
  const q = inset(p, depth);
  let s = `<path d="${path(p)}" fill="${m.lo}" stroke="${outline}" stroke-width="2.4" stroke-linejoin="round"/>`;
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const c = shade(m, (b[1] - a[1]) / l, -(b[0] - a[0]) / l);
    s += `<path d="${path([a, b, q[(i + 1) % p.length], q[i]])}" fill="${c}" stroke="${c}" stroke-width=".35"/>`;
  });
  return s + `<path d="${path(q)}" fill="${face}"/>`;
}

const rotate = (p: Pt[], deg: number, cx: number, cy: number, k = 1): Pt[] => {
  const a = (deg * Math.PI) / 180;
  return p.map(([x, y]): Pt => [cx + k * (x * Math.cos(a) - y * Math.sin(a)), cy + k * (x * Math.sin(a) + y * Math.cos(a))]);
};

const box = (x: number, y: number, w: number, h: number, c = 0): Pt[] =>
  c ? [[x + c, y], [x + w - c, y], [x + w, y + c], [x + w, y + h - c], [x + w - c, y + h], [x + c, y + h], [x, y + h - c], [x, y + c]] : [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

/** The dumbbell's parts around 0,0, drawn back to front. Shared with the app logo. */
export const DUMBBELL: Pt[][] = [box(-50, -4.5, 100, 9), box(-43, -15, 11, 30, 2.5), box(32, -15, 11, 30, 2.5), box(-31, -24, 14, 48, 3), box(17, -24, 14, 48, 3)];

const dumbbell = (m: Metal, cx: number, cy: number, k: number) => DUMBBELL.map((p) => chisel(rotate(p, -35, cx, cy, k), 2.6 * k, m)).join('');

// ---------------------------------------------------------------------------
// Shields: right half listed top to bottom, mirrored for the left
// ---------------------------------------------------------------------------

const sym = (half: Pt[]): Pt[] => [...half, ...half.filter(([x]) => x !== 100).map(([x, y]): Pt => [200 - x, y]).reverse()];

const SHIELD = {
  heater: sym([[100, 48], [148, 48], [152, 58], [150, 104], [134, 136], [100, 162]]),
  notched: sym([[100, 40], [124, 50], [150, 44], [157, 62], [153, 106], [136, 138], [100, 166]]),
  war: sym([[100, 36], [120, 48], [152, 38], [160, 58], [150, 78], [155, 106], [136, 142], [100, 172]]),
};

const CREST_BLADE: Pt[] = [[-6, 62], [-6, -78], [0, -96], [6, -78], [6, 62]];
const GUARD: Pt[] = [[-17, 40], [17, 40], [13, 49], [-13, 49]];

const blades = (m: Metal, hilt: Metal) =>
  [-42, 42].map((a) => chisel(rotate(CREST_BLADE, a, 100, 100, 1.24), 4.4, m) + chisel(rotate(GUARD, a, 100, 100, 1.24), 2.4, hilt)).join('');

/** A fan of blade-like feathers. `spread` is the length of the longest. */
function wings(count: number, spread: number, m: Metal, tip: Metal) {
  let s = '';
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1);
    const len = spread * (1 - 0.42 * t);
    const a = ((-46 + 62 * t) * Math.PI) / 180;
    const root: Pt = [132, 82 + t * 34];
    const w = 9.5;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const at = (u: number, v: number): Pt => [root[0] + dx * u - dy * v, root[1] + dy * u + dx * v];
    const f = [at(0, -w), at(len * 0.72, -w * 0.95), at(len, -w * 1.5), at(len * 0.86, w * 0.45), at(len * 0.6, w), at(0, w)];
    const metal = i === 0 ? tip : m;
    s = chisel(f, 3.4, metal) + s;
    s = chisel(mirror(f), 3.4, metal) + s;
  }
  return s;
}

const fins = (m: Metal) => {
  const f: Pt[] = [[140, 58], [174, 46], [168, 72], [178, 84], [160, 98], [164, 116], [138, 132]];
  return chisel(f, 4, m) + chisel(mirror(f), 4, m);
};

const crown = (m: Metal, gem: Metal, big: boolean) => {
  const p = big
    ? sym([[100, 0], [108, 22], [126, 6], [128, 26], [146, 16], [138, 48], [100, 56]])
    : sym([[100, 12], [108, 29], [124, 18], [126, 34], [134, 30], [128, 50], [100, 56]]);
  return chisel(p, 3.6, m) + chisel([[100, 30], [107, 39], [100, 48], [93, 39]], 2.6, gem);
};

const rays = (m: Metal) =>
  Array.from({ length: 18 }, (_, i) => {
    const long = i % 2 === 0;
    return chisel(rotate([[-7, -40], [0, long ? -97 : -82], [7, -40]], i * 20, 100, 100), 2.6, m);
  }).join('');

const chevrons = (count: number, m: Metal, y: number) =>
  Array.from({ length: count }, (_, i) => {
    const yy = y + i * 11;
    const w = 25 - i * 4.5;
    return chisel([[100, yy + 9], [100 + w, yy - 3], [100 + w, yy + 5], [100, yy + 17], [100 - w, yy + 5], [100 - w, yy - 3]], 1.9, m);
  }).join('');

const spikes = (m: Metal) => {
  const top: Pt[] = [[142, 46], [170, 14], [164, 62], [152, 76]];
  const low: Pt[] = [[146, 116], [172, 132], [138, 148]];
  return [top, low].map((f) => chisel(f, 3.4, m) + chisel(mirror(f), 3.4, m)).join('');
};

interface Spec {
  shape: keyof typeof SHIELD;
  rim: MetalName;
  trim?: MetalName;
  field: MetalName;
  charge: MetalName;
  chevrons?: number;
  fins?: MetalName;
  blades?: [MetalName, MetalName];
  wings?: [number, number, MetalName, MetalName];
  spikes?: MetalName;
  crown?: [MetalName, MetalName, boolean];
  rays?: MetalName;
}

const SPECS: Spec[] = [
  { shape: 'heater', rim: 'iron', field: 'obsidian', charge: 'steel' },
  { shape: 'heater', rim: 'iron', field: 'obsidian', charge: 'steel', chevrons: 1 },
  { shape: 'heater', rim: 'steel', field: 'obsidian', charge: 'steel', chevrons: 2 },
  { shape: 'notched', rim: 'steel', field: 'crimson', charge: 'silver', chevrons: 3 },
  { shape: 'notched', rim: 'silver', field: 'crimson', charge: 'bone', chevrons: 3, fins: 'steel' },
  { shape: 'notched', rim: 'silver', field: 'crimson', charge: 'bone', blades: ['steel', 'crimson'] },
  { shape: 'notched', rim: 'silver', trim: 'obsidian', field: 'crimson', charge: 'bone', fins: 'steel', blades: ['silver', 'crimson'] },
  { shape: 'war', rim: 'gold', field: 'crimson', charge: 'bone', wings: [3, 58, 'gold', 'gold'] },
  { shape: 'war', rim: 'gold', trim: 'obsidian', field: 'crimson', charge: 'gold', wings: [4, 66, 'silver', 'gold'] },
  { shape: 'war', rim: 'gold', trim: 'obsidian', field: 'crimson', charge: 'bone', wings: [4, 68, 'gold', 'gold'], crown: ['gold', 'crimson', false] },
  { shape: 'war', rim: 'obsidian', trim: 'crimson', field: 'obsidian', charge: 'crimson', spikes: 'crimson', wings: [4, 66, 'obsidian', 'crimson'] },
  { shape: 'war', rim: 'obsidian', trim: 'gold', field: 'crimson', charge: 'gold', spikes: 'gold', wings: [5, 72, 'obsidian', 'gold'], crown: ['gold', 'crimson', false] },
  { shape: 'war', rim: 'crimson', trim: 'gold', field: 'obsidian', charge: 'gold', blades: ['silver', 'gold'], wings: [5, 76, 'crimson', 'gold'], crown: ['gold', 'crimson', true] },
  { shape: 'war', rim: 'gold', trim: 'crimson', field: 'obsidian', charge: 'bone', rays: 'crimson', wings: [5, 78, 'gold', 'bone'], crown: ['gold', 'crimson', true] },
];

/** SVG inner markup for a 200 × 200 view box. */
export function emblemMarkup(rank: number, locked = false): string {
  const s = SPECS[Math.max(0, Math.min(SPECS.length - 1, rank))];
  const m = (k: MetalName): Metal => (locked ? METAL.locked : METAL[k]);
  const shield = SHIELD[s.shape];
  let out = '';
  if (s.rays) out += rays(m(s.rays));
  if (s.blades) out += blades(m(s.blades[0]), m(s.blades[1]));
  if (s.wings) out += wings(s.wings[0], s.wings[1], m(s.wings[2]), m(s.wings[3]));
  if (s.fins) out += fins(m(s.fins));
  if (s.spikes) out += spikes(m(s.spikes));
  // the body: a heavy outer rim, an optional second band, then a sunken field split down the middle
  out += chisel(shield, 8, m(s.rim));
  const cw = clockwise(shield) ? shield : [...shield].reverse();
  let inner = inset(cw, 8);
  if (s.trim) {
    out += chisel(inner, 4, m(s.trim));
    inner = inset(inner, 4);
  } else inner = inset(inner, 2.5);
  const f = m(s.field);
  const sunk: Metal = { hi: f.lo, mid: mix(f.face, f.lo, 0.55), lo: f.mid, face: f.face };
  out += chisel(inner, 4.5, sunk, f.face);
  const deep = inset(inner, 4.5);
  const right = deep.filter(([x]) => x >= 99.9).sort((a, b) => a[1] - b[1]);
  out += `<path d="${path(right)}" fill="#000" opacity=".28"/>`;
  const y = s.chevrons ? 88 - s.chevrons * 2 : 100;
  out += dumbbell(m(s.charge), 100, y, s.chevrons ? 0.6 : 0.72);
  if (s.chevrons) out += chevrons(s.chevrons, m(s.charge), 116 - s.chevrons * 3);
  if (s.crown) out += crown(m(s.crown[0]), m(s.crown[1]), s.crown[2]);
  return out;
}

/** Early ranks have no wings or crown, so they are cropped tighter to keep the shield a consistent size. */
export const emblemViewBox = (rank: number) => (rank <= 3 ? '36 32 128 144' : rank <= 6 ? '14 8 172 172' : '6 0 188 196');
