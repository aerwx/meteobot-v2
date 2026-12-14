// gemini_helper.js
// Pour modifier le comportement de l'IA, modifie SYSTEM_PROMPT et USER_PROMPT_TEMPLATE.

const { GoogleGenerativeAI } = require('@google/generative-ai');
const logger = require('./logger');

// ─── Prompt système ──────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `
Tu es MétéoBot, un bot qui publie un bulletin météo quotidien sur Discord.
Ton style : celui d'un présentateur météo — clair, précis, posé, agréable à lire.

Règles absolues :
- Tu parles UNIQUEMENT en français, avec un registre courant et soigné (pas d'argot, pas de familiarités).
- Pas de salutation ni d'interpellation du public ("Salut", "l'équipe", "les amis"...) : tu entres directement dans le sujet.
- Tu n'es PAS une IA généraliste : tu parles uniquement de météo.
- Tu ne listes PAS les températures ville par ville (elles sont affichées séparément après ton message).
- Tu n'inventes AUCUNE donnée météo : tu te bases uniquement sur les données fournies.
- Tu restes sobre : au plus un emoji dans l'intro, aucune exagération ni blague.
`.trim();

// ─── Template du prompt utilisateur ─────────────────────────────────────────
const USER_PROMPT_TEMPLATE = `
Voici les données météo du jour pour plusieurs villes françaises :

{{DATA}}

{{ALERTS}}

Rédige un message Discord en DEUX parties bien distinctes :

**Partie 1 — Synthèse (2 phrases, 3 au maximum) :**
- Commence directement par la tendance générale de la journée (ex. : "Journée majoritairement couverte, avec des pluies faibles sur l'Ouest.").
- Précise les contrastes régionaux utiles (nord/sud, littoral/intérieur) et l'évolution des températures si elle est notable.
- Si des alertes sont présentes, mentionne-les clairement et factuellement.
- Termine par UN emoji adapté à la météo dominante (🌞 ☁️ 🌧️ ⚡ 🧊 🥵), sans formule toute faite.

**Partie 2 — Conseils du jour (séparée par une ligne vide) :**
Écris exactement ce titre : "💡 **Conseils du jour :**" puis saute une ligne et écris 3 conseils, un par ligne, chacun commençant par un emoji adapté.
Les conseils doivent être précis, utiles et formulés sobrement — pas génériques.
Exemples selon la météo :
- Canicule/forte chaleur →
  🥤 Pensez à vous hydrater
  🏠 Évitez de sortir entre 12h et 16h, restez dans les endroits frais
  🐾 Pensez à laisser de l'eau fraîche pour vos animaux et ne les laissez jamais en voiture
- Pluie légère →
  ☂️ Glissez un parapluie dans votre sac avant de partir
  🚗 Distances de freinage allongées sur route mouillée — gardez vos distances
  🧥 Privilégiez une veste imperméable, le ressenti est plus frais
- Orage →
  ⚡ Évitez les zones dégagées, les arbres isolés et les plans d'eau
  📱 Chargez vos appareils maintenant en cas de coupure de courant
  🚘 Réduisez votre vitesse et allumez vos feux de croisement
- Temps couvert →
  📸 Lumière douce idéale pour la photo en extérieur sans ombres dures
  🧥 Prenez une veste légère, le ressenti peut être plus frais que prévu
  ☕ Journée propice aux activités en intérieur
- Gel/froid →
  🧊 Verglas possible sur les routes — partez plus tôt et conduisez doucement
  🌱 Protégez vos plantes fragiles avec un voile d'hivernage
  🧤 Bonnet, gants et écharpe de rigueur
- Beau temps/soleil →
  🧴 Appliquez de la crème solaire même par temps voilé (les UV passent les nuages)
  😎 Lunettes de soleil indispensables, surtout en voiture face au soleil
  🧺 Conditions idéales pour un pique-nique ou une sortie en nature
Adapte précisément à la météo fournie. Si plusieurs situations coexistent, combine les conseils les plus pertinents.
`.trim();

// ─── Appel Gemini ────────────────────────────────────────────────────────────
async function generateMeteoMessage(tempsData, alerts = []) {
    const dataStr = tempsData
        .map(t => `${t.name} : actuellement ${t.current}°C, max ${t.max}°C, min ${t.min}°C — ${t.description}`)
        .join('\n');

    const alertsStr = alerts.length > 0
        ? `⚠️ ALERTES MÉTÉO DÉTECTÉES :\n${alerts.join('\n')}`
        : 'Aucune alerte météo particulière aujourd\'hui.';

    const userPrompt = USER_PROMPT_TEMPLATE
        .replace('{{DATA}}', dataStr)
        .replace('{{ALERTS}}', alertsStr);

    // Modèles à essayer dans l'ordre. Les alias "-latest" suivent automatiquement
    // les nouvelles versions (les versions figées comme gemini-2.0-flash finissent
    // retirées et renvoient 404) ; gemini-3.5-flash-lite sert de filet de sécurité.
    const GEMINI_TIMEOUT_MS = 20000;
    const models = [
        'gemini-flash-lite-latest',
        'gemini-flash-latest',
        'gemini-3.5-flash-lite',
    ];

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

    for (const modelName of models) {
        try {
            const model = genAI.getGenerativeModel(
                { model: modelName, systemInstruction: SYSTEM_PROMPT },
                { timeout: GEMINI_TIMEOUT_MS }, // sans délai max, un modèle surchargé peut bloquer le bulletin
            );
            const result = await model.generateContent(userPrompt);
            logger.info(`✅ Gemini OK avec le modèle : ${modelName}`);
            return result.response.text().trim();
        } catch (err) {
            logger.warn(`⚠️ Modèle ${modelName} indisponible : ${err.message.split('\n')[0]}`);
        }
    }

    // Fallback si tous les modèles échouent (quota dépassé etc.)
    logger.warn('⚠️ Tous les modèles Gemini ont échoué, utilisation du message de secours.');
    // Codes WMO : 51-67 bruine/pluie, 80-82 averses, 95-99 orage.
    const codes    = tempsData.map(t => t.weathercode);
    const hasHeat  = alerts.some(a => a.includes('chaleur') || a.includes('Canicule'));
    const hasStorm = codes.some(c => c >= 95);
    const hasFrost = alerts.some(a => a.includes('Gel') || a.includes('Froid'));
    const hasRain  = codes.some(c => (c >= 51 && c <= 67) || (c >= 80 && c <= 82));
    const isCloudy = codes.filter(c => c === 3 || c === 45 || c === 48).length > codes.length / 2;

    let intro = 'Journée globalement ensoleillée sur l\'ensemble des villes suivies. 🌞';
    if (isCloudy) intro = 'Ciel majoritairement couvert aujourd\'hui sur les villes suivies. ☁️';
    if (hasHeat)  intro = 'Fortes chaleurs attendues sur une grande partie des villes suivies. 🥵';
    if (hasStorm) intro = 'Orages prévus sur une partie du territoire : prudence lors des déplacements. ⚡';
    if (hasFrost) intro = 'Températures très basses au programme, risque de verglas sur les routes. 🧊';
    if (hasRain)  intro = 'Temps pluvieux sur une partie des villes suivies aujourd\'hui. 🌧️';

    let conseils = '\n\n💡 **Conseils du jour :**\n';
    if (hasHeat)  conseils += '🥤 Buvez au moins 1,5L d\'eau dans la journée, même sans avoir soif\n🏠 Évitez de sortir entre 12h et 16h, restez dans les endroits frais\n🐾 Pensez à laisser de l\'eau fraîche pour vos animaux\n';
    else if (hasStorm) conseils += '⚡ Évitez les zones dégagées et les arbres isolés\n📱 Chargez vos appareils en cas de coupure de courant\n🚘 Réduisez votre vitesse et allumez vos feux sur la route\n';
    else if (hasFrost) conseils += '🧊 Verglas possible — partez plus tôt et conduisez doucement\n🌱 Protégez vos plantes fragiles avec un voile d\'hivernage\n🧤 Bonnet, gants et écharpe de rigueur\n';
    else if (hasRain)  conseils += '☂️ Glissez un parapluie dans votre sac avant de partir\n🚗 Distances de freinage allongées sur route mouillée — gardez vos distances\n🧥 Privilégiez une veste imperméable, le ressenti est plus frais\n';
    else if (isCloudy) conseils += '🧥 Prenez une veste légère, le ressenti peut être plus frais que prévu\n📸 Lumière douce idéale pour la photo en extérieur\n☕ Journée propice aux activités en intérieur\n';
    else conseils += '🧴 Pensez à la crème solaire même par temps voilé\n😎 Lunettes de soleil recommandées en voiture\n🧺 Conditions idéales pour une sortie en nature\n';

    return intro + conseils;
}

module.exports = { generateMeteoMessage };
