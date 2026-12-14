// commands/meteo.js
// Commande slash /meteo — renvoie le même bulletin que l'envoi automatique.
// Anti-abus : délai par utilisateur + bulletin en cache (voir bulletin.js).

const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { getBulletin } = require('../bulletin');
const logger = require('../logger');

const COOLDOWN_MS = 60 * 1000;
const lastUse = new Map(); // userId → horodatage de la dernière utilisation

// Retourne le nombre de secondes restantes, ou 0 si l'utilisateur peut relancer.
function cooldownLeft(userId, now = Date.now()) {
    for (const [id, t] of lastUse) if (now - t >= COOLDOWN_MS) lastUse.delete(id); // purge
    const last = lastUse.get(userId);
    return last ? Math.ceil((COOLDOWN_MS - (now - last)) / 1000) : 0;
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('meteo')
        .setDescription('Affiche la météo du jour avec carte et conseils'),

    async execute(interaction) {
        const left = cooldownLeft(interaction.user.id);
        if (left > 0) {
            await interaction.reply({
                content: `⏳ Patientez encore ${left} s avant de relancer /meteo.`,
                flags: MessageFlags.Ephemeral,
            });
            return;
        }
        lastUse.set(interaction.user.id, Date.now());

        await interaction.deferReply();
        try {
            await interaction.editReply(await getBulletin());
        } catch (error) {
            logger.error(`❌ /meteo : ${error.message}`);
            await interaction.editReply('❌ Impossible de récupérer la météo pour le moment.');
        }
    },

    _cooldownLeft: cooldownLeft, // exposé pour les tests
};
