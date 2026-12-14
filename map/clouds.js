// map/clouds.js
// Couche « ciel » de la carte : soleil, nuages en relief, rideaux de pluie,
// pictogrammes de pluie et isolignes de rafales. Calcul pixel par pixel à partir
// de la grille Open-Meteo (couverture basse / moyenne / haute, précipitations).

'use strict';

const { createCanvas } = require('canvas');
const { WIDTH, MAP_H, unproject } = require('./projection');
const { sampleGrid } = require('./weather_grid');
const { traceFrance } = require('./layers');

const SKY = {
    sun:       [246, 188, 36],   // éclaircies
    sunDeep:   [238, 166, 20],
    // Dégradé des nuages, du plus clair (sommets) au plus sombre (nuages bas épais).
    cloudRamp: [
        [0.00, [250, 250, 252]],
        [0.30, [216, 218, 226]],
        [0.65, [164, 168, 186]],
        [1.00, [108, 114, 142]],
    ],
    cloudMid:  [156, 161, 184],  // couleur de légende
    veil:      [236, 238, 245],  // voile de nuages hauts
    rain:      [132, 138, 158],  // rideaux de pluie
    glyph:     'rgba(52, 56, 70, 0.85)',
    contour:   'rgba(30, 32, 38, 0.85)',
};

