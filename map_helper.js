// map_helper.js
// Génération locale d'une carte météo de France avec canvas (CommonJS).

'use strict';

const { createCanvas } = require('canvas');

// ─── Projection géographique ──────────────────────────────────────────────────
const GEO = { latMin: 42.0, latMax: 51.5, lonMin: -5.2, lonMax: 8.4 };
const W = 750, H = 780, PAD = 35;

function geoToPixel(lat, lon) {
    const x = PAD + (lon - GEO.lonMin) / (GEO.lonMax - GEO.lonMin) * (W - 2 * PAD);
    const y = PAD + (GEO.latMax - lat) / (GEO.latMax - GEO.latMin) * (H - 2 * PAD);
    return { x, y };
}

// ─── Contour simplifié France métropolitaine (lat, lon) ───────────────────────
const FRANCE = [
    [51.03,  2.38], // Dunkerque
    [50.95,  1.85], // Calais
    [50.52,  1.59], // Le Touquet
    [49.92,  1.08], // Dieppe
    [49.49,  0.10], // Le Havre
    [49.18, -0.37], // Caen
    [49.37, -1.15], // Pied est Cotentin
    [49.64, -1.62], // Cherbourg
    [49.48, -1.87], // Pied ouest Cotentin
    [48.65, -2.01], // Saint-Malo
    [48.58, -3.83], // Morlaix (côte nord Bretagne)
    [48.39, -4.48], // Brest (pointe)
    [47.99, -4.10], // Quimper
    [47.75, -3.37], // Lorient
    [47.27, -2.21], // Saint-Nazaire
    [46.16, -1.15], // La Rochelle
    [45.63, -1.02], // Royan
    [44.84, -0.58], // Bordeaux (estuaire)
    [43.49, -1.47], // Bayonne
    [43.37, -1.77], // Hendaye (Pyrénées ouest)
    [42.54,  1.55], // Andorre (milieu Pyrénées)
    [42.69,  2.89], // Perpignan
    [42.52,  3.10], // Port-Vendres
    [43.39,  3.70], // Sète
    [43.30,  5.37], // Marseille
    [43.12,  5.93], // Toulon
    [43.70,  7.27], // Nice
    [43.78,  7.51], // Menton (Alpes-Mar)
    [44.09,  7.60], // Tende
    [44.74,  6.65], // Col de l'Échelle
    [45.83,  6.87], // Massif Mont Blanc
    [46.18,  6.14], // Genève (frontière CH)
    [46.54,  6.30], // Lausanne dir.
    [47.52,  7.56], // Bâle (frontière CH/DE)
    [48.57,  7.75], // Strasbourg
    [49.04,  7.94], // Wissembourg
    [49.46,  6.07], // Luxembourg (frontière)
    [49.70,  4.94], // Sedan
    [50.14,  4.82], // Givet
    [50.36,  3.52], // Valenciennes
    [50.63,  3.07], // Lille
    [51.03,  2.38], // Dunkerque (fermeture)
];

// ─── Couleur selon température ────────────────────────────────────────────────
function tempToColor(t) {
    if (t <= 0)  return '#1a6bcc';
    if (t <= 5)  return '#4d9eee';
    if (t <= 10) return '#7dcfef';
    if (t <= 15) return '#aaeebb';
    if (t <= 20) return '#d4ef80';
    if (t <= 25) return '#f5e642';
    if (t <= 30) return '#f5a623';
    if (t <= 35) return '#e05a00';
    return '#c0392b';
}

// ─── Icône météo (caractère unicode) ─────────────────────────────────────────
function weatherIcon(code) {
    if (code === 0)                 return '☀';  // ☀
    if (code === 1)                 return '🌤'; // 🌤
    if (code === 2)                 return '⛅';  // ⛅
    if (code === 3)                 return '☁';  // ☁
    if (code === 45 || code === 48) return '🌫'; // 🌫
    if (code >= 51 && code <= 55)   return '🌦'; // 🌦
    if (code >= 61 && code <= 65)   return '🌧'; // 🌧
    if (code >= 71 && code <= 75)   return '❄';  // ❄
    if (code >= 80 && code <= 82)   return '🌦'; // 🌦
    if (code >= 95)                 return '⛈';  // ⛈
    return '🌡'; // 🌡
}

