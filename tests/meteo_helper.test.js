// Alertes météo et validation de la liste des villes.
const test = require('node:test');
const assert = require('node:assert/strict');
const { detectAlerts, isValidCityList, describeWeatherCode } = require('../meteo_helper');

const city = (over = {}) => ({ name: 'Lyon', max: 20, min: 10, weathercode: 3, description: describeWeatherCode(3), ...over });

test('aucune alerte par temps calme', () => {
    assert.deepEqual(detectAlerts([city()]), []);
});

test('canicule prioritaire sur forte chaleur', () => {
    const alerts = detectAlerts([city({ max: 36 })]);
    assert.equal(alerts.length, 1);
    assert.match(alerts[0], /Canicule/);
});

test('gel, froid extrême et orage détectés', () => {
    assert.match(detectAlerts([city({ min: -1 })])[0], /Gel/);
    assert.match(detectAlerts([city({ min: -8 })])[0], /Froid extrême/);
    assert.equal(detectAlerts([city({ weathercode: 95, description: 'Orage' })]).length, 1);
});

test('liste de villes : formes valides et invalides', () => {
    assert.equal(isValidCityList([{ name: 'Paris', lat: 48.85, lon: 2.35 }]), true);
    assert.equal(isValidCityList([]), false);
    assert.equal(isValidCityList({}), false);
    assert.equal(isValidCityList([{ name: '', lat: 1, lon: 1 }]), false);
    assert.equal(isValidCityList([{ name: 'X', lat: 91, lon: 0 }]), false);
    assert.equal(isValidCityList([{ name: 'X', lat: '48', lon: 2 }]), false);
});
