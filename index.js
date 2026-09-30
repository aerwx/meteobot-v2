// index.js
require('dotenv').config();
const { Client, GatewayIntentBits, Events, AttachmentBuilder, REST, Routes, ActivityType } = require('discord.js');
const cron   = require('node-cron');
const logger = require('./logger');

const { fetchTemperatures, fetchWeatherMap, detectAlerts } = require('./meteo_helper');
const { generateMeteoMessage } = require('./gemini_helper');
const meteoCmd = require('./commands/meteo');

const TOKEN      = process.env.DISCORD_TOKEN;
const CHANNEL_ID = process.env.CHANNEL_ID;
const GUILD_ID   = process.env.GUILD_ID;
const CLIENT_ID  = process.env.CLIENT_ID;

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
    ],
});

const STATUSES = [
    { text: '🌤️ chercher la météo...', type: ActivityType.Playing },
    { text: '🌡️ surveiller les températures', type: ActivityType.Watching },
    { text: '⛅ analyser les nuages', type: ActivityType.Playing },
    { text: '🗺️ lire les cartes météo', type: ActivityType.Playing },
    { text: '🌧️ écouter la pluie tomber', type: ActivityType.Listening },
    { text: '☀️ observer le soleil', type: ActivityType.Watching },
    { text: '⚡ traquer les orages', type: ActivityType.Playing },
    { text: '❄️ mesurer le froid', type: ActivityType.Playing },
];

let statusIndex = 0;
function rotateStatus() {
    const s = STATUSES[statusIndex % STATUSES.length];
    client.user.setPresence({ activities: [{ name: s.text, type: s.type }], status: 'online' });
    statusIndex++;
}

const rest = new REST({ version: '10' }).setToken(TOKEN);
(async () => {
    try {
        logger.info('🔄 Actualisation des commandes (/) ...');
        await rest.put(
            Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
            { body: [meteoCmd.data.toJSON()] }
        );
        logger.success('✅ Commandes (/) enregistrées : /meteo');
    } catch (e) {
        logger.error(`❌ Erreur enregistrement commandes : ${e.message}`);
    }
})();

client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isChatInputCommand()) return;

    const commands = { meteo: meteoCmd };
    const command  = commands[interaction.commandName];
    if (!command) return;

    try {
        await command.execute(interaction);
    } catch (error) {
        logger.error(`❌ Erreur commande /${interaction.commandName} : ${error.message}`);
        const reply = { content: '❌ Une erreur est survenue.', ephemeral: true };
        if (interaction.replied || interaction.deferred) await interaction.followUp(reply);
        else await interaction.reply(reply);
    }
});

async function sendMeteo() {
    logger.info('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    logger.info('📨 Début de l\'envoi du bulletin météo');

    try {
        const channel = await client.channels.fetch(CHANNEL_ID);
        if (!channel || channel.guild.id !== GUILD_ID) {
            logger.error('❌ Canal introuvable ou mauvais serveur.');
            return;
        }

        logger.info('🌡️  Récupération des températures...');
        const temps = await fetchTemperatures();
        logger.success(`✅ ${temps.length} villes récupérées.`);

        const alerts = detectAlerts(temps);
        if (alerts.length > 0) {
            logger.warn(`🚨 ${alerts.length} alerte(s) : ${alerts.join(' | ')}`);
        } else {
            logger.info('✅ Aucune alerte météo.');
        }

        logger.info('✍️  Génération du message avec Gemini...');
        const intro = await generateMeteoMessage(temps, alerts);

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

        logger.info('🗺️  Récupération de la carte météo...');
        const mapBuffer = await fetchWeatherMap();
        if (!mapBuffer) logger.warn('⚠️ Carte indisponible, envoi sans image.');

        const messagePayload = { content };
        if (mapBuffer) {
            messagePayload.files = [new AttachmentBuilder(mapBuffer, { name: 'carte-meteo.png' })];
        }

        await channel.send(messagePayload);
        logger.success('✅ Bulletin météo envoyé avec succès !');

    } catch (error) {
        logger.error(`❌ Erreur dans sendMeteo : ${error.message}`);
    }

    logger.info('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
}
client.once(Events.ClientReady, (c) => {
    logger.success(`🚀 Bot connecté : ${c.user.tag}`);

    // Statut initial + rotation toutes les 10 minutes
    rotateStatus();
    setInterval(rotateStatus, 10 * 60 * 1000);

    // Bulletin automatique à 07h45
    cron.schedule('45 7 * * *', () => {
        logger.info('⏰ Cron déclenché – envoi de la météo...');
        sendMeteo();
    }, { timezone: 'Europe/Paris' });

    logger.success('✅ Cron planifié à 07h45 (Europe/Paris)');
});

client.on(Events.GuildCreate, (guild) => {
    if (guild.id !== GUILD_ID) {
        logger.warn(`⚠️ Serveur non autorisé : ${guild.id} — expulsion.`);
        guild.leave();
    }
});

client.login(TOKEN);
