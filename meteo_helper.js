// meteo_helper.js
// Données météo (Open-Meteo), détection des alertes et carte du jour.

const fs   = require('fs');
const path = require('path');
const { getWithRetry } = require('./http_retry');
const logger = require('./logger');
const { generateWeatherMap } = require('./map_helper');

// ─── Villes à afficher ───────────────────────────────────────────────────────
// Liste lue dans cities.json (perso, non versionné) ; à défaut, cities.example.json.
// Pour suivre vos villes : copiez cities.example.json en cities.json et modifiez-le.
// Vérifie la forme de la liste (données externes : jamais supposées valides).
function isValidCityList(list) {
    return Array.isArray(list) && list.length > 0 && list.every(c =>
        typeof c?.name === 'string' && c.name.trim() !== ''
        && Number.isFinite(c.lat) && c.lat >= -90 && c.lat <= 90
        && Number.isFinite(c.lon) && c.lon >= -180 && c.lon <= 180);
}

function loadCities() {
    const own  = path.join(__dirname, 'cities.json');
    const file = fs.existsSync(own) ? own : path.join(__dirname, 'cities.example.json');
    let list;
    try {
        list = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (err) {
        throw new Error(`${path.basename(file)} illisible : ${err.message}`);
    }
    if (!isValidCityList(list)) throw new Error(`${path.basename(file)} : attendu [{ "name", "lat", "lon" }, ...]`);
    return list;
}

const CITIES = loadCities();

// ─── Traduction des codes météo WMO ─────────────────────────────────────────
const WEATHER_CODES = {
    0:  'Ciel dégagé ☀️',
    1:  'Peu nuageux 🌤️',
    2:  'Partiellement nuageux ⛅',
    3:  'Couvert ☁️',
    45: 'Brouillard 🌫️',
    48: 'Brouillard givrant 🌫️',
    51: 'Bruine légère 🌦️',
    53: 'Bruine modérée 🌦️',
    55: 'Bruine dense 🌧️',
    61: 'Pluie légère 🌧️',
    63: 'Pluie modérée 🌧️',
    65: 'Pluie forte 🌧️',
    71: 'Neige légère 🌨️',
    73: 'Neige modérée 🌨️',
    75: 'Neige forte ❄️',
    80: 'Averses légères 🌦️',
    81: 'Averses modérées 🌧️',
    82: 'Averses violentes ⛈️',
    95: 'Orage ⛈️',
    96: 'Orage avec grêle ⛈️',
    99: 'Orage avec forte grêle ⛈️',
};

function describeWeatherCode(code) {
    return WEATHER_CODES[code] ?? 'Conditions inconnues';
}

// ─── Détection des alertes météo ─────────────────────────────────────────────
const ALERT_THRESHOLDS = {
    canicule:     35,
    chaleur:      30,
    gel:           0,
    froidExtrême: -5,
};

const ALERT_CODES = new Set([65, 75, 82, 95, 96, 99]);

function detectAlerts(temps) {
    const alerts = [];

    for (const t of temps) {
        if (t.max >= ALERT_THRESHOLDS.canicule)
            alerts.push(`🔥 Canicule à ${t.name} (max ${t.max}°C)`);
        else if (t.max >= ALERT_THRESHOLDS.chaleur)
            alerts.push(`🌡️ Forte chaleur à ${t.name} (max ${t.max}°C)`);

        if (t.min <= ALERT_THRESHOLDS.froidExtrême)
            alerts.push(`🥶 Froid extrême à ${t.name} (min ${t.min}°C)`);
        else if (t.min <= ALERT_THRESHOLDS.gel)
            alerts.push(`❄️ Gel à ${t.name} (min ${t.min}°C)`);

        if (ALERT_CODES.has(t.weathercode))
            alerts.push(`⚠️ ${t.description} prévu à ${t.name}`);
    }

    return alerts;
}

// ─── Récupération des températures ───────────────────────────────────────────
async function fetchTemperatures() {
    // Une seule requête multi-villes (moins d'appels = moins d'exposition aux 429/503).
    const url =
        `https://api.open-meteo.com/v1/forecast` +
        `?latitude=${CITIES.map(c => c.lat).join(',')}` +
        `&longitude=${CITIES.map(c => c.lon).join(',')}` +
        `&current_weather=true` +
        `&daily=temperature_2m_max,temperature_2m_min,weathercode` +
        `&forecast_days=1&timezone=Europe%2FParis`;

    const res  = await getWithRetry(url, { timeout: 10000, label: 'Open-Meteo (villes)' });
    const data = Array.isArray(res.data) ? res.data : [res.data];
    if (data.length !== CITIES.length) {
        throw new Error(`Open-Meteo : ${data.length} réponses pour ${CITIES.length} villes`);
    }

    return CITIES.map((city, i) => {
        const { current_weather: current, daily } = data[i];
        return {
            name:        city.name,
            lat:         city.lat,
            lon:         city.lon,
            current:     current.temperature,
            max:         daily.temperature_2m_max[0],
            min:         daily.temperature_2m_min[0],
            weathercode: daily.weathercode[0],
            description: describeWeatherCode(daily.weathercode[0]),
        };
    });
}

// Crédits de la carte (exigés par les licences), affichés sous l'image dans Discord.
const MAP_CREDIT = 'Carte générée par le bot · prévision de 14h · données Open-Meteo.com (CC BY 4.0) · fond Natural Earth, IGN';

// ─── Carte du jour ────────────────────────────────────────────────────────────
// Dessine la carte des villes avec map_helper.js (node-canvas).
// Retourne null en cas d'échec : le bulletin part alors sans image.
async function fetchWeatherMap(tempsData = []) {
    if (tempsData.length === 0) return null;
    try {
        return await generateWeatherMap(tempsData);
    } catch (err) {
        logger.error(`❌ Échec de la génération de la carte : ${err.message}`);
        return null;
    }
}

module.exports = { fetchTemperatures, fetchWeatherMap, MAP_CREDIT, describeWeatherCode, detectAlerts, isValidCityList };
