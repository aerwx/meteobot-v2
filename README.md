<h1 align="center">
  <img src="logo.png" alt="" width="64" align="center"> MeteoBot v2
</h1>

<p align="center">
  Bot Discord qui publie chaque matin un bulletin météo, avec une <b>carte de France générée de A à Z</b><br>
  et un résumé rédigé par IA (Gemini).
</p>

<p align="center">
  <img alt="Node.js ≥ 18" src="https://img.shields.io/badge/Node.js-%E2%89%A518-339933?logo=node.js&logoColor=white">
  <img alt="discord.js v14" src="https://img.shields.io/badge/discord.js-v14-5865F2?logo=discord&logoColor=white">
  <img alt="node-canvas" src="https://img.shields.io/badge/rendu-node--canvas-f7b916">
  <img alt="Open-Meteo" src="https://img.shields.io/badge/donn%C3%A9es-Open--Meteo-1e88e5">
  <img alt="Gemini" src="https://img.shields.io/badge/IA-Gemini-8e75b2">
  <img alt="Tests : node --test" src="https://img.shields.io/badge/tests-node%20--test-2ea44f">
  <img alt="Licence MIT" src="https://img.shields.io/badge/licence-MIT-blue">
</p>

<p align="center">
  <img src="docs/screenshots/banniere.png" alt="MeteoBot v2 : carte météo de France générée par le bot, avec les températures des villes suivies" width="820">
</p>

---

## 📸 Aperçu

<p align="center">
  <img src="docs/screenshots/bulletin.png" alt="Bulletin publié par MeteoBot : synthèse rédigée par Gemini, conseils du jour, températures des villes suivies et carte météo générée" width="620">
  <br><em>Exemple de bulletin : synthèse et conseils rédigés par Gemini, températures des villes suivies, carte générée par le bot</em>
</p>

<p align="center">
  <img src="docs/screenshots/construction-carte.png" alt="Les quatre étapes de construction de la carte : fond géographique, ciel, vent, villes" width="900">
  <br><em>La carte est dessinée couche par couche avec node-canvas, à partir de données ouvertes : aucune image n'est téléchargée</em>
</p>

---

## 📑 Sommaire

