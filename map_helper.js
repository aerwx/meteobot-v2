// map_helper.js
// Carte météo de France générée avec node-canvas :
//   fond Natural Earth → ciel (soleil, nuages, pluie : grille Open-Meteo)
//   → vent → villes suivies avec leur température. Image « carte seule » :
//   titre, date et crédits sont dans le message Discord.

'use strict';

const { createCanvas } = require('canvas');
const { WIDTH: W, HEIGHT: H, project } = require('./map/projection');
const { fetchWeatherGrid } = require('./map/weather_grid');
const layers = require('./map/layers');
const { drawSky } = require('./map/clouds');
const logger = require('./logger');

const DOT_R   = 4;  // point marquant la position exacte de la ville
const LABEL_H = 22; // hauteur des étiquettes « Ville | 12° »

// ─── Couleur selon température ────────────────────────────────────────────────
const TEMP_SCALE = [
    [0,  '#1a6bcc'], [5,  '#4d9eee'], [10, '#7dcfef'], [15, '#9fe3b0'],
    [20, '#d4ef80'], [25, '#f5e642'], [30, '#f5a623'], [35, '#e05a00'],
];
function tempToColor(t) {
    const step = TEMP_SCALE.find(([max]) => t <= max);
    return step ? step[1] : '#c0392b';
}

// ─── Placement des étiquettes sans chevauchement ──────────────────────────────
function _overlaps(a, b) {
    return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

// Essaie plusieurs positions autour du point ; garde la première libre.
function placeLabel(x, y, w, h, taken) {
    const R = DOT_R + 5;
    const candidates = [
        { x: x + R,         y: y - h / 2 },  // droite
        { x: x - R - w,     y: y - h / 2 },  // gauche
        { x: x - w / 2,     y: y - R - h },  // dessus
        { x: x - w / 2,     y: y + R },      // dessous
        { x: x + R - 4,     y: y + R - 4 },  // bas-droite
        { x: x - R - w + 4, y: y + R - 4 },  // bas-gauche
        { x: x + R - 4,     y: y - R - h + 4 }, // haut-droite
        { x: x - R - w + 4, y: y - R - h + 4 }, // haut-gauche
    ].map(c => ({ ...c, w, h }));
    const free = candidates.find(c => !taken.some(t => _overlaps(c, t)));
    return free ?? candidates[0];
}

// ─── Villes ───────────────────────────────────────────────────────────────────
// Calcule positions et étiquettes (sans dessiner) pour que le vent puisse les éviter.
function layoutCities(ctx, tempsData) {
    const cities = tempsData
        .filter(t => t.lat != null && t.lon != null)
        .map(t => ({ ...t, ...project(t.lat, t.lon) }));

    // Les points des villes sont réservés avant de placer la moindre étiquette.
    const taken = cities.map(c => ({ x: c.x - DOT_R - 2, y: c.y - DOT_R - 2, w: DOT_R * 2 + 4, h: DOT_R * 2 + 4 }));

    for (const c of cities) {
        c.temp = `${Math.round(c.current)}°`;
        ctx.font = 'bold 13px sans-serif';
        c.nameW = ctx.measureText(c.name).width + 14;
        ctx.font = 'bold 14px sans-serif';
        c.tempW = ctx.measureText(c.temp).width + 14;
        c.box = placeLabel(c.x, c.y, c.nameW + c.tempW, LABEL_H, taken);
        taken.push(c.box);
    }
    return { cities, taken };
}

function _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

// Étiquette en deux parties : nom (blanc) | température (couleur selon la valeur).
function drawCities(ctx, cities) {
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    for (const c of cities) {
        const b = c.box;
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.35)';
        ctx.shadowBlur = 4;
        ctx.shadowOffsetY = 1;
        _roundRect(ctx, b.x, b.y, b.w, b.h, 5);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.restore();

        ctx.save();
        _roundRect(ctx, b.x, b.y, b.w, b.h, 5);
        ctx.clip();
        ctx.fillStyle = tempToColor(c.current);
        ctx.fillRect(b.x + c.nameW, b.y, c.tempW, b.h);
        ctx.restore();

        _roundRect(ctx, b.x, b.y, b.w, b.h, 5);
        ctx.strokeStyle = 'rgba(30,34,42,0.55)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.font = 'bold 13px sans-serif';
        ctx.fillStyle = '#1d232a';
        ctx.fillText(c.name, b.x + c.nameW / 2, b.y + b.h / 2 + 1);
        ctx.font = 'bold 14px sans-serif';
        ctx.fillStyle = (c.current <= 5 || c.current > 30) ? '#ffffff' : '#111111';
        ctx.fillText(c.temp, b.x + c.nameW + c.tempW / 2, b.y + b.h / 2 + 1);

        ctx.beginPath();
        ctx.arc(c.x, c.y, DOT_R, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#1d232a';
        ctx.lineWidth = 2;
        ctx.stroke();
    }
}

// ─── Génération de la carte ───────────────────────────────────────────────────
// Si la grille Open-Meteo est indisponible, la carte est produite sans les
// couches nuages / pluie / vent (fond + villes uniquement).
async function generateWeatherMap(tempsData) {
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');

    let grid = null;
    try {
        grid = await fetchWeatherGrid();
    } catch (err) {
        logger.warn(`⚠️ Grille météo indisponible, carte simplifiée : ${err.message}`);
    }

    layers.drawBase(ctx);
    if (grid) drawSky(ctx, grid);
    layers.drawDepartements(ctx);
    layers.drawFranceOutline(ctx);

    const { cities, taken } = layoutCities(ctx, tempsData);
    if (grid) layers.drawWind(ctx, grid, taken);
    drawCities(ctx, cities);


    return canvas.toBuffer('image/png');
}

module.exports = { generateWeatherMap };
