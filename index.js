// index.js
require('dotenv').config();
const { Client, GatewayIntentBits, Events, REST, Routes, ActivityType, MessageFlags } = require('discord.js');
const cron   = require('node-cron');
const logger = require('./logger');

const { getBulletin } = require('./bulletin');
const meteoCmd = require('./commands/meteo');

const TOKEN      = process.env.DISCORD_TOKEN;
const CHANNEL_ID = process.env.CHANNEL_ID;
const GUILD_ID   = process.env.GUILD_ID;
const CLIENT_ID  = process.env.CLIENT_ID;

// Seul l'intent Guilds est nécessaire : le bot ne lit aucun message
// (moindre privilège : pas d'intent privilégié MessageContent).
const client = new Client({ intents: [GatewayIntentBits.Guilds] });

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

// Permissions : View Channels, Send Messages, Embed Links, Attach Files
const INVITE_PERMISSIONS = 1024 + 2048 + 16384 + 32768;
const INVITE_URL = `https://discord.com/oauth2/authorize?client_id=${CLIENT_ID}`
    + `&scope=bot+applications.commands&permissions=${INVITE_PERMISSIONS}`;

let guildAccessHelpShown = false;
function logGuildAccessHelp() {
    if (guildAccessHelpShown) return;
    guildAccessHelpShown = true;
    logger.warn('💡 Le bot n\'a pas accès au serveur GUILD_ID. Invitez-le avec ce lien :');
    logger.warn(`   ${INVITE_URL}`);
    logger.warn('   Si le bot est déjà invité, vérifiez que GUILD_ID est bien l\'ID de ce serveur.');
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
        if (e.code === 50001) logGuildAccessHelp(); // Missing Access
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
        const reply = { content: '❌ Une erreur est survenue.', flags: MessageFlags.Ephemeral };
        if (interaction.replied || interaction.deferred) await interaction.followUp(reply);
        else await interaction.reply(reply);
    }
});

async function sendMeteo() {
    logger.info('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    logger.info('📨 Début de l\'envoi du bulletin météo');

    try {
        const channel = await client.channels.fetch(CHANNEL_ID);
        if (!channel || channel.guild?.id !== GUILD_ID) {
            logger.error('❌ Canal introuvable ou mauvais serveur.');
            return;
        }

        logger.info('🌡️  Génération du bulletin (météo, Gemini, carte)...');
        const messagePayload = await getBulletin({ fresh: true });

        await channel.send(messagePayload);
        logger.success('✅ Bulletin météo envoyé avec succès !');

    } catch (error) {
        logger.error(`❌ Erreur dans sendMeteo : ${error.message}`);
    }

    logger.info('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
}
client.once(Events.ClientReady, (c) => {
    logger.success(`🚀 Bot connecté : ${c.user.tag}`);
    if (!c.guilds.cache.has(GUILD_ID)) logGuildAccessHelp();
    // Invitations reçues pendant que le bot était éteint : GuildCreate n'est pas
    // émis pour les serveurs déjà présents au démarrage, on les vérifie ici.
    c.guilds.cache.forEach(leaveIfUnauthorized);

    // Statut initial + rotation toutes les 10 minutes
    rotateStatus();
    setInterval(rotateStatus, 10 * 60 * 1000);

    // Bulletin automatique quotidien (heure de Paris)
    const SEND_HOUR = 7, SEND_MINUTE = 45;
    cron.schedule(`${SEND_MINUTE} ${SEND_HOUR} * * *`, () => {
        logger.info('⏰ Cron déclenché – envoi de la météo...');
        sendMeteo();
    }, { timezone: 'Europe/Paris' });

    const hhmm = `${String(SEND_HOUR).padStart(2, '0')}h${String(SEND_MINUTE).padStart(2, '0')}`;
    logger.success(`✅ Cron planifié à ${hhmm} (Europe/Paris)`);
});

// Le bot ne doit être présent que sur GUILD_ID.
async function leaveIfUnauthorized(guild) {
    if (guild.id === GUILD_ID) return;
    logger.warn(`⚠️ Serveur non autorisé : ${guild.id} — le bot le quitte.`);
    try {
        await guild.leave();
    } catch (err) {
        logger.error(`❌ Impossible de quitter le serveur ${guild.id} : ${err.message}`);
    }
}

// Invitation pendant que le bot tourne.
client.on(Events.GuildCreate, leaveIfUnauthorized);

client.login(TOKEN);
