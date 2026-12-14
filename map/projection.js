// map/projection.js
// Zone affichée et conversion (lat, lon) → pixels.
// Projection équirectangulaire corrigée par cos(latitude moyenne) :
// simple, et sans déformation visible à l'échelle de la France.

'use strict';

const BOUNDS = { lonMin: -5.6, lonMax: 10.0, latMin: 41.2, latMax: 51.4 };

const WIDTH = 900; // largeur de l'image (la hauteur en découle)

const COS_LAT = Math.cos(((BOUNDS.latMin + BOUNDS.latMax) / 2) * Math.PI / 180);
const SCALE   = WIDTH / ((BOUNDS.lonMax - BOUNDS.lonMin) * COS_LAT); // pixels par degré de latitude
const MAP_H   = Math.round((BOUNDS.latMax - BOUNDS.latMin) * SCALE);
const HEIGHT  = MAP_H;

function project(lat, lon) {
    return {
        x: (lon - BOUNDS.lonMin) * COS_LAT * SCALE,
        y: (BOUNDS.latMax - lat) * SCALE,
    };
}

function unproject(x, y) {
    return {
        lon: BOUNDS.lonMin + x / (COS_LAT * SCALE),
        lat: BOUNDS.latMax - y / SCALE,
    };
}

module.exports = { BOUNDS, WIDTH, HEIGHT, MAP_H, project, unproject };
