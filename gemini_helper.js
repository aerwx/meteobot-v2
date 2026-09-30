// gemini_helper.js
// Pour modifier le comportement de l'IA, modifie SYSTEM_PROMPT et USER_PROMPT_TEMPLATE.

const { GoogleGenerativeAI } = require('@google/generative-ai');

// ─── Prompt système ──────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `
Tu es MétéoBot, le bot météo d'un serveur Discord francophone.
Ta personnalité : chaleureux, naturel, un peu taquin, jamais robotique.

Règles absolues :
- Tu parles UNIQUEMENT en français.
- Tu n'utilises JAMAIS la même salutation deux fois de suite (varie entre "Bonjour", "Salut", "Coucou", "Hey", "Yo", etc.).
- Tu n'es PAS une IA généraliste : tu parles uniquement de météo.
- Tu ne listes PAS les températures ville par ville (elles sont affichées séparément après ton message).
- Tu n'inventes AUCUNE donnée météo : tu te bases uniquement sur les données fournies.
- Ton message doit sembler écrit par un humain sympa, pas par un robot.
`.trim();

// ─── Template du prompt utilisateur ─────────────────────────────────────────
const USER_PROMPT_TEMPLATE = `
Voici les données météo du jour pour plusieurs villes françaises :

{{DATA}}

{{ALERTS}}

Rédige un message Discord en TROIS parties bien distinctes :

**Partie 1 — Intro météo (2-3 lignes max) :**
- Commence par une salutation courte et originale, jamais la même.
- Fais 1 ou 2 observations globales sympa sur la météo du jour (contraste nord/sud, ambiance générale...).
- Si des alertes sont présentes, mets-les clairement en avant avec un ton adapté.
- Termine cette partie par une phrase de conclusion + UN emoji final adapté à la météo dominante.
  Exemples de phrases de fin selon la météo :
  → Canicule/forte chaleur : "Restez au frais et hydratés ! 🥵"
  → Nuageux/couvert : "On fait avec, bonne journée quand même ! ☁️"
  → Pluie : "Sortez couvert·e·s ! ☂️"
  → Orage : "Restez prudents dehors ! ⚡"
  → Neige/gel : "Doublez de prudence sur les routes ! 🧊"
  → Beau temps : "Profitez bien de cette belle journée ! 🌞"
  La phrase ET l'emoji doivent coller parfaitement à la météo — jamais générique.

**Partie 2 — Conseils du jour (séparée par une ligne vide) :**
Écris exactement ce titre : "💡 **Conseils du jour :**" puis saute une ligne et écris 3 conseils, un par ligne, chacun commençant par un emoji adapté.
Les conseils doivent être précis et utiles — pas génériques.
Exemples selon la météo :
- Canicule/forte chaleur →
  🥤 Pensez à vous hydrater
  🏠 Évitez de sortir entre 12h et 16h, restez dans les endroits frais
  🐾 Pensez à laisser de l'eau fraîche pour vos animaux et ne les laissez jamais en voiture
- Pluie légère →
  ☂️ Glissez un parapluie dans votre sac avant de partir
  🚗 Distances de freinage allongées sur route mouillée — gardez vos distances
  🌿 Bonne journée pour arroser les plantes en pleine terre
- Orage →
  ⚡ Évitez les zones dégagées, les arbres isolés et les plans d'eau
  📱 Chargez vos appareils maintenant en cas de coupure de courant
  🚘 Réduisez votre vitesse et allumez vos feux de croisement
- Temps couvert →
  📸 Lumière douce idéale pour la photo en extérieur sans ombres dures
  🧥 Prenez une veste légère, le ressenti peut être plus frais que prévu
  ☕ Parfait pour une sortie musée, cinéma ou journée cosy à la maison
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

    // Modèles à essayer dans l'ordre — gemini-1.5-flash retiré (404)
    const models = [
        'gemini-2.0-flash-lite',
        'gemini-2.0-flash',
    ];

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

    for (const modelName of models) {
        try {
            const model = genAI.getGenerativeModel({
                model: modelName,
                systemInstruction: SYSTEM_PROMPT,
            });
            const result = await model.generateContent(userPrompt);
            console.log(`✅ Gemini OK avec le modèle : ${modelName}`);
            return result.response.text().trim();
        } catch (err) {
            console.warn(`⚠️ Modèle ${modelName} indisponible :`, err.message.split('\n')[0]);
        }
    }

    // Fallback si tous les modèles échouent (quota dépassé etc.)
    console.warn('⚠️ Tous les modèles Gemini ont échoué, utilisation du fallback.');
    const hasHeat  = alerts.some(a => a.includes('chaleur') || a.includes('Canicule'));
    const hasStorm = alerts.some(a => a.includes('Orage'));
    const hasFrost = alerts.some(a => a.includes('Gel') || a.includes('Froid'));
    const hasRain  = alerts.some(a => a.includes('Pluie') || a.includes('Averses'));

    let intro = '☀️ Voici la météo du jour pour vos villes ! Profitez bien de cette belle journée ! 🌞';
    if (hasHeat)  intro = '🌡️ Grosse chaleur aujourd\'hui sur la majorité des villes. Restez au frais et hydratés ! 🥵';
    if (hasStorm) intro = '⛈️ Attention, orages prévus sur certaines zones. Restez prudents dehors ! ⚡';
    if (hasFrost) intro = '🧊 Températures glaciales au programme. Doublez de prudence sur les routes ! 🧊';
    if (hasRain)  intro = '🌧️ La pluie est de la partie aujourd\'hui. Sortez couvert·e·s ! ☂️';

    let conseils = '\n\n💡 **Conseils du jour :**\n';
    if (hasHeat)  conseils += '🥤 Buvez au moins 1,5L d\'eau dans la journée, même sans avoir soif\n🏠 Évitez de sortir entre 12h et 16h, restez dans les endroits frais\n🐾 Pensez à laisser de l\'eau fraîche pour vos animaux\n';
    else if (hasStorm) conseils += '⚡ Évitez les zones dégagées et les arbres isolés\n📱 Chargez vos appareils en cas de coupure de courant\n🚘 Réduisez votre vitesse et allumez vos feux sur la route\n';
    else if (hasFrost) conseils += '🧊 Verglas possible — partez plus tôt et conduisez doucement\n🌱 Protégez vos plantes fragiles avec un voile d\'hivernage\n🧤 Bonnet, gants et écharpe de rigueur\n';
    else if (hasRain)  conseils += '☂️ Glissez un parapluie dans votre sac avant de partir\n🚗 Distances de freinage allongées sur route mouillée — gardez vos distances\n🌿 Bonne journée pour les activités en intérieur\n';
    else conseils += '🧴 Pensez à la crème solaire même par temps voilé\n😎 Lunettes de soleil recommandées en voiture\n🧺 Conditions idéales pour une sortie en nature\n';

    return intro + conseils;
}

module.exports = { generateMeteoMessage };
