export const WORLD = {
  halfWidth: 11.8,
  playerMinZ: -8.6,
  playerMaxZ: 5.4,
  playerY: 4.8,
  spawnZ: -46,
  despawnZ: 15,
  scrollBase: 11.5,
  bulletSpeed: 78,
} as const;

export const CAMERA = {
  fov: 45,
  near: 0.15,
  far: 240,
  height: 30,
  distance: 20,
  lookY: 0.8,
  lookZ: -8,
  parallaxX: 0.12,
  lookParallaxX: 0.2,
} as const;

export const LAYERS = {
  main: 0,
  fx: 2,
} as const;

export const BOSS_EVERY = 4;

export type GameMode = 'title' | 'playing' | 'paused' | 'upgrade' | 'gameover';

export type Rgb = readonly [number, number, number];

export const HDR = {
  cyan: [0.28, 2.3, 3.2] as Rgb,
  cyanSoft: [0.75, 1.9, 2.5] as Rgb,
  ice: [2.4, 3.0, 3.4] as Rgb,
  magenta: [3.2, 0.35, 1.7] as Rgb,
  rose: [3.6, 0.8, 1.5] as Rgb,
  amber: [3.6, 1.45, 0.32] as Rgb,
  gold: [3.4, 2.35, 0.7] as Rgb,
  violet: [1.35, 0.55, 3.4] as Rgb,
  green: [0.45, 2.7, 1.35] as Rgb,
} as const;

export const FOG_COLOR = 0x0a1430;
export const FOG_DENSITY = 0.0105;

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp(t, 0, 1), 3);
}

export function easeInOutQuad(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

export type PlayerMode = 'flight' | 'ground';
