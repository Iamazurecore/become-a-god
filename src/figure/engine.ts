/**
 * Minimal 2D articulated figure for exercise demonstrations.
 *
 * Poses are authored as a hip position, a torso angle and absolute targets for
 * hands and feet. Elbows and knees are solved with two-bone IK, so interpolating
 * between poses keeps planted hands/feet planted and limbs at constant length.
 *
 * Angles are in degrees, screen space: 0 = right, 90 = down, -90 = up.
 */

export type Vec = [number, number];
export type Bend = 1 | -1;

export interface Pose {
  hip: Vec;
  torso: number;
  /** head tilt relative to the torso direction */
  head?: number;
  /** [near, far] */
  hands: [Vec, Vec];
  feet: [Vec, Vec];
  /** bend side for [near, far] elbows; default 1 */
  elbows?: [Bend, Bend];
  /** bend side for [near, far] knees; default -1 */
  knees?: [Bend, Bend];
  /** half-width of shoulders / hips for front views (0 = side view) */
  spread?: [number, number];
  /** extra foot rotation in degrees (positive = point toes / rise onto toes) */
  toes?: number;
}

export interface Prop {
  kind: 'box' | 'wall' | 'bar' | 'mat';
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PatternDef {
  frames: Pose[];
  /** seconds spent moving into each frame (same length as frames) */
  move?: number[];
  /** seconds to hold each frame */
  hold?: number[];
  props?: Prop[];
  /** load carried in the hands (backpack / band) */
  load?: 'pack' | 'band';
  view?: 'side' | 'front';
  /** isometric pattern — gently "breathe" instead of moving */
  isometric?: boolean;
}

export const L = {
  torso: 50,
  neck: 15,
  headR: 8.5,
  upperArm: 29,
  forearm: 27,
  thigh: 40,
  shin: 39,
  foot: 9,
} as const;

const rad = (d: number) => (d * Math.PI) / 180;
export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1]];
const polar = (len: number, deg: number): Vec => [len * Math.cos(rad(deg)), len * Math.sin(rad(deg))];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpV = (a: Vec, b: Vec, t: number): Vec => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

function lerpAngle(a: number, b: number, t: number) {
  const d = ((b - a + 540) % 360) - 180;
  return a + d * t;
}

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  return {
    hip: lerpV(a.hip, b.hip, t),
    torso: lerpAngle(a.torso, b.torso, t),
    head: lerp(a.head ?? 0, b.head ?? 0, t),
    hands: [lerpV(a.hands[0], b.hands[0], t), lerpV(a.hands[1], b.hands[1], t)],
    feet: [lerpV(a.feet[0], b.feet[0], t), lerpV(a.feet[1], b.feet[1], t)],
    elbows: t < 0.5 ? a.elbows : b.elbows,
    knees: t < 0.5 ? a.knees : b.knees,
    spread: [lerp(a.spread?.[0] ?? 0, b.spread?.[0] ?? 0, t), lerp(a.spread?.[1] ?? 0, b.spread?.[1] ?? 0, t)],
    toes: lerp(a.toes ?? 0, b.toes ?? 0, t),
  };
}

/** Two-bone IK. Returns the middle joint and the (possibly clamped) end point. */
function solve(root: Vec, target: Vec, l1: number, l2: number, bend: Bend): [Vec, Vec] {
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  const d = Math.hypot(dx, dy);
  const base = Math.atan2(dy, dx);
  const maxReach = l1 + l2 - 0.001;
  const minReach = Math.abs(l1 - l2) + 0.001;
  const clamped = Math.min(Math.max(d, minReach), maxReach);
  const cosA = (l1 * l1 + clamped * clamped - l2 * l2) / (2 * l1 * clamped);
  const a = Math.acos(Math.min(1, Math.max(-1, cosA)));
  const ang = base + bend * a;
  const mid: Vec = [root[0] + l1 * Math.cos(ang), root[1] + l1 * Math.sin(ang)];
  const end: Vec = d > maxReach || d < minReach ? [root[0] + clamped * Math.cos(base), root[1] + clamped * Math.sin(base)] : target;
  return [mid, end];
}

export interface Skeleton {
  head: Vec;
  neck: Vec;
  shoulders: [Vec, Vec];
  hipsJ: [Vec, Vec];
  elbows: [Vec, Vec];
  hands: [Vec, Vec];
  knees: [Vec, Vec];
  ankles: [Vec, Vec];
  toes: [Vec, Vec];
  hip: Vec;
}

export function skeleton(p: Pose, facing: 1 | -1 = 1): Skeleton {
  const neck = add(p.hip, polar(L.torso, p.torso));
  const head = add(neck, polar(L.neck, p.torso + (p.head ?? 0)));
  const [ss, hs] = p.spread ?? [0, 0];
  // perpendicular to torso for front views
  const perp = p.torso + 90;
  const shN = add(neck, polar(ss, perp));
  const shF = add(neck, polar(-ss, perp));
  const hpN = add(p.hip, polar(hs, perp));
  const hpF = add(p.hip, polar(-hs, perp));
  const eb = p.elbows ?? [1, 1];
  const kb = p.knees ?? [-1, -1];
  const [elN, haN] = solve(shN, p.hands[0], L.upperArm, L.forearm, (eb[0] * facing) as Bend);
  const [elF, haF] = solve(shF, p.hands[1], L.upperArm, L.forearm, (eb[1] * facing) as Bend);
  const [knN, anN] = solve(hpN, p.feet[0], L.thigh, L.shin, (kb[0] * facing) as Bend);
  const [knF, anF] = solve(hpF, p.feet[1], L.thigh, L.shin, (kb[1] * facing) as Bend);
  // feet point forward (facing direction) roughly perpendicular to shin
  const toe = (knee: Vec, ankle: Vec): Vec => {
    const shinAng = Math.atan2(ankle[1] - knee[1], ankle[0] - knee[0]);
    const footAng = shinAng - (facing * Math.PI) / 2 + (facing * rad(p.toes ?? 0));
    return [ankle[0] + L.foot * Math.cos(footAng), ankle[1] + L.foot * Math.sin(footAng)];
  };
  return {
    head,
    neck,
    shoulders: [shN, shF],
    hipsJ: [hpN, hpF],
    elbows: [elN, elF],
    hands: [haN, haF],
    knees: [knN, knF],
    ankles: [anN, anF],
    toes: p.spread && p.spread[1] > 3 ? [anN, anF] : [toe(knN, anN), toe(knF, anF)],
    hip: p.hip,
  };
}

export const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/** Pose at a time (seconds) within a looping pattern. */
export function poseAt(def: PatternDef, time: number): { pose: Pose; frameIndex: number } {
  const n = def.frames.length;
  if (n === 1 || def.isometric) {
    const base = def.frames[0];
    const breathe = Math.sin(time * 1.6) * 0.6;
    return { pose: { ...base, hip: [base.hip[0], base.hip[1] + breathe * 0.4], torso: base.torso + breathe * 0.25 }, frameIndex: 0 };
  }
  const move = def.move ?? def.frames.map(() => 0.9);
  const hold = def.hold ?? def.frames.map(() => 0.35);
  const total = move.reduce((s, v) => s + v, 0) + hold.reduce((s, v) => s + v, 0);
  let t = time % total;
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    if (t < hold[i]) return { pose: def.frames[i], frameIndex: i };
    t -= hold[i];
    if (t < move[next]) return { pose: lerpPose(def.frames[i], def.frames[next], easeInOut(t / move[next])), frameIndex: i };
    t -= move[next];
  }
  return { pose: def.frames[0], frameIndex: 0 };
}