// ─── Génération de la carte ───────────────────────────────────────────────────
async function generateWeatherMap(tempsData) {
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');

    // Fond mer (dégradé bleu nuit → bleu profond)
    const seaGrad = ctx.createLinearGradient(0, 0, 0, H);
    seaGrad.addColorStop(0, '#0a2440');
    seaGrad.addColorStop(1, '#163860');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, 0, W, H);

    // Territoire France
    ctx.beginPath();
    FRANCE.forEach(([lat, lon], i) => {
        const { x, y } = geoToPixel(lat, lon);
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.closePath();
    const landGrad = ctx.createLinearGradient(0, H, 0, 0);
    landGrad.addColorStop(0, '#2b5a32');
    landGrad.addColorStop(1, '#3d7a4a');
    ctx.fillStyle = landGrad;
    ctx.fill();
    ctx.strokeStyle = '#5daa6a';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // En-tête
    const dateStr = new Date().toLocaleDateString('fr-FR', {
        day: 'numeric', month: 'long', year: 'numeric',
    });
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, W, 42);
    ctx.fillStyle = '#e8f4fd';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`MÉTÉO DU JOUR  —  ${dateStr}`, W / 2, 21);

    // Marqueurs de villes
    for (const t of tempsData) {
        if (t.lat == null || t.lon == null) continue;
        const { x, y } = geoToPixel(t.lat, t.lon);
        const color = tempToColor(t.current);
        const icon  = weatherIcon(t.weathercode);
        const temp  = Math.round(t.current);

        // Cercle avec ombre
        ctx.shadowColor  = 'rgba(0,0,0,0.6)';
        ctx.shadowBlur   = 8;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 2;
        ctx.beginPath();
        ctx.arc(x, y, 18, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Température (texte sombre sur couleurs claires, blanc sur foncées)
        ctx.fillStyle = (t.current <= 10 || t.current > 30) ? '#ffffff' : '#111111';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${temp}°`, x, y);

        // Icône météo (coin haut-droit du cercle)
        ctx.font = '14px "Segoe UI Emoji", "Apple Color Emoji", serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(icon, x + 14, y - 8);

        // Label ville sur fond semi-transparent
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        const lw = ctx.measureText(t.name).width;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(x - lw / 2 - 3, y + 21, lw + 6, 14);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(t.name, x, y + 22);
    }

    // Légende couleurs
    _drawLegend(ctx);

    return canvas.toBuffer('image/png');
}

function _drawLegend(ctx) {
    const steps = [
        { label: '≤0°',  color: '#1a6bcc' },
        { label: '5°',   color: '#4d9eee' },
        { label: '10°',  color: '#7dcfef' },
        { label: '15°',  color: '#aaeebb' },
        { label: '20°',  color: '#d4ef80' },
        { label: '25°',  color: '#f5e642' },
        { label: '30°',  color: '#f5a623' },
        { label: '≥35°', color: '#c0392b' },
    ];

    const boxW = 26, boxH = 12, gap = 3, lblW = 26;
    const itemW  = boxW + gap + lblW;
    const totalW = steps.length * itemW;
    const sx = (W - totalW) / 2;
    const sy = H - 14;

    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(sx - 6, sy - boxH - 6, totalW + 12, boxH + 20);

    ctx.font = '9px sans-serif';
    ctx.textBaseline = 'top';

    steps.forEach((s, i) => {
        const bx = sx + i * itemW;
        const by = sy - boxH;
        ctx.fillStyle = s.color;
        ctx.fillRect(bx, by, boxW, boxH);
        ctx.strokeStyle = '#888888';
        ctx.lineWidth = 0.5;
        ctx.strokeRect(bx, by, boxW, boxH);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.fillText(s.label, bx + boxW + 2, by + 1);
    });
}

module.exports = { generateWeatherMap };
