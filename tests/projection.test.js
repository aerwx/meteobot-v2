// Projection : (lat, lon) → pixels → (lat, lon) doit revenir au point de départ.
const test = require('node:test');
const assert = require('node:assert/strict');
const { BOUNDS, WIDTH, HEIGHT, project, unproject } = require('../map/projection');

test('les coins de la zone tombent sur les bords de l\'image', () => {
    const nw = project(BOUNDS.latMax, BOUNDS.lonMin);
    const se = project(BOUNDS.latMin, BOUNDS.lonMax);
    assert.ok(Math.abs(nw.x) < 1e-9 && Math.abs(nw.y) < 1e-9);
    assert.ok(Math.abs(se.x - WIDTH) < 1e-6 && Math.abs(se.y - HEIGHT) < 1);
});

test('unproject(project(p)) = p', () => {
    for (const [lat, lon] of [[48.8566, 2.3522], [43.2965, 5.3698], [42.0, 9.0]]) {
        const { x, y } = project(lat, lon);
        const back = unproject(x, y);
        assert.ok(Math.abs(back.lat - lat) < 1e-9);
        assert.ok(Math.abs(back.lon - lon) < 1e-9);
    }
});
