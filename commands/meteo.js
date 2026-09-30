// commands/meteo.js
// Commande slash /meteo — utilise les mêmes fonctions que le bulletin automatique.

const { SlashCommandBuilder, AttachmentBuilder } = require('discord.js');
const { fetchTemperatures, fetchWeatherMap, detectAlerts } = require('../meteo_helper');
const { generateMeteoMessage } = require('../gemini_helper');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('meteo')
        .setDescription('Affiche la météo du jour avec carte et conseils'),

    async execute(interaction) {
        await interaction.deferReply();

        try {
            // 1. Températures
            const temps = await fetchTemperatures();

            // 2. Alertes
            const alerts = detectAlerts(temps);

            // 3. Message Gemini
            const intro = await generateMeteoMessage(temps, alerts);

            // 4. Formatage — même format que le bulletin automatique
            const dateStr = new Date().toLocaleDateString('fr-FR', {
                weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
            });

            const tempsBlock = temps
                .map(t => `📍 **${t.name}** : ${t.current}°C *(max ${t.max}°C / min ${t.min}°C — ${t.description})*`)
                .join('\n');

            const content = [
                `📺 **MÉTÉO DU JOUR – ${dateStr}**`,
                '',
                intro,
                '',
                tempsBlock,
            ].join('\n');

            // 5. Carte
            const mapBuffer = await fetchWeatherMap();

            const messagePayload = { content };
            if (mapBuffer) {
                messagePayload.files = [new AttachmentBuilder(mapBuffer, { name: 'carte-meteo.png' })];
            }

            await interaction.editReply(messagePayload);

        } catch (error) {
            console.error(error);
            await interaction.editReply('❌ Impossible de récupérer la météo pour le moment.');
        }
    }
};
