import { skeleton, type PatternDef, type Pose, type Vec } from './engine';

export type FigurePart = 'torso' | 'upperArm' | 'forearm' | 'thigh' | 'shin';

export interface RenderOptions {
  highlight?: FigurePart[];
  accent?: string;
  /** colour for near-side limbs and torso */
  body?: string;
  /** colour for far-side limbs */
  far?: string;
}

const f = (n: number) => n.toFixed(1);
const line = (a: Vec, b: Vec, color: string, w: number) =>
  `<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;

/** Inner SVG markup for one pose (no <svg> wrapper). */
export function renderPose(pose: Pose, opts: RenderOptions = {}, def?: PatternDef): string {
  const s = skeleton(pose);
  const accent = opts.accent ?? '#C8FF2E';
  const body = opts.body ?? '#D9D9D9';
  const far = opts.far ?? '#5A5A5A';
  const hl = new Set(opts.highlight ?? []);
  const c = (part: FigurePart, base: string) => (hl.has(part) ? (base === far ? '#7d9a2c' : accent) : base);

  const parts: string[] = [];
  // far side first
  parts.push(line(s.hipsJ[1], s.knees[1], c('thigh', far), 8));
  parts.push(line(s.knees[1], s.ankles[1], c('shin', far), 7));
  parts.push(line(s.ankles[1], s.toes[1], far, 5));
  parts.push(line(s.shoulders[1], s.elbows[1], c('upperArm', far), 7));
  parts.push(line(s.elbows[1], s.hands[1], c('forearm', far), 6));
  // torso
  const shoulderMid: Vec = s.neck;
  parts.push(line(s.hip, shoulderMid, c('torso', body), 13));
  if ((pose.spread?.[0] ?? 0) > 0) parts.push(line(s.shoulders[0], s.shoulders[1], c('torso', body), 9));
  if ((pose.spread?.[1] ?? 0) > 0) parts.push(line(s.hipsJ[0], s.hipsJ[1], c('torso', body), 9));
  parts.push(`<circle cx="${f(s.head[0])}" cy="${f(s.head[1])}" r="8.5" fill="${body}"/>`);
  // near side
  parts.push(line(s.hipsJ[0], s.knees[0], c('thigh', body), 9));
  parts.push(line(s.knees[0], s.ankles[0], c('shin', body), 8));
  parts.push(line(s.ankles[0], s.toes[0], body, 6));
  parts.push(line(s.shoulders[0], s.elbows[0], c('upperArm', body), 8));
  parts.push(line(s.elbows[0], s.hands[0], c('forearm', body), 7));

  if (def?.load === 'pack') {
    const h = s.hands[0];
    parts.push(`<rect x="${f(h[0] - 7)}" y="${f(h[1] - 2)}" width="14" height="16" rx="3" fill="#2b2b2b" stroke="${accent}" stroke-width="1.2"/>`);
  } else if (def?.load === 'band') {
    const h = s.hands[0];
    const foot = s.ankles[0];
    parts.push(`<path d="M${f(foot[0])} ${f(foot[1] + 1)} Q ${f((foot[0] + h[0]) / 2 + 6)} ${f((foot[1] + h[1]) / 2)} ${f(h[0])} ${f(h[1])}" stroke="${accent}" stroke-width="1.6" fill="none" stroke-dasharray="3 2" opacity="0.8"/>`);
  }
  return parts.join('');
}

export function renderProps(def: PatternDef): string {
  return (def.props ?? [])
    .map((p) => {
      if (p.kind === 'wall') return `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" fill="#1b1b1b" stroke="#2c2c2c"/>`;
      if (p.kind === 'bar') return `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="2" fill="#2a2a2a"/><rect x="${p.x + p.w - 6}" y="${p.y}" width="6" height="${160 - p.y}" fill="#1e1e1e"/>`;
      return `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="3" fill="#1d1d1d" stroke="#333"/>`;
    })
    .join('');
}

/** Fit a 4:3 viewBox around every frame of the pattern. */
export function fitViewBox(def: PatternDef): [number, number, number, number] {
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = 162;
  const pts: Vec[] = [];
  for (const fr of def.frames) {
    const s = skeleton(fr);
    pts.push(s.head, s.neck, s.hip, ...s.shoulders, ...s.elbows, ...s.hands, ...s.knees, ...s.ankles, ...s.toes);
  }
  for (const p of pts) {
    minX = Math.min(minX, p[0]);
    maxX = Math.max(maxX, p[0]);
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  for (const p of def.props ?? []) {
    if (p.kind === 'wall') continue;
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x + p.w);
    minY = Math.min(minY, p.y);
  }
  const pad = 16;
  minX -= pad;
  maxX += pad;
  minY -= pad;
  maxY += 6;
  let w = maxX - minX;
  let h = maxY - minY;
  const aspect = 4 / 3;
  if (w / h < aspect) {
    const nw = h * aspect;
    minX -= (nw - w) / 2;
    w = nw;
  } else {
    const nh = w / aspect;
    minY -= nh - h; // keep the ground anchored at the bottom
    h = nh;
  }
  return [minX, minY, w, h];
}

export function groundMarkup(vb: [number, number, number, number]): string {
  return `<line x1="${f(vb[0])}" y1="160" x2="${f(vb[0] + vb[2])}" y2="160" stroke="#2a2a2a" stroke-width="1.5"/>`;
}
