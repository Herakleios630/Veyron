import * as THREE from 'three';

function clamp255(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function createPlanetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    for (let y = 0; y < 256; y++) {
      const v = y / 255;
      const bandA = Math.sin(v * Math.PI * 5.4 + 0.7) * 0.5 + 0.5;
      const bandB = Math.sin(v * Math.PI * 14.0 + Math.sin(v * 7.0) * 1.8) * 0.5 + 0.5;
      const bandC = Math.sin(v * Math.PI * 27.0 + 1.3) * 0.5 + 0.5;
      const lat = Math.sin(v * Math.PI);
      const r = 22 + 34 * bandA + 22 * bandB + 16 * bandC + 22 * lat;
      const g = 86 + 54 * (1 - bandA * 0.5) + 34 * bandB * lat + 28 * lat;
      const b = 118 + 58 * bandB + 38 * bandC + 36 * lat * (1 - bandB * 0.4);
      ctx.fillStyle = `rgb(${clamp255(r)},${clamp255(g)},${clamp255(b)})`;
      ctx.fillRect(0, y, 512, 1);
    }
    // Weiche Wolkenbänder
    for (let i = 0; i < 46; i++) {
      const x = Math.random() * 512;
      const y = 35 + Math.random() * 186;
      const w = 25 + Math.random() * 110;
      const h = 2 + Math.random() * 7;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(180,255,240,0.13)' : 'rgba(210,170,255,0.10)';
      ctx.beginPath();
      ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Großer Sturm
    ctx.fillStyle = 'rgba(245,225,255,0.38)';
    ctx.beginPath();
    ctx.ellipse(330, 150, 38, 13, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(35,20,80,0.35)';
    ctx.beginPath();
    ctx.ellipse(330, 150, 20, 6, -0.2, 0, Math.PI * 2);
    ctx.fill();
    // Dunkle Pole
    const shade = ctx.createLinearGradient(0, 0, 0, 256);
    shade.addColorStop(0, 'rgba(2,8,20,0.82)');
    shade.addColorStop(0.24, 'rgba(2,8,20,0)');
    shade.addColorStop(0.76, 'rgba(2,8,20,0)');
    shade.addColorStop(1, 'rgba(2,8,20,0.82)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 512, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.name = 'AlienPlanetTexture';
  return texture;
}

/**
 * Erzeugt ein PBR-Set für die grauen, genieteten Metallplattformen der
 * Xenon-Stadt: Albedo mit Plattenfugen & Nieten, Normal Map aus einem
 * Höhenfeld sowie ORM-Map (AO / Roughness / Metalness).
 */
export function createCityMetalSet(): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; ormMap: THREE.CanvasTexture } {
  const S = 256;
  const albedo = document.createElement('canvas');
  albedo.width = S;
  albedo.height = S;
  const actx = albedo.getContext('2d');
  const normal = document.createElement('canvas');
  normal.width = S;
  normal.height = S;
  const nctx = normal.getContext('2d');
  const orm = document.createElement('canvas');
  orm.width = S;
  orm.height = S;
  const octx = orm.getContext('2d');
  if (!actx || !nctx || !octx) {
    const empty = new THREE.CanvasTexture(albedo);
    return { map: empty, normalMap: empty, ormMap: empty };
  }

  actx.fillStyle = '#b9c0cd';
  actx.fillRect(0, 0, S, S);
  // Metallische Färbung / Gebrauchsspuren
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    const w = 3 + Math.random() * 18;
    const h = 1 + Math.random() * 5;
    const light = Math.random() > 0.5;
    actx.fillStyle = light ? `rgba(255,255,255,${0.02 + Math.random() * 0.05})` : `rgba(22,28,44,${0.03 + Math.random() * 0.07})`;
    actx.fillRect(x, y, w, h);
  }
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    actx.strokeStyle = `rgba(20,26,40,${0.08 + Math.random() * 0.12})`;
    actx.lineWidth = 0.7;
    actx.beginPath();
    actx.moveTo(x, y);
    actx.lineTo(x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 18);
    actx.stroke();
  }

  const seam = (x: number, y: number): number => {
    const dx = Math.min(x % 128, 128 - (x % 128));
    const dy = Math.min(y % 128, 128 - (y % 128));
    return Math.min(dx, dy);
  };
  const rivetPoints: Array<[number, number]> = [];
  for (const along of [0, 128]) {
    for (let p = 20; p < 256; p += 56) {
      rivetPoints.push([p, along + 10], [p, (along + 128 - 10) % 256]);
      rivetPoints.push([along + 10, p], [(along + 128 - 10) % 256, p]);
    }
  }

  // Fugen & Nieten in Albedo
  for (const pos of [0, 128]) {
    actx.fillStyle = 'rgba(12,16,28,0.8)';
    actx.fillRect(pos - 1, 0, 3, S);
    actx.fillRect(0, pos - 1, S, 3);
    actx.fillStyle = 'rgba(245,250,255,0.5)';
    actx.fillRect(pos + 2, 0, 1, S);
    actx.fillRect(0, pos + 2, S, 1);
  }
  for (const [rx, ry] of rivetPoints) {
    actx.fillStyle = 'rgba(18,22,34,0.85)';
    actx.beginPath();
    actx.arc(rx, ry, 2.7, 0, Math.PI * 2);
    actx.fill();
    actx.fillStyle = 'rgba(240,246,255,0.75)';
    actx.beginPath();
    actx.arc(rx - 0.8, ry - 0.9, 1.1, 0, Math.PI * 2);
    actx.fill();
  }

  // Höhenfeld für die Normal Map
  const height = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let h = 0.55 + 0.05 * Math.sin(x * 0.12 + y * 0.07) + 0.04 * Math.sin(y * 0.2 - x * 0.05);
      const sd = seam(x, y);
      if (sd < 2.4) h -= 0.34 * (1 - sd / 2.4);
      for (const [rx, ry] of rivetPoints) {
        const dx = Math.min(Math.abs(x - rx), S - Math.abs(x - rx));
        const dy = Math.min(Math.abs(y - ry), S - Math.abs(y - ry));
        const d2 = dx * dx + dy * dy;
        if (d2 < 20) h += 0.26 * Math.exp(-d2 / 7);
      }
      height[y * S + x] = h;
    }
  }
  const nImg = nctx.createImageData(S, S);
  const ormImg = octx.createImageData(S, S);
  const at = (x: number, y: number): number => height[((y + S) % S) * S + ((x + S) % S)];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const idx = (y * S + x) * 4;
      const dx = (at(x - 1, y) - at(x + 1, y)) * 3.2;
      const dy = (at(x, y - 1) - at(x, y + 1)) * 3.2;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      nImg.data[idx] = clamp255((dx * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = clamp255((dy * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = clamp255((inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;

      const sd = seam(x, y);
      const grime = 0.5 + 0.5 * Math.sin(x * 0.19 + y * 0.31) * Math.sin(y * 0.13 - x * 0.07);
      const groove = sd < 2.4 ? 1 - sd / 2.4 : 0;
      let rough = 0.36 + grime * 0.16 + groove * 0.3;
      let metal = 0.92 - groove * 0.38;
      let ao = 1 - groove * 0.35;
      for (const [rx, ry] of rivetPoints) {
        const ddx = Math.min(Math.abs(x - rx), S - Math.abs(x - rx));
        const ddy = Math.min(Math.abs(y - ry), S - Math.abs(y - ry));
        const d2 = ddx * ddx + ddy * ddy;
        if (d2 < 14) {
          const bump = Math.exp(-d2 / 6);
          rough += bump * 0.12;
          ao -= bump * 0.18;
        }
      }
      ormImg.data[idx] = clamp255(ao * 255);
      ormImg.data[idx + 1] = clamp255(rough * 255);
      ormImg.data[idx + 2] = clamp255(metal * 255);
      ormImg.data[idx + 3] = 255;
    }
  }
  nctx.putImageData(nImg, 0, 0);
  octx.putImageData(ormImg, 0, 0);

  const make = (canvas: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return { map: make(albedo, true), normalMap: make(normal, false), ormMap: make(orm, false) };
}

export function createMoonTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#3b4058';
    ctx.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 260; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 128;
      const a = 0.04 + Math.random() * 0.1;
      ctx.fillStyle = Math.random() > 0.5 ? `rgba(180,190,225,${a})` : `rgba(8,10,24,${a})`;
      ctx.fillRect(x, y, 2 + Math.random() * 10, 1 + Math.random() * 5);
    }
    for (let i = 0; i < 24; i++) {
      const x = Math.random() * 256;
      const y = 14 + Math.random() * 100;
      const r = 3 + Math.random() * 11;
      const crater = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, r * 0.1, x, y, r);
      crater.addColorStop(0, 'rgba(10,12,26,0.55)');
      crater.addColorStop(0.7, 'rgba(95,104,142,0.28)');
      crater.addColorStop(1, 'rgba(160,172,210,0.08)');
      ctx.fillStyle = crater;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const shade = ctx.createLinearGradient(0, 0, 0, 128);
    shade.addColorStop(0, 'rgba(2,6,16,0.8)');
    shade.addColorStop(0.3, 'rgba(2,6,16,0)');
    shade.addColorStop(0.7, 'rgba(2,6,16,0)');
    shade.addColorStop(1, 'rgba(2,6,16,0.8)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 256, 128);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.name = 'AsteroidMoonTexture';
  return texture;
}
