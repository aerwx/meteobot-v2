// bulletin.js
// Construit le bulletin météo (texte + carte) utilisé par l'envoi automatique
// et par la commande /meteo.
//
// Protection contre l'abus de /meteo : le bulletin est gardé en mémoire
// CACHE_TTL_MS, et si une génération est déjà en cours, les demandes suivantes
// attendent son résultat au lieu d'en lancer une autre (Gemini + Open-Meteo +
// dessin de la carte, ~1 s de calcul bloquant).

'use strict';

const { AttachmentBuilder } = require('discord.js');
const { fetchTemperatures, fetchWeatherMap, detectAlerts, MAP_CREDIT } = require('./meteo_helper');
const { generateMeteoMessage } = require('./gemini_helper');
const logger = require('./logger');

const CACHE_TTL_MS = 15 * 60 * 1000;

let cached   = null; // { expires, content, mapBuffer }
let inFlight = null; // Promise du bulletin en cours de génération

async function generate() {
    const temps  = await fetchTemperatures();
    const alerts = detectAlerts(temps);
    if (alerts.length > 0) logger.warn(`🚨 ${alerts.length} alerte(s) : ${alerts.join(' | ')}`);

    const intro = await generateMeteoMessage(temps, alerts);

    const dateStr = new Date().toLocaleDateString('fr-FR', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris',
    });
    const tempsBlock = temps
        .map(t => `📍 **${t.name}** : ${t.current}°C *(max ${t.max}°C / min ${t.min}°C — ${t.description})*`)
        .join('\n');
    let content = [`📺 **MÉTÉO DU JOUR – ${dateStr}**`, '', intro, '', tempsBlock].join('\n');

    const mapBuffer = await fetchWeatherMap(temps);
    if (mapBuffer) content += `\n-# 🗺️ ${MAP_CREDIT}`; // petit texte Discord
    else logger.warn('⚠️ Carte indisponible, envoi sans image.');

    return { content, mapBuffer };
}

/**
 * Retourne le payload Discord du bulletin ({ content, files? }).
 * @param {object} [opts]
 * @param {boolean} [opts.fresh=false] ignore le cache (bulletin programmé)
 */
async function getBulletin({ fresh = false } = {}) {
    if (!fresh && cached && cached.expires > Date.now()) return toPayload(cached);

    if (!inFlight) {
        inFlight = generate()
            .then(b => { cached = { ...b, expires: Date.now() + CACHE_TTL_MS }; return cached; })
            .finally(() => { inFlight = null; });
    }
    return toPayload(await inFlight);
}

// Un AttachmentBuilder neuf à chaque envoi (le Buffer, lui, est partagé).
function toPayload({ content, mapBuffer }) {
    const payload = { content, allowedMentions: { parse: [] } };
    if (mapBuffer) payload.files = [new AttachmentBuilder(mapBuffer, { name: 'carte-meteo.png' })];
    return payload;
}

module.exports = { getBulletin };