// ─── Bruit fractal déterministe (même texture d'un jour à l'autre, pas de flicker) ──
function hash(x, y) {
    let h = (x * 374761393 + y * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
const smooth = t => t * t * (3 - 2 * t);
function valueNoise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const tx = smooth(x - xi), ty = smooth(y - yi);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
}
function fbm(x, y, octaves = 5) {
    let sum = 0, amp = 0.5, freq = 1, norm = 0;
    for (let o = 0; o < octaves; o++) {
        sum += amp * valueNoise(x * freq, y * freq);
        norm += amp; amp *= 0.5; freq *= 2.03;
        // rotation de ~37° entre octaves : efface l'aspect « pixels carrés » du bruit
        const nx = x * 0.8 - y * 0.6 + 17.3, ny = x * 0.6 + y * 0.8 + 9.1;
        x = nx; y = ny;
    }
    return sum / norm;
}

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
// Convertit le bruit (≈ gaussien autour de 0.5) en rang ≈ uniforme 0..1 :
// « u < couverture » donne alors une surface nuageuse proportionnelle à la couverture.
const toRank = n => 1 / (1 + Math.exp(-(n - 0.5) / 0.045));

// Les bancs nuageux sont étirés horizontalement (≈ 2,2:1), comme sur une
// image satellite : X compressé, Y inchangé.
const ANISO = 2.0;
// Texture de couverture : décide OÙ sont les nuages (grandes masses + bourgeons).
const coverTex = (X, Y) => fbm(X / 26, Y / 26, 4) * 0.6 + fbm(X / 9 + 31, Y / 9 + 7, 3) * 0.4;
// Texture d'ombrage : décide la TEINTE (blanc → gris-bleu), indépendante de la couverture.
const shadeTex = (X, Y) => fbm(X / 11 + 50, Y / 11 + 80, 4) * 0.7 + fbm(X / 4 + 3, Y / 4 + 61, 3) * 0.3;

function rampColor(ramp, t) {
    for (let k = 1; k < ramp.length; k++) {
        const [t1, c1] = ramp[k];
        if (t <= t1) {
            const [t0, c0] = ramp[k - 1];
            return mix(c0, c1, (t - t0) / (t1 - t0));
        }
    }
    return ramp[ramp.length - 1][1];
}

function skyPixel(i, j, w) {
    const { lat, lon } = unproject(i, j);
    const total  = sampleGrid(w, lat, lon, 'cloud') / 100;
    const low    = sampleGrid(w, lat, lon, 'low') / 100;
    const high   = sampleGrid(w, lat, lon, 'high') / 100;
    const precip = sampleGrid(w, lat, lon, 'precip');
    const X = i / ANISO, Y = j;

    // Couverture totale ; la pluie implique un ciel bouché. Plafond à 96 % :
    // quelques éclaircies restent visibles même sous un ciel couvert.
    const rain  = clamp01((precip - 0.05) / 1.5);
    const thick = Math.min(0.96, Math.max(total, rain > 0 ? 0.95 : 0));

    const u     = toRank(coverTex(X, Y));
    const alpha = smooth(clamp01((thick - (1 - u)) / 0.12)); // bord doux des nuages
    const depth = clamp01((u - (1 - thick)) / 0.4);          // 0 au bord, 1 au cœur

    // Fond : soleil, légèrement marbré.
    let rgb = mix(SKY.sun, SKY.sunDeep, clamp01((fbm(X / 6 + 5, Y / 6 + 9, 3) - 0.4) * 2.2));

    // Voile de nuages hauts : traînées claires horizontales.
    const streak = fbm(X / 30, Y / 5 + 40, 4);
    rgb = mix(rgb, SKY.veil, clamp01(high * (streak - 0.3) * 1.4) * (1 - alpha));

    if (alpha > 0) {
        // Teinte : bruit d'ombrage + nuages bas plus sombres + cœur des masses plus dense.
        const t = clamp01(0.40 + (shadeTex(X, Y) - 0.5) * 2.4 + (low - 0.5) * 0.35 + depth * 0.15 - (1 - depth) * 0.12);
        let c = rampColor(SKY.cloudRamp, t);
        // Fines stries horizontales (aspect stratiforme).
        const st = (fbm(i / 140 + 9, j / 2.2 + 3, 2) - 0.5) * 14;
        c = [c[0] + st, c[1] + st, c[2] + st];
        rgb = mix(rgb, c, alpha);
    }

    // Rideaux de pluie : stries diagonales grises.
    if (rain > 0) {
        const s = fbm((i + j) / 3.5, (i - j) / 45 + 13, 3);
        rgb = mix(rgb, SKY.rain, clamp01(rain * 0.9 + 0.15) * clamp01((s - 0.42) * 3.2));
    }
    return rgb;
}

// Pictogrammes « /// » espacés irrégulièrement dans les zones pluvieuses.
function drawRainGlyphs(ctx, grid) {
    const STEP = 58;
    ctx.strokeStyle = SKY.glyph;
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    for (let gy = 20; gy < MAP_H; gy += STEP) {
        for (let gx = 20; gx < WIDTH; gx += STEP) {
            const x = gx + (hash(gx, gy) - 0.5) * STEP * 0.7;
            const y = gy + (hash(gy, gx) - 0.5) * STEP * 0.7;
            const { lat, lon } = unproject(x, y);
            const precip = sampleGrid(grid, lat, lon, 'precip');
            if (precip < 0.2) continue;
            const n = precip >= 1.5 ? 4 : 3;
            for (let k = 0; k < n; k++) {
                const dx = k * 4;
                ctx.beginPath();
                ctx.moveTo(x + dx + 2.5, y - 5);
                ctx.lineTo(x + dx - 2.5, y + 5);
                ctx.stroke();
            }
        }
    }
}

// ─── Isolignes (marching squares sur une grille fine) ─────────────────────────
// Trace la courbe où `field` vaut `level` : délimite les zones de vent fort.
function drawIsoline(ctx, grid, field, level) {
    const S = 6;
    const cols = Math.ceil(WIDTH / S) + 1, rows = Math.ceil(MAP_H / S) + 1;
    const v = [];
    for (let r = 0; r < rows; r++) {
        v.push([]);
        for (let c = 0; c < cols; c++) {
            const { lat, lon } = unproject(c * S, r * S);
            v[r].push(sampleGrid(grid, lat, lon, field) - level);
        }
    }
    const lerp = (a, b) => a / (a - b);
    ctx.beginPath();
    for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < cols - 1; c++) {
            const a = v[r][c], b = v[r][c + 1], d = v[r + 1][c], e = v[r + 1][c + 1];
            const x = c * S, y = r * S;
            const pts = [];
            if ((a > 0) !== (b > 0)) pts.push([x + lerp(a, b) * S, y]);
            if ((b > 0) !== (e > 0)) pts.push([x + S, y + lerp(b, e) * S]);
            if ((d > 0) !== (e > 0)) pts.push([x + lerp(d, e) * S, y + S]);
            if ((a > 0) !== (d > 0)) pts.push([x, y + lerp(a, d) * S]);
            for (let k = 0; k + 1 < pts.length; k += 2) {
                ctx.moveTo(...pts[k]);
                ctx.lineTo(...pts[k + 1]);
            }
        }
    }
    ctx.strokeStyle = SKY.contour;
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.stroke();
}

const GUST_CONTOUR = 50; // km/h : limite des zones de rafales tracée sur la carte

function drawSky(ctx, grid) {
    const w = WIDTH, h = MAP_H;
    const layer = createCanvas(w, h);
    const lctx = layer.getContext('2d');
    const img = lctx.createImageData(w, h);
    for (let j = 0; j < h; j++) {
        for (let i = 0; i < w; i++) {
            const rgb = skyPixel(i, j, grid);
            const o = (j * w + i) * 4;
            img.data[o] = rgb[0]; img.data[o + 1] = rgb[1]; img.data[o + 2] = rgb[2]; img.data[o + 3] = 255;
        }
    }
    lctx.putImageData(img, 0, 0);

    ctx.save();
    traceFrance(ctx);
    ctx.clip('evenodd');
    ctx.drawImage(layer, 0, 0);
    drawRainGlyphs(ctx, grid);
    drawIsoline(ctx, grid, 'gusts', GUST_CONTOUR);
    ctx.restore();
}

module.exports = { drawSky };
