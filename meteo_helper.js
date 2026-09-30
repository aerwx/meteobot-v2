// meteo_helper.js
// Tout ce qui concerne la récupération des données météo (Open-Meteo) et la carte.

const axios = require('axios');

// ─── Villes à afficher ───────────────────────────────────────────────────────
// Ajoute / supprime des villes ici selon tes besoins.
const CITIES = [
    { name: 'Saint-Nazaire',    lat: 47.2735, lon: -2.2138 },
    { name: 'Nantes',           lat: 47.2184, lon: -1.5536 },
    { name: 'La Roche-sur-Yon', lat: 46.6705, lon: -1.4267 },
    { name: 'Le Mans',          lat: 48.0061, lon:  0.1996 },
    { name: 'Paris',            lat: 48.8566, lon:  2.3522 },
    { name: 'Béziers',          lat: 43.3442, lon:  3.2158 },
    { name: 'Bourdeilles',      lat: 45.3217, lon:  0.5879 },
];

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
    const results = [];

    for (const city of CITIES) {
        const url =
            `https://api.open-meteo.com/v1/forecast` +
            `?latitude=${city.lat}&longitude=${city.lon}` +
            `&current_weather=true` +
            `&daily=temperature_2m_max,temperature_2m_min,weathercode` +
            `&timezone=Europe%2FParis`;

        const res = await axios.get(url, { timeout: 8000 });
        const current = res.data.current_weather;
        const daily   = res.data.daily;

        results.push({
            name:        city.name,
            lat:         city.lat,
            lon:         city.lon,
            current:     current.temperature,
            max:         daily.temperature_2m_max[0],
            min:         daily.temperature_2m_min[0],
            weathercode: daily.weathercode[0],
            description: describeWeatherCode(daily.weathercode[0]),
        });
    }

    return results;
}

// ─── Récupération de la carte meteo-express ──────────────────────────────────
// Tente de récupérer la carte du jour depuis meteo-express.fr.
// Si indisponible, retourne null (pas de carte plutôt qu'une image moche).
async function fetchWeatherMap() {
    const today = new Date();
    const dateStr = today.getFullYear().toString()
        + String(today.getMonth() + 1).padStart(2, '0')
        + String(today.getDate()).padStart(2, '0');

    // Formats d'URL connus de meteo-express — on essaie les deux
const urls = [
    `https://meteo-express.com/wp-content/uploads/${today.getFullYear()}/${String(today.getMonth() + 1).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}aprem.png`,
    `https://meteo-express.com/wp-content/uploads/${today.getFullYear()}/${String(today.getMonth() + 1).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}matin.png`,
];

    for (const url of urls) {
        try {
            const res = await axios.get(url, {
                responseType: 'arraybuffer',
                timeout: 8000,
                headers: {
                    'Referer':    'https://www.meteo-express.fr/',
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                },
            });
            console.log(`🗺️ Carte récupérée : ${url}`);
            return Buffer.from(res.data);
        } catch (err) {
            console.warn(`⚠️ URL indisponible (${url}) :`, err.message);
        }
    }

    console.warn('⚠️ Aucune carte meteo-express disponible aujourd\'hui.');
    return null;
}

module.exports = { fetchTemperatures, fetchWeatherMap, describeWeatherCode, detectAlerts };
