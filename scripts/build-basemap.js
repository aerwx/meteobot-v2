// Génère data/basemap.json (Natural Earth + départements IGN) : npm run build:basemap

'use strict';

const fs   = require('fs');
const path = require('path');
const { feature } = require('topojson-client');
const { BOUNDS }  = require('../map/projection');

const SOURCE = require.resolve('world-atlas/countries-10m.json');
const DEPTS_SOURCE = path.join(__dirname, '..', 'data', 'sources', 'departements.geojson');
const OUTPUT = path.join(__dirname, '..', 'data', 'basemap.json');
const FRANCE_ID = '250';      // code ISO de la France
const MARGIN    = 1.5;        // marge en degrés
const MIN_STEP  = 0.015;      // écart minimal entre deux points

const box = {
    lonMin: BOUNDS.lonMin - MARGIN, lonMax: BOUNDS.lonMax + MARGIN,
    latMin: BOUNDS.latMin - MARGIN, latMax: BOUNDS.latMax + MARGIN,
};

function ringIntersectsBox(ring) {
    let lonMin = Infinity, lonMax = -Infinity, latMin = Infinity, latMax = -Infinity;
    for (const [lon, lat] of ring) {
        if (lon < lonMin) lonMin = lon;
        if (lon > lonMax) lonMax = lon;
        if (lat < latMin) latMin = lat;
        if (lat > latMax) latMax = lat;
    }
    return lonMax >= box.lonMin && lonMin <= box.lonMax && latMax >= box.latMin && latMin <= box.latMax;
}

function simplify(ring) {
    const out = [];
    for (const [lon, lat] of ring) {
        const last = out[out.length - 1];
        if (!last || Math.abs(lon - last[0]) + Math.abs(lat - last[1]) >= MIN_STEP) {
            out.push([+lon.toFixed(3), +lat.toFixed(3)]);
        }
    }
    return out.length >= 4 ? out : null;
}

// Polygones d'un pays situés dans la zone
function polygonsInBox(geometry) {
    const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    return polys
        .filter(poly => ringIntersectsBox(poly[0]))
        .map(poly => poly.map(simplify).filter(Boolean))
        .filter(poly => poly.length > 0);
}

function main() {
    const topo = JSON.parse(fs.readFileSync(SOURCE, 'utf8'));
    const countries = feature(topo, topo.objects.countries).features;

    let france = null;
    const neighbours = [];
    for (const c of countries) {
        if (!c.geometry) continue;
        const polys = polygonsInBox(c.geometry);
        if (polys.length === 0) continue;
        if (String(c.id) === FRANCE_ID) france = polys;
        else neighbours.push(...polys);
    }
    if (!france) throw new Error('France introuvable dans la source Natural Earth');

    const depts = JSON.parse(fs.readFileSync(DEPTS_SOURCE, 'utf8')).features;
    const departements = depts.flatMap(f => polygonsInBox(f.geometry));
    if (departements.length < 90) throw new Error(`Départements incomplets : ${departements.length} polygones`);

    fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
    fs.writeFileSync(OUTPUT, JSON.stringify({
        source: 'Natural Earth 1:10m (domaine public) via world-atlas ; départements : france-geojson (IGN, Licence Ouverte)',
        france,
        neighbours,
        departements,
    }));
    const kb = (fs.statSync(OUTPUT).size / 1024).toFixed(0);
    console.log(`✅ ${OUTPUT} : France ${france.length} polygone(s), voisins ${neighbours.length}, départements ${departements.length}, ${kb} Ko`);
}

main();
