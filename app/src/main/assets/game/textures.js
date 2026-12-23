// Ashfall Procedural PBR Texture & Particle Sprite Generator
(function (global) {
  'use strict';

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function valueNoise2D(size, grid, seed) {
    const rng = mulberry32(seed);
    const g = new Float32Array((grid + 1) * (grid + 1));
    for (let y = 0; y <= grid; y++) {
      for (let x = 0; x <= grid; x++) {
        g[y * (grid + 1) + x] = rng();
      }
    }
    // Tile edges
    for (let i = 0; i <= grid; i++) {
      g[i * (grid + 1) + grid] = g[i * (grid + 1)];
      g[grid * (grid + 1) + i] = g[i];
    }
    const out = new Float32Array(size * size);
    const scale = grid / size;
    for (let y = 0; y < size; y++) {
      const fy = y * scale;
      const y0 = Math.floor(fy);
      const ty = fy - y0;
      const sy = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < size; x++) {
        const fx = x * scale;
        const x0 = Math.floor(fx);
        const tx = fx - x0;
        const sx = tx * tx * (3 - 2 * tx);
        const i00 = g[y0 * (grid + 1) + x0];
        const i10 = g[y0 * (grid + 1) + x0 + 1];
        const i01 = g[(y0 + 1) * (grid + 1) + x0];
        const i11 = g[(y0 + 1) * (grid + 1) + x0 + 1];
        const a = i00 + (i10 - i00) * sx;
        const b = i01 + (i11 - i01) * sx;
        out[y * size + x] = a + (b - a) * sy;
      }
    }
    return out;
  }

  function fbm(size, seed, octaves) {
    const out = new Float32Array(size * size);
    let amp = 0.5;
    let norm = 0;
    let grid = 4;
    for (let o = 0; o < octaves; o++) {
      const n = valueNoise2D(size, grid, seed + o * 97);
      for (let i = 0; i < out.length; i++) out[i] += n[i] * amp;
      norm += amp;
      amp *= 0.5;
      grid = Math.min(size, grid * 2);
    }
    for (let i = 0; i < out.length; i++) out[i] /= norm;
    return out;
  }

  function configureTexture(canvas, repeatX, repeatY, isColor) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX || 1, repeatY || 1);
    tex.anisotropy = 4;
    if (isColor) {
      tex.encoding = THREE.sRGBEncoding;
    }
    tex.needsUpdate = true;
    return tex;
  }

  function makeConcreteSet(baseRGB, seed, weatheredAmount) {
    const size = 256;
    const n1 = fbm(size, seed, 5);
    const n2 = fbm(size, seed + 511, 4);
    const cMap = makeCanvas(size, size);
    const cBump = makeCanvas(size, size);
    const cRough = makeCanvas(size, size);
    const ctxM = cMap.getContext('2d');
    const ctxB = cBump.getContext('2d');
    const ctxR = cRough.getContext('2d');
    const imgM = ctxM.createImageData(size, size);
    const imgB = ctxB.createImageData(size, size);
    const imgR = ctxR.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      const rainStreak = Math.sin((y / size) * Math.PI * 2) * 0.05;
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        const v = n1[i];
        const g = n2[i];
        // Horizontal panel seams & vertical rain grime
        const seamH = (y % 64 < 2 || y % 128 < 3) ? -22 : 0;
        const seamV = (x % 128 < 2) ? -14 : 0;
        const streak = (g > 0.62 ? -24 * (y / size) * weatheredAmount : 0) + rainStreak * 15;
        const grime = (v - 0.5) * 48 * weatheredAmount + (g - 0.5) * 26;
        const idx = i * 4;
        imgM.data[idx] = Math.max(0, Math.min(255, baseRGB[0] + grime + seamH + seamV + streak));
        imgM.data[idx + 1] = Math.max(0, Math.min(255, baseRGB[1] + grime * 0.96 + seamH + seamV + streak));
        imgM.data[idx + 2] = Math.max(0, Math.min(255, baseRGB[2] + grime * 0.88 + seamH + seamV + streak));
        imgM.data[idx + 3] = 255;

        const bVal = Math.max(0, Math.min(255, 128 + (v - 0.5) * 140 + seamH * 3 + seamV * 2));
        imgB.data[idx] = imgB.data[idx + 1] = imgB.data[idx + 2] = bVal;
        imgB.data[idx + 3] = 255;

        const rVal = Math.max(150, Math.min(250, 210 + (g - 0.5) * 65 - (streak < -8 ? 25 : 0)));
        imgR.data[idx] = imgR.data[idx + 1] = imgR.data[idx + 2] = rVal;
        imgR.data[idx + 3] = 255;
      }
    }
    ctxM.putImageData(imgM, 0, 0);
    ctxB.putImageData(imgB, 0, 0);
    ctxR.putImageData(imgR, 0, 0);

    // Add cracks & bullet pockmarks
    const rng = mulberry32(seed + 199);
    ctxM.strokeStyle = 'rgba(32,28,24,0.55)';
    ctxB.strokeStyle = 'rgba(20,20,20,0.85)';
    for (let k = 0; k < 5; k++) {
      let cx = rng() * size;
      let cy = rng() * size;
      ctxM.lineWidth = 1 + rng() * 1.4;
      ctxB.lineWidth = 2;
      ctxM.beginPath();
      ctxB.beginPath();
      ctxM.moveTo(cx, cy);
      ctxB.moveTo(cx, cy);
      for (let s = 0; s < 6; s++) {
        cx += (rng() - 0.5) * 34;
        cy += rng() * 24;
        ctxM.lineTo(cx, cy);
        ctxB.lineTo(cx, cy);
      }
      ctxM.stroke();
      ctxB.stroke();
    }
    // Scorch / bullet chips
    for (let k = 0; k < 18; k++) {
      const px = rng() * size;
      const py = rng() * size;
      const pr = 1.5 + rng() * 3.5;
      ctxM.fillStyle = 'rgba(28,24,20,0.45)';
      ctxM.beginPath();
      ctxM.arc(px, py, pr, 0, Math.PI * 2);
      ctxM.fill();
      ctxB.fillStyle = 'rgba(10,10,10,0.9)';
      ctxB.beginPath();
      ctxB.arc(px, py, pr, 0, Math.PI * 2);
      ctxB.fill();
    }

    return {
      map: configureTexture(cMap, 1, 1, true),
      bumpMap: configureTexture(cBump, 1, 1, false),
      roughnessMap: configureTexture(cRough, 1, 1, false)
    };
  }

  function makeBuildingFacade(baseRGB, windowColor, seed, damage) {
    const size = 256;
    const base = makeConcreteSet(baseRGB, seed, 1.15);
    const cMap = base.map.image;
    const ctxM = cMap.getContext('2d');
    const cBump = base.bumpMap.image;
    const ctxB = cBump.getContext('2d');
    const cRough = base.roughnessMap.image;
    const ctxR = cRough.getContext('2d');
    const rng = mulberry32(seed + 777);

    // Draw dusty mortar bands
    ctxM.fillStyle = 'rgba(42,36,30,0.22)';
    for (let row = 0; row < 4; row++) {
      ctxM.fillRect(0, row * 64 + 60, size, 4);
    }

    // Blown-out weathered windows
    const cols = 4;
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = c * 64 + 14;
        const wy = r * 64 + 12;
        const ww = 36;
        const wh = 38;
        // Soot stain above window
        const grad = ctxM.createLinearGradient(0, wy - 14, 0, wy + 8);
        grad.addColorStop(0, 'rgba(20,18,16,0)');
        grad.addColorStop(1, 'rgba(20,18,16,' + (damage * 0.42).toFixed(2) + ')');
        ctxM.fillStyle = grad;
        ctxM.fillRect(wx - 4, wy - 14, ww + 8, 22);

        // Recessed frame
        ctxM.fillStyle = 'rgba(48,44,38,0.9)';
        ctxM.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
        // Dark interior / broken glass
        ctxM.fillStyle = windowColor;
        ctxM.fillRect(wx, wy, ww, wh);
        // Inner dark shadow
        ctxM.fillStyle = 'rgba(6,8,10,0.65)';
        ctxM.fillRect(wx, wy, ww, 10);
        // Window mullions if not blown out
        if (rng() > damage * 0.85) {
          ctxM.fillStyle = 'rgba(72,68,62,0.85)';
          ctxM.fillRect(wx + ww * 0.5 - 1.5, wy, 3, wh);
          ctxM.fillRect(wx, wy + wh * 0.5 - 1.5, ww, 3);
        } else {
          // Jagged shattered glass shard triangle
          ctxM.fillStyle = 'rgba(95,112,118,0.45)';
          ctxM.beginPath();
          ctxM.moveTo(wx, wy + wh);
          ctxM.lineTo(wx + 12, wy + wh - 10);
          ctxM.lineTo(wx + 18, wy + wh);
          ctxM.closePath();
          ctxM.fill();
        }
        // Sill
        ctxM.fillStyle = 'rgba(130,122,108,0.85)';
        ctxM.fillRect(wx - 5, wy + wh, ww + 10, 5);

        ctxB.fillStyle = '#141414';
        ctxB.fillRect(wx, wy, ww, wh);
        ctxR.fillStyle = '#383838';
        ctxR.fillRect(wx, wy, ww, wh);
      }
    }

    base.map.needsUpdate = true;
    base.bumpMap.needsUpdate = true;
    base.roughnessMap.needsUpdate = true;
    return base;
  }

  function makeGroundSet(seed) {
    const size = 256;
    const n1 = fbm(size, seed, 5);
    const n2 = fbm(size, seed + 223, 4);
    const nPuddle = fbm(size, seed + 881, 4);
    const cMap = makeCanvas(size, size);
    const cRough = makeCanvas(size, size);
    const cBump = makeCanvas(size, size);
    const ctxM = cMap.getContext('2d');
    const ctxR = cRough.getContext('2d');
    const ctxB = cBump.getContext('2d');
    const imgM = ctxM.createImageData(size, size);
    const imgR = ctxR.createImageData(size, size);
    const imgB = ctxB.createImageData(size, size);

    for (let i = 0; i < size * size; i++) {
      const a = n1[i];
      const b = n2[i];
      const p = nPuddle[i];
      const idx = i * 4;
      // Dusty mud / crushed rubble dirt palette (matches ref city & mud photos)
      const isPuddle = p > 0.67;
      let r = 98 + (a - 0.5) * 42 + (b - 0.5) * 28;
      let g = 89 + (a - 0.5) * 38 + (b - 0.5) * 24;
      let bl = 76 + (a - 0.5) * 32 + (b - 0.5) * 18;
      let rough = 228 + (b - 0.5) * 35;
      let bump = 128 + (a - 0.5) * 140 + (b - 0.5) * 80;

      if (a > 0.62) {
        // Lighter dusty stone/concrete grit
        r += 18; g += 16; bl += 14;
      }
      if (isPuddle) {
        const t = Math.min(1, (p - 0.67) * 9.0);
        r = r * (1 - t) + 42 * t;
        g = g * (1 - t) + 45 * t;
        bl = bl * (1 - t) + 48 * t;
        rough = rough * (1 - t) + 28 * t;
        bump = bump * (1 - t) + 128 * t;
      }

      imgM.data[idx] = Math.max(0, Math.min(255, r));
      imgM.data[idx + 1] = Math.max(0, Math.min(255, g));
      imgM.data[idx + 2] = Math.max(0, Math.min(255, bl));
      imgM.data[idx + 3] = 255;

      const rv = Math.max(20, Math.min(255, rough));
      imgR.data[idx] = imgR.data[idx + 1] = imgR.data[idx + 2] = rv;
      imgR.data[idx + 3] = 255;

      const bv = Math.max(0, Math.min(255, bump));
      imgB.data[idx] = imgB.data[idx + 1] = imgB.data[idx + 2] = bv;
      imgB.data[idx + 3] = 255;
    }

    ctxM.putImageData(imgM, 0, 0);
    ctxR.putImageData(imgR, 0, 0);
    ctxB.putImageData(imgB, 0, 0);

    return {
      map: configureTexture(cMap, 18, 18, true),
      roughnessMap: configureTexture(cRough, 18, 18, false),
      bumpMap: configureTexture(cBump, 18, 18, false)
    };
  }

  function makeRoadSet(seed) {
    const size = 256;
    const n = fbm(size, seed, 5);
    const cMap = makeCanvas(size, size);
    const cRough = makeCanvas(size, size);
    const ctxM = cMap.getContext('2d');
    const ctxR = cRough.getContext('2d');
    const imgM = ctxM.createImageData(size, size);
    const imgR = ctxR.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        const v = n[i];
        const edgeDust = Math.abs(x - 128) / 128;
        const dust = Math.pow(edgeDust, 2.2) * 38;
        const idx = i * 4;
        let r = 64 + (v - 0.5) * 28 + dust;
        let g = 62 + (v - 0.5) * 26 + dust * 0.9;
        let b = 59 + (v - 0.5) * 24 + dust * 0.72;
        // Faded dashed center line
        if (Math.abs(x - 128) < 4 && (y % 64) < 32 && v > 0.35) {
          r += 72; g += 66; b += 48;
        }
        imgM.data[idx] = Math.min(255, Math.max(0, r));
        imgM.data[idx + 1] = Math.min(255, Math.max(0, g));
        imgM.data[idx + 2] = Math.min(255, Math.max(0, b));
        imgM.data[idx + 3] = 255;

        const rv = Math.min(250, Math.max(120, 195 + (v - 0.5) * 70));
        imgR.data[idx] = imgR.data[idx + 1] = imgR.data[idx + 2] = rv;
        imgR.data[idx + 3] = 255;
      }
    }
    ctxM.putImageData(imgM, 0, 0);
    ctxR.putImageData(imgR, 0, 0);
    return {
      map: configureTexture(cMap, 1, 10, true),
      roughnessMap: configureTexture(cRough, 1, 10, false)
    };
  }

  function makeWoodTexture(seed, rBase, gBase, bBase) {
    const size = 128;
    const n = fbm(size, seed, 4);
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        const grain = Math.sin((y * 0.32) + n[i] * 7.5) * 0.5 + 0.5;
        const idx = i * 4;
        img.data[idx] = Math.max(0, Math.min(255, rBase + (grain - 0.5) * 38));
        img.data[idx + 1] = Math.max(0, Math.min(255, gBase + (grain - 0.5) * 28));
        img.data[idx + 2] = Math.max(0, Math.min(255, bBase + (grain - 0.5) * 20));
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return configureTexture(c, 1, 1, true);
  }

  function makeMetalTexture(seed, baseHex) {
    const size = 128;
    const n = fbm(size, seed, 4);
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const rB = (baseHex >> 16) & 255;
    const gB = (baseHex >> 8) & 255;
    const bB = baseHex & 255;
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      const brush = (Math.sin(y * 1.9) * 0.5) * 6;
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        const d = (n[i] - 0.5) * 28 + brush;
        const idx = i * 4;
        img.data[idx] = Math.max(0, Math.min(255, rB + d));
        img.data[idx + 1] = Math.max(0, Math.min(255, gB + d));
        img.data[idx + 2] = Math.max(0, Math.min(255, bB + d));
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return configureTexture(c, 1, 1, true);
  }

  function makeRustTexture(seed) {
    const size = 128;
    const n = fbm(size, seed, 5);
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
      const v = n[i];
      const idx = i * 4;
      const isRust = v > 0.48;
      const r = isRust ? 108 + (v - 0.5) * 70 : 72 + (v - 0.5) * 25;
      const g = isRust ? 62 + (v - 0.5) * 40 : 74 + (v - 0.5) * 25;
      const b = isRust ? 44 + (v - 0.5) * 25 : 70 + (v - 0.5) * 22;
      img.data[idx] = Math.max(0, Math.min(255, r));
      img.data[idx + 1] = Math.max(0, Math.min(255, g));
      img.data[idx + 2] = Math.max(0, Math.min(255, b));
      img.data[idx + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return configureTexture(c, 1, 1, true);
  }

  function makeCamoTexture(seed, colors) {
    const size = 128;
    const n1 = fbm(size, seed, 4);
    const n2 = fbm(size, seed + 131, 3);
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
      const v = n1[i];
      const weave = ((i % 4 === 0) ? -5 : 4) + (n2[i] - 0.5) * 16;
      const col = v < 0.36 ? colors[0] : (v < 0.58 ? colors[1] : (v < 0.78 ? colors[2] : colors[3]));
      const idx = i * 4;
      img.data[idx] = Math.max(0, Math.min(255, col[0] + weave));
      img.data[idx + 1] = Math.max(0, Math.min(255, col[1] + weave));
      img.data[idx + 2] = Math.max(0, Math.min(255, col[2] + weave));
      img.data[idx + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return configureTexture(c, 1, 1, true);
  }

  // Billowy volumetric-style grey-white smoke sprite inspired by reference smoke photo
  function makeSmokeTexture(seed) {
    const size = 128;
    const n1 = fbm(size, seed, 5);
    const n2 = fbm(size, seed + 409, 4);
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const half = size * 0.5;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (x - half) / half;
        const dy = (y - half) / half;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const i = y * size + x;
        const billow = n1[i] * 0.7 + n2[i] * 0.3;
        const falloff = Math.max(0, 1 - dist * (1.12 - billow * 0.34));
        const alpha = Math.pow(falloff, 1.35) * (0.68 + billow * 0.35);
        // Self-shadowing: darker underside, bright top billows
        const light = 0.55 + (1 - y / size) * 0.25 + (billow - 0.45) * 0.55;
        const tone = Math.max(70, Math.min(238, Math.floor(light * 215)));
        const idx = i * 4;
        img.data[idx] = tone;
        img.data[idx + 1] = Math.max(68, tone - 2);
        img.data[idx + 2] = Math.max(66, tone - 4);
        img.data[idx + 3] = Math.max(0, Math.min(255, Math.floor(alpha * 255)));
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeMuzzleFlashTexture() {
    const size = 128;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, size, size);
    const half = size / 2;
    const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
    grad.addColorStop(0, 'rgba(255,255,240,1)');
    grad.addColorStop(0.22, 'rgba(255,212,110,0.95)');
    grad.addColorStop(0.55, 'rgba(255,130,30,0.45)');
    grad.addColorStop(1, 'rgba(255,80,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Star spikes
    ctx.fillStyle = 'rgba(255,235,170,0.9)';
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.translate(half, half);
      ctx.rotate((i * Math.PI) / 3 + 0.15);
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(half * (0.75 + (i % 2) * 0.2), 0);
      ctx.lineTo(0, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeCloudTexture(seed) {
    const size = 256;
    const n = fbm(size, seed, 5);
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const half = size * 0.5;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (x - half) / half;
        const dy = (y - half) / half;
        const r = Math.sqrt(dx * dx + dy * dy);
        const i = y * size + x;
        const a = Math.max(0, 1 - r * 1.05) * Math.max(0, (n[i] - 0.34) * 2.1);
        const shade = Math.floor(205 + (n[i] - 0.4) * 65 - (y / size) * 28);
        const idx = i * 4;
        img.data[idx] = Math.max(150, Math.min(255, shade));
        img.data[idx + 1] = Math.max(148, Math.min(255, shade - 4));
        img.data[idx + 2] = Math.max(142, Math.min(255, shade - 10));
        img.data[idx + 3] = Math.max(0, Math.min(210, Math.floor(a * 175)));
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeSandbagTexture() {
    const size = 128;
    const n = fbm(size, 404, 4);
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        const weave = ((x % 4 < 2) ^ (y % 4 < 2)) ? 8 : -8;
        const d = (n[i] - 0.5) * 34 + weave;
        const idx = i * 4;
        img.data[idx] = Math.max(0, Math.min(255, 146 + d));
        img.data[idx + 1] = Math.max(0, Math.min(255, 130 + d));
        img.data[idx + 2] = Math.max(0, Math.min(255, 102 + d));
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return configureTexture(c, 1, 1, true);
  }

  function createLibrary() {
    return {
      ground: makeGroundSet(101),
      road: makeRoadSet(202),
      concreteDust: makeConcreteSet([164, 152, 132], 11, 1.0),
      concreteDark: makeConcreteSet([108, 102, 95], 23, 1.25),
      concreteRubble: makeConcreteSet([132, 126, 118], 37, 1.3),
      facadeIntactA: makeBuildingFacade([172, 158, 136], '#1c1f22', 41, 0.35),
      facadeRuinedA: makeBuildingFacade([150, 136, 116], '#111010', 53, 0.9),
      facadeRuinedB: makeBuildingFacade([124, 118, 112], '#0f0e0e', 67, 0.95),
      facadeIntactB: makeBuildingFacade([140, 134, 122], '#1d2226', 79, 0.45),
      wood: makeWoodTexture(31, 112, 74, 48),
      woodDark: makeWoodTexture(39, 88, 60, 40),
      gunMetal: makeMetalTexture(88, 0x3b3f44),
      gunSteel: makeMetalTexture(92, 0x626870),
      rust: makeRustTexture(71),
      sandbag: makeSandbagTexture(),
      allyCamo: makeCamoTexture(501, [[58, 66, 52], [82, 86, 68], [108, 104, 82], [44, 48, 40]]),
      enemyCamo: makeCamoTexture(601, [[52, 46, 44], [76, 64, 56], [96, 78, 64], [38, 34, 34]]),
      smoke: makeSmokeTexture(701),
      smokeDark: makeSmokeTexture(733),
      muzzleFlash: makeMuzzleFlashTexture(),
      cloud: makeCloudTexture(809)
    };
  }

  global.AshfallTextures = { createLibrary };
})(window);
