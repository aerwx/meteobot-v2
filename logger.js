// logger.js
// Gestion des logs : console + fichier logs/bot-YYYY-MM-DD.log
// Les fichiers de plus de 7 jours sont supprimés automatiquement.

const fs   = require('fs');
const path = require('path');

const LOG_DIR      = path.join(__dirname, 'logs');
const MAX_LOG_DAYS = 7;

// Crée le dossier logs/ s'il n'existe pas
if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR);

// ─── Nettoyage des vieux logs ────────────────────────────────────────────────
function cleanOldLogs() {
    const files = fs.readdirSync(LOG_DIR);
    const cutoff = Date.now() - MAX_LOG_DAYS * 24 * 60 * 60 * 1000;

    for (const file of files) {
        const filePath = path.join(LOG_DIR, file);
        const stat = fs.statSync(filePath);
        if (stat.mtimeMs < cutoff) {
            fs.unlinkSync(filePath);
            console.log(`🗑️ Vieux log supprimé : ${file}`);
        }
    }
}

// ─── Écriture dans le fichier du jour ────────────────────────────────────────
function getLogPath() {
    const d = new Date();
    const date = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    return path.join(LOG_DIR, `bot-${date}.log`);
}

function writeToFile(level, message) {
    const now = new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris' });
    const line = `[${now}] [${level}] ${message}\n`;
    fs.appendFileSync(getLogPath(), line, 'utf8');
}

// ─── API publique ─────────────────────────────────────────────────────────────
const logger = {
    info(msg) {
        console.log(msg);
        writeToFile('INFO ', msg);
    },
    warn(msg) {
        console.warn(msg);
        writeToFile('WARN ', msg);
    },
    error(msg) {
        console.error(msg);
        writeToFile('ERROR', msg);
    },
    success(msg) {
        console.log(msg);
        writeToFile('OK   ', msg);
    },
};

// Nettoyage au démarrage
cleanOldLogs();

module.exports = logger;
