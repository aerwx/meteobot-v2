<p align="center">
  <img src="logo meteobot.png" alt="MeteoBot" width="160">
</p>

<h1 align="center">MeteoBot v2</h1>

<p align="center">
  Bot Discord qui publie chaque jour la météo à l'heure de votre choix,<br>
  avec un message personnalisé rédigé par Gemini.
</p>

---

## 📑 Sommaire

1. [Fonctionnalités](#-fonctionnalités)
2. [Structure du projet](#-structure-du-projet)
3. [Prérequis](#-prérequis)
4. [Installation pas à pas](#-installation-pas-à-pas)
5. [Configuration du `.env`](#️-configuration-du-env)
6. [Lancer le bot](#️-lancer-le-bot)
7. [Envoi automatique à heure fixe](#-envoi-automatique-à-heure-fixe)
8. [Message personnalisé par Gemini](#-message-personnalisé-par-gemini)
9. [Commande `/meteo`](#-commande-meteo)
10. [Personnaliser le nom et l'apparence du bot](#-personnaliser-le-nom-et-lapparence-du-bot)
11. [Mettre à jour le bot](#-mettre-à-jour-le-bot)
12. [Dépannage](#-dépannage)

---

## ✨ Fonctionnalités

- **Message automatique quotidien** : le bot envoie la météo dans un salon Discord à l'heure configurée (ex. tous les matins à 7h30).
- **Message personnalisé par IA** : Gemini rédige un petit texte adapté au temps du jour (conseil parapluie, crème solaire, grosse doudoune…).
- **Commande `/meteo`** : obtenir la météo à la demande, à tout moment.
- **Carte météo** : génération d'une carte via `map_helper.js`.
- **Logs** : chaque journée est enregistrée dans `logs/bot-AAAA-MM-JJ.log`.

---

## 📁 Structure du projet

```
meteobot-v2/
├── commands/
│   └── meteo.js          # Commande slash /meteo
├── logs/                 # Fichiers de logs
├── .env.example          # Modèle de configuration à copier
├── gemini_helper.js      # Génération du message personnalisé avec Gemini
├── index.js              # Point d'entrée : connexion Discord + planification
├── logger.js             # Écriture des logs dans un dossier logs
├── map_helper.js         # Génération de la carte météo
├── meteo_helper.js       # Récupération des données météo
├── logo meteobot.png
├── package.json
└── package-lock.json
```

---

## 🧰 Prérequis

### Une machine Linux qui tourne en continu

Le bot doit rester allumé pour envoyer le message chaque jour. Il vous faut donc une machine Linux accessible en **ligne de commande (CLI)** :

| Option | Exemples | Remarque |
|---|---|---|
| **VPS / serveur loué** | OVH, Hetzner, Scaleway, Oracle Cloud (offre gratuite)… | Le plus fiable, allumé 24h/24 |
| **Machine à la maison** | Raspberry Pi, vieux PC | Gratuit, mais doit rester allumé et connecté |
| **Votre PC** | — | Pratique SEULEMENT pour tester, mais le bot s'arrête quand le PC s'éteint |

**Systèmes testés / conseillés :** Ubuntu 22.04 ou plus récent, Debian 12 ou plus récent.
Une petite machine suffit largement (1 cœur, 1 Go de RAM minimum).

### Logiciels (installés à l'étape 1)

- **git**
- **Node.js 18 ou plus récent** (version LTS conseillée)
- **npm** (installé avec Node.js)

### Comptes et clés

- Un **compte Discord** et un serveur Discord sur lequel vous avez les droits d'administration (ou la permission *Gérer le serveur*)
- Une **application Discord** (bot) créée sur le [Discord Developer Portal](https://discord.com/developers/applications) — voir l'étape 2
- Une **clé API Gemini** (gratuite) sur [Google AI Studio](https://aistudio.google.com/app/apikey) — voir l'étape 3
- Un **compte GitHub**

---

## 🚀 Installation pas à pas

### Étape 1 — Préparer le serveur

Connectez-vous au serveur, puis mettez-le à jour et installez git et curl :

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl
```

Installez Node.js (version LTS) via le dépôt officiel NodeSource :

```bash
curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
sudo apt install -y nodejs
```

Vérifiez les versions :

```bash
node -v    # doit afficher v18 ou plus
npm -v
```

> ⚠️ Évitez `sudo apt install nodejs` seul : la version fournie par Debian/Ubuntu est souvent trop ancienne.

### Étape 2 — Créer le bot Discord

1. Allez sur le [Discord Developer Portal](https://discord.com/developers/applications) → **New Application**, donnez-lui un nom (voir [Personnaliser le nom](#-personnaliser-le-nom-et-lapparence-du-bot)).
2. Onglet **General Information** → copiez l'**Application ID** : c'est votre `CLIENT_ID`.
3. Onglet **Bot** → **Reset Token** → copiez le token : c'est votre `DISCORD_TOKEN`.
   > 🔒 Ce token donne le contrôle total du bot. Ne le partagez jamais et ne le publiez nulle part.
4. Onglet **OAuth2 → URL Generator** :
   - dans **Scopes**, cochez `bot` et `applications.commands` ;
   - dans **Bot Permissions**, cochez *View Channels*, *Send Messages*, *Embed Links* et *Attach Files* ;
   - copiez l'URL générée en bas, ouvrez-la dans votre navigateur et ajoutez le bot à votre serveur.

### Étape 3 — Obtenir une clé Gemini

1. Allez sur [Google AI Studio](https://aistudio.google.com/app/apikey) et connectez-vous avec un compte Google.
2. Cliquez sur **Create API key** et copiez la clé : c'est votre `GEMINI_API_KEY`.

### Étape 4 — Récupérer les identifiants du serveur et du salon

1. Dans Discord : **Paramètres utilisateur → Avancés → Mode développeur** (à activer).
2. Clic droit sur le serveur → **Copier l'identifiant du serveur** → `GUILD_ID`.
3. Clic droit sur le salon où la météo doit être publiée → **Copier l'identifiant du salon** → `CHANNEL_ID`.

### Étape 5 — Cloner le projet

Clonez et installez les dépendances :

```bash
git clone git@github.com:aerwx/meteobot-v2.git
cd meteobot-v2
npm install
```

### Étape 6 — Configurer

```bash
cp .env.example .env
nano .env
```

Remplissez les valeurs (voir la section suivante), puis enregistrez avec **Ctrl + O**, **Entrée**, et quittez avec **Ctrl + X**.

---

## ⚙️ Configuration du `.env`

Le fichier `.env.example` sert de modèle : il liste toutes les variables attendues par le bot. Copiez-le en `.env` et remplacez les valeurs d'exemple par les vôtres.

| Variable | Rôle | Où la trouver |
|---|---|---|
| `DISCORD_TOKEN` | Token de connexion du bot | Developer Portal → Bot (étape 2) |
| `CLIENT_ID` | ID de l'application Discord | Developer Portal → General Information (étape 2) |
| `GUILD_ID` | ID de votre serveur Discord | Clic droit sur le serveur (étape 4) |
| `CHANNEL_ID` | Salon où la météo est publiée | Clic droit sur le salon (étape 4) |
| `GEMINI_API_KEY` | Clé pour générer le message | Google AI Studio (étape 3) |
| `SEND_TIME` | Heure d'envoi quotidien, format `HH:MM` (24h) | Au choix, ex. `07:30` |
| `TIMEZONE` | Fuseau horaire de l'heure d'envoi | Ex. `Europe/Paris` |

> Si les noms de votre `.env.example` diffèrent, c'est lui qui fait foi.

🔒 Le fichier `.env` est ignoré par git : il reste uniquement sur votre machine. Ne l'envoyez jamais sur GitHub, Discord ou ailleurs. Si un token a fuité, régénérez-le immédiatement.

---

## ▶️ Lancer le bot

### Premier test

```bash
node index.js
```

(ou `npm start` si le script est défini dans `package.json`)

Si tout va bien, le bot apparaît **en ligne** dans Discord. Tapez `/meteo` pour vérifier qu'il répond, puis arrêtez-le avec **Ctrl + C**.

### Le laisser tourner en permanence avec pm2

Avec `node index.js`, le bot s'arrête dès que vous fermez le terminal. **pm2** le garde allumé en arrière-plan et le relance automatiquement en cas de plantage ou de redémarrage du serveur :

```bash
sudo npm install -g pm2
pm2 start index.js --name meteobot
pm2 save
pm2 startup        # copier-coller la commande affichée pour le lancement au démarrage
```

Commandes utiles :

| Commande | Effet |
|---|---|
| `pm2 status` | Voir si le bot tourne |
| `pm2 logs meteobot` | Afficher les logs en direct |
| `pm2 restart meteobot` | Redémarrer (après une modif du `.env` par exemple) |
| `pm2 stop meteobot` | Arrêter le bot |

---

## ⏰ Envoi automatique à heure fixe

Au démarrage, `index.js` lit `SEND_TIME` et `TIMEZONE` puis programme l'envoi quotidien. Par défaut l'heure d'envoi est à 7h45 le matin.
Chaque jour à cette heure, le bot :

1. récupère la météo du jour via `meteo_helper.js` ;
2. génère la carte via `map_helper.js` ;
3. envoie ces données à Gemini (`gemini_helper.js`) qui rédige un message adapté ;
4. publie le tout dans le salon `CHANNEL_ID` ;
5. écrit le résultat dans le fichier de log du jour.

Pour changer l'heure d'envoi, ouvrez `index.js` et cherchez la ligne :

`cron.schedule('45 7 * * *', () => {`

Les deux premiers nombres entre apostrophes sont **la minute puis l'heure** (format 24h).
Par exemple, pour un envoi à 9h00 :

`cron.schedule('0 9 * * *', () => {`

Pour 18h30 : `cron.schedule('30 18 * * *', () => {`

Enregistrez, puis **redémarrez le bot** (`pm2 restart meteobot`).

> ⚠️ L'heure utilisée est celle du serveur. Vérifiez son fuseau horaire avec `timedatectl`
> (pour le passer en heure française : `sudo timedatectl set-timezone Europe/Paris`).

---

## 🤖 Message personnalisé par Gemini

Gemini reçoit les données météo (température, pluie, vent, ciel…) et produit un message court et naturel. Par exemple :

> ☔ Journée grise à Paris avec 14°C et des averses l'après-midi. Prends un parapluie et une veste, le vent va souffler un peu !

Pour changer le ton (plus drôle, plus sérieux, avec plus d'emojis…), modifiez le prompt dans `gemini_helper.js`.

Si Gemini ne répond pas (quota, erreur réseau), vérifiez les logs : l'erreur y est enregistrée.

---

## 💬 Commande `/meteo`

Tapez `/meteo` dans un salon où le bot est présent pour recevoir la météo actuelle immédiatement, sans attendre l'envoi programmé.

---

## 🎨 Personnaliser le nom et l'apparence du bot

Le bot **n'est pas obligé de s'appeler MeteoBot**. Vous pouvez lui donner le nom et l'image que vous voulez, sans toucher au fonctionnement.

**Nom et avatar affichés dans Discord**
- Sur le [Developer Portal](https://discord.com/developers/applications), onglet **Bot** : changez le **Username** et l'**icône**.
- Pour un nom différent sur un seul serveur : clic droit sur le bot dans la liste des membres → **Changer le pseudo**.

**Nom utilisé dans les messages**
Si le nom « MeteoBot » apparaît dans les messages envoyés (titre, pied de page…), cherchez-le dans le code pour le remplacer :

```bash
grep -rn -i "meteobot" --exclude-dir=node_modules .
```

**Autres noms (facultatif)**
- Le nom du processus pm2 : `pm2 start index.js --name le-nom-de-votre-choix`
- Le logo du README : remplacez `logo meteobot.png` (et le nom du fichier dans le README)
- Le dossier du projet sur votre PC/serveur : vous pouvez le renommer librement

---

## 🛠️ Dépannage

| Problème | À vérifier |
|---|---|
| Le bot reste **hors ligne** | `DISCORD_TOKEN` correct ? Le bot tourne-t-il (`pm2 status`) ? Regardez `pm2 logs meteobot` |
| `/meteo` **n'apparaît pas** | Le bot a-t-il été invité avec le scope `applications.commands` ? `GUILD_ID` correct ? Redémarrez le bot et relancez Discord |
| **Aucun message** à l'heure prévue | `CHANNEL_ID` correct ? Le bot a-t-il les permissions dans ce salon ? `SEND_TIME` au format `HH:MM` ? `TIMEZONE` correct ? |
| Le message arrive **à la mauvaise heure** | Vérifiez `TIMEZONE` et l'heure du serveur avec `timedatectl` |
| Erreur **Gemini** | Clé valide ? Quota gratuit dépassé ? L'erreur exacte est dans `logs/` |
| `node: command not found` ou version trop ancienne | Refaites l'installation de Node.js de l'étape 1 |