1. [Fonctionnalités](#️-fonctionnalités)
2. [Comment la carte est générée](#️-comment-la-carte-est-générée)
3. [Architecture](#-architecture)
4. [Structure du projet](#-structure-du-projet)
5. [Installation](#-installation)
6. [Configuration](#️-configuration)
7. [Lancer le bot](#️-lancer-le-bot)
8. [Tests](#-tests)
9. [Personnalisation](#-personnalisation)
10. [Dépannage](#️-dépannage)
11. [Données et crédits](#-données-et-crédits)
12. [Licence](#-licence)

---

## ⚙️ Fonctionnalités

- **Bulletin automatique quotidien** à 7h45 (heure de Paris) dans le salon de votre choix, planifié avec `node-cron`.
- **Commande `/meteo`** pour obtenir le bulletin à tout moment, avec un délai de 60 s par utilisateur et un bulletin gardé en cache 15 min (anti-abus).
- **Carte météo générée** : nuages, éclaircies, pluie, rafales et température de chaque ville, dessinés par le bot (voir ci-dessous).
- **Synthèse rédigée par Gemini** sur un ton de bulletin météo, suivie de trois conseils adaptés (parapluie, verglas, chaleur…).
- **Alertes** : canicule, forte chaleur, gel, froid extrême, pluie forte, neige et orage sont détectés et mis en avant.
- **Robustesse** :
  - réessais automatiques avec backoff exponentiel sur les erreurs réseau temporaires (429, 5xx, timeout) ;
  - timeout et repli sur plusieurs modèles Gemini, puis message de secours calculé à partir des données réelles ;
  - carte simplifiée si la grille météo est indisponible ;
  - cache mémoire + disque d'une heure pour rester très en dessous des quotas gratuits.
- **Sécurité** : secrets dans `.env` (jamais versionné), validation de la liste des villes, intent Discord minimal (`Guilds` uniquement), aucune mention possible dans les messages, et le bot quitte tout serveur autre que celui configuré, y compris ceux rejoints pendant qu'il était éteint.
- **Logs** quotidiens dans `logs/bot-AAAA-MM-JJ.log`, conservés 7 jours.

---

## 🗺️ Comment la carte est générée

Toute la carte est calculée par le bot avec [node-canvas](https://github.com/Automattic/node-canvas), à partir de données ouvertes :

| Étape | Technique | Fichier |
|---|---|---|
| **Projection** | Équirectangulaire corrigée par cos(latitude) : (lat, lon) ↔ pixels | `map/projection.js` |
| **Fond géographique** | Côtes Natural Earth 1:10m et départements IGN, découpés et simplifiés une fois pour toutes dans `data/basemap.json` | `scripts/build-basemap.js`, `map/layers.js` |
| **Prévisions** | Grille de ~300 points Open-Meteo (pas de 0,75°) récupérée en 3 requêtes groupées, puis interpolée de façon bilinéaire en chaque pixel | `map/weather_grid.js` |
| **Ciel** | Bruit fractal (fBm) anisotrope : la surface nuageuse est proportionnelle à la couverture prévue, la teinte dépend des nuages bas ; voile de nuages hauts et rideaux de pluie striés | `map/clouds.js` |
| **Vent** | Flèches orientées selon la direction du vent, valeur des rafales, isoligne des zones ≥ 50 km/h tracée par *marching squares* | `map/layers.js`, `map/clouds.js` |
| **Villes** | Étiquettes « Ville \| température » colorées, placées parmi 8 positions candidates pour éviter tout chevauchement | `map_helper.js` |

La carte affiche la prévision de 14h. Son rendu prend environ 1 seconde ; la grille de prévisions est gardée en cache 1 h et le bulletin complet 15 min, ce qui évite de recalculer à chaque `/meteo`.

---

## 🧩 Architecture

```mermaid
flowchart LR
    CRON["node-cron<br>7h45"] --> SEND["bulletin.js<br>cache 15 min"]
    CMD["Commande /meteo<br>délai 60 s"] --> SEND
    SEND --> TEMPS["Températures des villes<br>meteo_helper.js"]
    TEMPS --> OM[(Open-Meteo)]
    SEND --> GEM["Synthèse + conseils<br>gemini_helper.js"]
    GEM --> GAPI[(Gemini API)]
    SEND --> MAP["Carte<br>map_helper.js + map/"]
    MAP --> GRID["Grille ~300 points<br>+ cache 1h"]
    GRID --> OM
    MAP --> BASE[("data/basemap.json")]
    SEND --> DISCORD["Message + carte<br>dans le salon"]
```

---

## 📁 Structure du projet

```
meteobot-v2/
├── index.js               # Point d'entrée : connexion Discord, planification, envoi du bulletin
├── bulletin.js            # Bulletin (texte + carte), cache 15 min et anti-doublon
├── commands/meteo.js      # Commande slash /meteo (délai par utilisateur)
├── meteo_helper.js        # Températures (Open-Meteo), alertes, crédits de la carte
├── gemini_helper.js       # Synthèse et conseils rédigés par Gemini (+ message de secours)
├── http_retry.js          # Requêtes HTTP avec réessais (429 / 5xx / timeout)
├── logger.js              # Logs console + fichier du jour
├── map_helper.js          # Assemblage de la carte et étiquettes des villes
├── map/
│   ├── projection.js      # Zone affichée, conversion lat/lon ↔ pixels
│   ├── weather_grid.js    # Grille de prévisions Open-Meteo + cache
│   ├── clouds.js          # Ciel : soleil, nuages, pluie, isolignes
│   └── layers.js          # Fond géographique, départements, flèches de vent
├── data/
│   ├── basemap.json       # Fond de carte précalculé
│   └── sources/departements.geojson
├── scripts/build-basemap.js   # Regénère data/basemap.json (npm run build:basemap)
├── tests/                 # Tests unitaires (npm test)
├── cities.example.json    # Villes suivies par défaut (à copier en cities.json)
├── .env.example           # Modèle de configuration
├── docs/screenshots/      # Captures du README
└── LICENSE
```

---

## 🚀 Installation

### Prérequis

- Une machine qui reste allumée : un VPS (OVH, Scaleway, Oracle Cloud gratuit…), un Raspberry Pi ou un vieux PC. Le bot est testé sous Ubuntu 22.04+ et Debian 12+ ; 1 cœur et 1 Go de RAM suffisent.
- **Node.js 18 ou plus récent** et **git**.
- Un serveur Discord sur lequel vous avez la permission *Gérer le serveur*.
- Une clé API Gemini gratuite ([Google AI Studio](https://aistudio.google.com/app/apikey)).

### 1. Installer Node.js et git

```bash
sudo apt update && sudo apt install -y git curl
curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # v18 ou plus
```

> ⚠️ Évitez `sudo apt install nodejs` seul : la version fournie par Debian/Ubuntu est souvent trop ancienne.

### 2. Créer le bot Discord

1. Sur le [Discord Developer Portal](https://discord.com/developers/applications) : **New Application**.
2. **General Information** : copiez l'**Application ID** (`CLIENT_ID`).
3. **Bot** → **Reset Token** : copiez le token (`DISCORD_TOKEN`).
   > 🔒 Ce token donne le contrôle total du bot : ne le partagez jamais.
4. **OAuth2 → URL Generator** :
   - scopes `bot` et `applications.commands` ;
   - permissions *View Channels*, *Send Messages*, *Embed Links* et *Attach Files* ;
   - ouvrez l'URL générée pour inviter le bot sur votre serveur.

### 3. Récupérer les identifiants Discord

Activez **Paramètres utilisateur → Avancés → Mode développeur**, puis faites un clic droit :
- sur le serveur → **Copier l'identifiant du serveur** (`GUILD_ID`) ;
- sur le salon de publication → **Copier l'identifiant du salon** (`CHANNEL_ID`).

### 4. Cloner et installer

```bash
git clone https://github.com/aerwx/meteobot-v2.git
cd meteobot-v2
npm install
```

---

## ⚙️ Configuration

### Le fichier `.env`

```bash
cp .env.example .env
nano .env
```

| Variable | Rôle | Où la trouver |
|---|---|---|
| `DISCORD_TOKEN` | Token de connexion du bot | Developer Portal → Bot |
| `CLIENT_ID` | ID de l'application Discord | Developer Portal → General Information |
| `GUILD_ID` | ID de votre serveur | Clic droit sur le serveur |
| `CHANNEL_ID` | Salon où le bulletin est publié | Clic droit sur le salon |
| `GEMINI_API_KEY` | Clé de l'API Gemini | Google AI Studio |

🔒 `.env` est ignoré par git et doit rester sur votre machine. Rendez-le lisible par vous seul, surtout sur une machine partagée :

```bash
chmod 600 .env
```

Si un token a fuité, régénérez-le immédiatement.

### Les villes suivies

Sans configuration, le bot suit les villes de `cities.example.json` (Paris, Lille, Strasbourg, Brest, Bordeaux, Lyon, Marseille). Pour choisir les vôtres :

```bash
cp cities.example.json cities.json
```

Ajoutez ou retirez ensuite des entrées `{ "name": "Ville", "lat": 48.85, "lon": 2.35 }`. Les coordonnées se trouvent sur OpenStreetMap ou Google Maps. `cities.json` n'est pas versionné : votre liste reste privée.

---

## ▶️ Lancer le bot

```bash
npm start
```

Le bot apparaît **en ligne** dans Discord : tapez `/meteo` pour vérifier qu'il répond.

Pour qu'il tourne en permanence et redémarre tout seul, utilisez **pm2** :

```bash
sudo npm install -g pm2
pm2 start index.js --name meteobot
pm2 save
pm2 startup   # puis copiez-collez la commande affichée
```

| Commande | Effet |
|---|---|
| `pm2 status` | Voir si le bot tourne |
| `pm2 logs meteobot` | Afficher les logs en direct |
| `pm2 restart meteobot` | Redémarrer (après une modification) |
| `pm2 stop meteobot` | Arrêter le bot |

---

## ✅ Tests

```bash
npm test
```

Les tests utilisent le lanceur intégré à Node.js (`node --test`) : aucune dépendance supplémentaire, aucun appel réseau, aucune clé nécessaire (Open-Meteo, Gemini et le dessin de la carte sont simulés). Ils couvrent :

- la projection géographique (aller-retour lat/lon ↔ pixels) ;
- la détection des alertes et la validation de `cities.json` ;
- les réessais HTTP (erreurs temporaires réessayées, erreurs définitives non) ;
- le cache du bulletin, la génération unique pour des appels simultanés et le délai de `/meteo`.

---

## 🎨 Personnalisation

**Heure d'envoi** : dans `index.js`, modifiez la ligne suivante, puis redémarrez le bot.

```js
const SEND_HOUR = 7, SEND_MINUTE = 45;
```

L'heure est celle de Paris (`timezone: 'Europe/Paris'`), quel que soit le fuseau du serveur.

**Ton du message** : modifiez `SYSTEM_PROMPT` et `USER_PROMPT_TEMPLATE` dans `gemini_helper.js`.

**Seuils d'alerte** : modifiez `ALERT_THRESHOLDS` dans `meteo_helper.js`.

**Nom et avatar du bot** : changez-les dans l'onglet **Bot** du Developer Portal. Pour un pseudo propre à un serveur, faites un clic droit sur le bot → **Changer le pseudo**.

**Fond de carte** : pour changer la zone affichée (`BOUNDS` dans `map/projection.js`), régénérez le fond avec `npm run build:basemap`.

---

## 🛠️ Dépannage

| Problème | À vérifier |
|---|---|
| Le bot reste **hors ligne** | `DISCORD_TOKEN` correct ? Le bot tourne-t-il (`pm2 status`) ? Voir `pm2 logs meteobot` |
| `Missing Access` au démarrage | Le bot n'est pas sur le serveur `GUILD_ID` : ouvrez le lien d'invitation affiché dans les logs |
| `/meteo` **n'apparaît pas** | Bot invité avec le scope `applications.commands` ? `GUILD_ID` correct ? Redémarrez le bot puis Discord |
| **Aucun message** à l'heure prévue | `CHANNEL_ID` correct ? Permissions du bot dans le salon ? Le bot tournait-il à cette heure ? |
| Message de secours au lieu du texte Gemini | Clé valide ? Quota atteint ou modèle surchargé ? Le détail est dans les logs |
| Bulletin sans carte | Erreur réseau vers Open-Meteo : le détail est dans les logs, le bot réessaie automatiquement |

---

## 📄 Données et crédits

- Données météo : [Open-Meteo.com](https://open-meteo.com/), licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Fond de carte : [Natural Earth](https://www.naturalearthdata.com/), domaine public.
- Limites des départements : [france-geojson](https://github.com/gregoiredavid/france-geojson) de Grégoire David, d'après IGN ADMIN EXPRESS ([Licence Ouverte Etalab](https://www.etalab.gouv.fr/licence-ouverte-open-licence/)).
- Synthèse rédigée par [Gemini](https://ai.google.dev/) (Google).

---

## 📜 Licence

Code distribué sous licence [MIT](LICENSE).
