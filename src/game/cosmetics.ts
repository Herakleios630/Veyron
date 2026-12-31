export interface ShipSkin {
  id: string;
  name: string;
  subtitle: string;
  price: number;
  hull: number;
  wing: number;
  glow: [number, number, number];
  glowSolid: [number, number, number];
  flame: [number, number, number];
  light: number;
  accent: string;
  swatches: [string, string, string];
}

export const DEFAULT_SKIN_ID = 'classic';

export const SHIP_SKINS: readonly ShipSkin[] = [
  {
    id: 'classic',
    name: 'IRON VEYRON',
    subtitle: 'Klassische Chrom-Stahl-Lackierung mit Cyan-Triebwerken',
    price: 0,
    hull: 0xe9f1ff,
    wing: 0xdde8ff,
    glow: [0.28, 2.3, 3.2],
    glowSolid: [0.35, 2.35, 3.1],
    flame: [0.12, 1.2, 2.1],
    light: 0x62eaff,
    accent: '#62eaff',
    swatches: ['#e9f1ff', '#9fb8d8', '#62eaff'],
  },
  {
    id: 'arctic',
    name: 'ARCTIC SIGNAL',
    subtitle: 'Eisblaue Panzerung, weißglühende Triebwerke',
    price: 250,
    hull: 0xd8f6ff,
    wing: 0xb8ecff,
    glow: [0.75, 2.5, 3.2],
    glowSolid: [0.9, 2.7, 3.3],
    flame: [0.5, 1.9, 2.9],
    light: 0x9ff4ff,
    accent: '#9ff4ff',
    swatches: ['#d8f6ff', '#92d7f2', '#ffffff'],
  },
  {
    id: 'crimson',
    name: 'CRIMSON FANG',
    subtitle: 'Rote Jägerlackierung mit orangefarbenen Flammen',
    price: 350,
    hull: 0xffb6ac,
    wing: 0xff8e84,
    glow: [3.0, 0.75, 0.35],
    glowSolid: [3.1, 0.8, 0.4],
    flame: [2.4, 0.6, 0.2],
    light: 0xff6a3a,
    accent: '#ff7a4d',
    swatches: ['#ffb6ac', '#c9554d', '#ff7a4d'],
  },
  {
    id: 'emerald',
    name: 'TOXIC VENOM',
    subtitle: 'Grüne Bio-Lackierung mit giftigem Leuchten',
    price: 400,
    hull: 0xc4ffd6,
    wing: 0x9cf2bd,
    glow: [0.55, 3.0, 1.25],
    glowSolid: [0.6, 3.1, 1.3],
    flame: [0.3, 2.2, 0.8],
    light: 0x5cff9a,
    accent: '#5cff9a',
    swatches: ['#c4ffd6', '#55b97a', '#5cff9a'],
  },
  {
    id: 'nebula',
    name: 'NEON NEBULA',
    subtitle: 'Magenta-Violetter Neonlook für Nachtschwärmer',
    price: 550,
    hull: 0xf0c8ff,
    wing: 0xd6a6ff,
    glow: [2.8, 0.8, 3.05],
    glowSolid: [2.9, 0.85, 3.15],
    flame: [1.8, 0.5, 2.6],
    light: 0xe070ff,
    accent: '#e070ff',
    swatches: ['#f0c8ff', '#9b6fd6', '#e070ff'],
  },
  {
    id: 'gilded',
    name: 'OMEGA GILDED',
    subtitle: 'Vergoldete Omega-Edition mit warmem Sonnenglühen',
    price: 800,
    hull: 0xffe6a8,
    wing: 0xffd27a,
    glow: [3.1, 2.0, 0.7],
    glowSolid: [3.2, 2.1, 0.75],
    flame: [2.4, 1.5, 0.4],
    light: 0xffc95a,
    accent: '#ffc95a',
    swatches: ['#ffe6a8', '#c99a3d', '#ffc95a'],
  },
];

export function getShipSkin(id: string): ShipSkin {
  return SHIP_SKINS.find((skin) => skin.id === id) ?? SHIP_SKINS[0];
}
