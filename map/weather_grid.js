// map/weather_grid.js
// Récupère une grille de prévisions Open-Meteo sur toute la zone de la carte
// (nuages, pluie, vent, rafales) pour une heure donnée, puis l'interpole.

'use strict';

const fs    = require('fs');
const path  = require('path');
const { getWithRetry } = require('../http_retry');
const logger = require('../logger');
const { BOUNDS } = require('./projection');

const STEP        = 0.75;  // pas de la grille en degrés (~280 points : reste sous les quotas gratuits)
const BATCH_SIZE  = 100;   // points par requête (limite la longueur d'URL)
const CACHE_TTL   = 60 * 60 * 1000;
const TARGET_HOUR = 14;    // heure de la prévision affichée (après-midi)

const HOURLY_VARS = [
    'cloud_cover', 'cloud_cover_low', 'cloud_cover_mid', 'cloud_cover_high', 'precipitation',
    'wind_speed_10m', 'wind_direction_10m', 'wind_gusts_10m'];

// Cache mémoire + disque : un redémarrage du bot ne retélécharge pas la grille.
const CACHE_FILE = path.join(__dirname, '..', '.cache', 'weather-grid.json');
let cache = null; // { key, expires, grid }

function readDiskCache() {
    try {
        return JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
    } catch {
        return null; // pas de cache ou cache illisible : on retélécharge
    }
}

function writeDiskCache(entry) {
    try {
        fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true });
        fs.writeFileSync(CACHE_FILE, JSON.stringify(entry));
    } catch (err) {
        logger.warn(`⚠️ Cache de la grille non écrit : ${err.message}`);
    }
}

function buildAxis(min, max) {
    const values = [];
    for (let v = min; v <= max + 1e-9; v += STEP) values.push(+v.toFixed(3));
    return values;
}

async function fetchBatch(points) {
    const url = 'https://api.open-meteo.com/v1/forecast'
        + `?latitude=${points.map(p => p.lat).join(',')}`
        + `&longitude=${points.map(p => p.lon).join(',')}`
        + `&hourly=${HOURLY_VARS.join(',')}`
        + '&forecast_days=1&timezone=Europe%2FParis';
    const res = await getWithRetry(url, { timeout: 15000, label: 'Open-Meteo (grille)' });
    return Array.isArray(res.data) ? res.data : [res.data];
}

// Retourne { lats, lons, hour, cells[i][j] } où cells[i][j] = valeurs au point (lats[i], lons[j]).
async function fetchWeatherGrid(hour = TARGET_HOUR) {
    const key = `v2-${new Date().toDateString()}-${hour}`; // v2 : bump si HOURLY_VARS change
    if (!cache) cache = readDiskCache();
    if (cache && cache.key === key && cache.expires > Date.now()) return cache.grid;

    const lats = buildAxis(BOUNDS.latMin, BOUNDS.latMax);
    const lons = buildAxis(BOUNDS.lonMin, BOUNDS.lonMax);
    const points = [];
    for (const lat of lats) for (const lon of lons) points.push({ lat, lon });

    const results = [];
    for (let i = 0; i < points.length; i += BATCH_SIZE) {
        results.push(...await fetchBatch(points.slice(i, i + BATCH_SIZE)));
    }
    if (results.length !== points.length) {
        throw new Error(`Grille incomplète : ${results.length}/${points.length} points`);
    }

    const cells = lats.map(() => []);
    results.forEach((r, k) => {
        const h = r.hourly;
        const idx = Math.min(hour, h.time.length - 1);
        cells[Math.floor(k / lons.length)].push({
            cloud:  h.cloud_cover[idx] ?? 0,
            low:    h.cloud_cover_low[idx] ?? 0,
            mid:    h.cloud_cover_mid[idx] ?? 0,
            high:   h.cloud_cover_high[idx] ?? 0,
            precip: h.precipitation[idx] ?? 0,
            wind:   h.wind_speed_10m[idx] ?? 0,
            dir:    h.wind_direction_10m[idx] ?? 0,
            gusts:  h.wind_gusts_10m[idx] ?? 0,
        });
    });

    const grid = { lats, lons, hour, cells };
    cache = { key, expires: Date.now() + CACHE_TTL, grid };
    writeDiskCache(cache);
    return grid;
}

// Interpolation bilinéaire d'un champ numérique au point (lat, lon).
function sampleGrid(grid, lat, lon, field) {
    const { lats, lons, cells } = grid;
    const fi = Math.max(0, Math.min(lats.length - 1.0001, (lat - lats[0]) / STEP));
    const fj = Math.max(0, Math.min(lons.length - 1.0001, (lon - lons[0]) / STEP));
    const i = Math.floor(fi), j = Math.floor(fj);
    const ti = fi - i, tj = fj - j;
    const v00 = cells[i][j][field],     v01 = cells[i][j + 1][field];
    const v10 = cells[i + 1][j][field], v11 = cells[i + 1][j + 1][field];
    return (v00 * (1 - tj) + v01 * tj) * (1 - ti) + (v10 * (1 - tj) + v11 * tj) * ti;
}

module.exports = { fetchWeatherGrid, sampleGrid, STEP, TARGET_HOUR };
