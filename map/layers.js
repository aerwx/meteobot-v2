// map/layers.js
// Couches de la carte : fond géographique, contour de la France, vent.
// (Le ciel — soleil, nuages, pluie — est dans clouds.js.)

'use strict';

const fs   = require('fs');
const path = require('path');
const { WIDTH, HEIGHT, project } = require('./projection');

const COLORS = {
    sea:        '#79abea',
    neighbours: '#e3ecf9',
    border:     '#c3d2e6',
    franceLand: '#ece6d2', // visible seulement sur la carte simplifiée (sans grille)
    franceEdge: '#3b3f4a',
    deptEdge:   'rgba(30, 33, 42, 0.6)',
    arrow:      '#e3141c',
};

// ─── Fond géographique ───────────────────────────────────────────────────────
let basemap = null;
function loadBasemap() {
    if (!basemap) {
        const file = path.join(__dirname, '..', 'data', 'basemap.json');
        basemap = JSON.parse(fs.readFileSync(file, 'utf8'));
    }
    return basemap;
}

function tracePolygons(ctx, polygons) {
    ctx.beginPath();
    for (const poly of polygons) {
        for (const ring of poly) {
            ring.forEach(([lon, lat], k) => {
                const { x, y } = project(lat, lon);
                k === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
            });
            ctx.closePath();
        }
    }
}

// Trace le contour de la France sans le remplir (pour fill, stroke ou clip).
function traceFrance(ctx) {
    tracePolygons(ctx, loadBasemap().france);
}

function drawBase(ctx) {
    const { neighbours } = loadBasemap();
    ctx.fillStyle = COLORS.sea;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    tracePolygons(ctx, neighbours);
    ctx.fillStyle = COLORS.neighbours;
    ctx.fill('evenodd');
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 0.8;
    ctx.stroke();

    traceFrance(ctx);
    ctx.fillStyle = COLORS.franceLand;
    ctx.fill('evenodd');
}

// Limites des départements : traits fins, limités au territoire (le littoral
// est déjà tracé par drawFranceOutline, à partir de Natural Earth).
function drawDepartements(ctx) {
    const { departements } = loadBasemap();
    if (!departements) return; // basemap.json antérieur : pas de départements
    ctx.save();
    traceFrance(ctx);
    ctx.clip('evenodd');
    tracePolygons(ctx, departements);
    ctx.strokeStyle = COLORS.deptEdge;
    ctx.lineWidth = 0.7;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
}

function drawFranceOutline(ctx) {
    traceFrance(ctx);
    ctx.strokeStyle = COLORS.franceEdge;
    ctx.lineWidth = 1.3;
    ctx.stroke();
}

// ─── Vent ────────────────────────────────────────────────────────────────────
const GUST_MIN    = 40;  // km/h : seules les rafales notables sont affichées
const GUST_STRONG = 60;  // km/h : flèche agrandie

// Flèche rouge (plus grande au-delà de GUST_STRONG), orientée dans le sens où souffle le vent (la direction météo indique d'où il vient).
function drawArrow(ctx, x, y, dirDeg, gusts, showLabel = true) {
    const a = (dirDeg + 180) * Math.PI / 180; // 0° = vers le nord
    const len = gusts >= GUST_STRONG ? 24 : 20;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, -len / 2);
    ctx.lineTo(len * 0.38, len / 2);
    ctx.lineTo(0, len * 0.28);
    ctx.lineTo(-len * 0.38, len / 2);
    ctx.closePath();
    ctx.fillStyle = COLORS.arrow;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fill();
    ctx.restore();

    if (showLabel) {
        const label = String(Math.round(gusts / 5) * 5);
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#ffffff';
        ctx.strokeText(label, x, y + 13);
        ctx.fillStyle = '#111111';
        ctx.fillText(label, x, y + 13);
    }
}

// Une flèche tous les 1,5° (un point de grille sur deux) sur la France et ses
// côtes, là où les rafales atteignent GUST_MIN ; les zones à éviter (villes et leurs étiquettes) sont passées dans `avoid`.
function drawWind(ctx, grid, avoid = []) {
    const inFrance = (x, y) => { traceFrance(ctx); return ctx.isPointInPath(x, y, 'evenodd'); };
    const nearFrance = (x, y) => [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30]]
        .some(([dx, dy]) => inFrance(x + dx, y + dy));

    for (const lat of grid.lats.filter((_, i) => i % 2 === 1)) {
        for (const lon of grid.lons.filter((_, j) => j % 2 === 1)) {
            const { x, y } = project(lat, lon);
            if (!nearFrance(x, y)) continue;
            if (avoid.some(r => x > r.x - 14 && x < r.x + r.w + 14 && y > r.y - 14 && y < r.y + r.h + 14)) continue;
            const cell = grid.cells[grid.lats.indexOf(lat)][grid.lons.indexOf(lon)];
            if (cell.gusts < GUST_MIN) continue;
            drawArrow(ctx, x, y, cell.dir, cell.gusts);
        }
    }
}

module.exports = {
    COLORS, drawBase, traceFrance, drawDepartements, drawFranceOutline, drawWind, drawArrow,
    GUST_MIN, GUST_STRONG, WIDTH, HEIGHT,
};
