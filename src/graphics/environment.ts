import * as THREE from 'three';

/**
 * Baut eine prozedurale Equirectangular-Umgebung (neonfarbene Lichtflächen in
 * dunkler Nacht) und backt daraus per PMREM eine IBL-Karte für PBR-Materialien.
 */
export function createEnvironmentMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');

  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#030712');
  sky.addColorStop(0.32, '#071528');
  sky.addColorStop(0.48, '#14264b');
  sky.addColorStop(0.55, '#391750');
  sky.addColorStop(0.62, '#101d3c');
  sky.addColorStop(0.8, '#050b1a');
  sky.addColorStop(1, '#02040b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  const glow = (x: number, y: number, r: number, color: string, alpha: number): void => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color.replace('ALPHA', String(alpha)));
    g.addColorStop(0.35, color.replace('ALPHA', String(alpha * 0.45)));
    g.addColorStop(1, color.replace('ALPHA', '0'));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };

  glow(width * 0.2, height * 0.38, height * 0.42, 'rgba(70, 225, 255, ALPHA)', 0.95);
  glow(width * 0.2, height * 0.38, height * 0.12, 'rgba(220, 252, 255, ALPHA)', 0.95);
  glow(width * 0.78, height * 0.48, height * 0.46, 'rgba(255, 55, 160, ALPHA)', 0.8);
  glow(width * 0.78, height * 0.47, height * 0.13, 'rgba(255, 190, 230, ALPHA)', 0.75);
  glow(width * 0.53, height * 0.54, height * 0.26, 'rgba(255, 168, 70, ALPHA)', 0.55);
  glow(width * 0.06, height * 0.6, height * 0.25, 'rgba(80, 90, 255, ALPHA)', 0.45);

  const bar = (x: number, y: number, w: number, h: number, color: string): void => {
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.2, color);
    g.addColorStop(0.8, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  };

  bar(width * 0.08, height * 0.3, width * 0.26, 12, 'rgba(150, 245, 255, 0.95)');
  bar(width * 0.64, height * 0.4, width * 0.28, 10, 'rgba(255, 140, 210, 0.9)');
  bar(width * 0.43, height * 0.5, width * 0.16, 7, 'rgba(255, 214, 140, 0.9)');
  bar(width * 0.42, height * 0.16, width * 0.14, 5, 'rgba(120, 160, 255, 0.6)');

  const source = new THREE.CanvasTexture(canvas);
  source.mapping = THREE.EquirectangularReflectionMapping;
  source.colorSpace = THREE.SRGBColorSpace;
  source.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromEquirectangular(source).texture;
  envMap.name = 'procedural-neon-environment';
  pmrem.dispose();
  source.dispose();
  return envMap;
}
