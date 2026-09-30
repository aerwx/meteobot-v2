<p align="center">
  <img src="logo meteobot.png" alt="MeteoBot" width="160">
</p>

<h1 align="center">MeteoBot v2</h1>

<p align="center">
  Bot Discord qui publie chaque jour la météo à l'heure de votre choix,<br>
  avec un message personnalisé rédigé par Gemini.
</p>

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
├── logs/                 # Fichiers de logs (ignorés par git)
├── .env                  # Vos secrets (ignoré par git — ne jamais le publier)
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

- **Node.js 18 ou plus récent** (`node -v` pour vérifier)
- Un **bot Discord** créé sur le [Discord Developer Portal](https://discord.com/developers/applications)
- Une **clé API Gemini** (gratuite) sur [Google AI Studio](https://aistudio.google.com/app/apikey)

---

## 🚀 Installation

```bash
git clone git@github.com:awx/meteobot-v2.git
cd meteobot-v2
npm install
cp .env.example .env
```

Ensuite, ouvrez `.env` et remplissez vos valeurs (voir ci-dessous).


### Où trouver les identifiants Discord ?

1. Dans Discord : **Paramètres utilisateur → Avancés → Mode développeur** (à activer).
2. Clic droit sur le serveur → **Copier l'identifiant du serveur** → `GUILD_ID`.
3. Clic droit sur le salon → **Copier l'identifiant du salon** → `CHANNEL_ID`.
4. Sur le Developer Portal, onglet **General Information** → `CLIENT_ID`, onglet **Bot** → **Reset Token** → `DISCORD_TOKEN`.

Le bot doit avoir les permissions **Voir le salon**, **Envoyer des messages**, **Intégrer des liens** et **Joindre des fichiers** dans le salon choisi.

---

## ⏰ Envoi automatique à heure fixe

Au démarrage, `index.js` lit `SEND_TIME` et `TIMEZONE` puis programme l'envoi quotidien.
Chaque jour à cette heure, le bot :

1. récupère la météo du jour via `meteo_helper.js` ;
2. génère la carte via `map_helper.js` ;
3. envoie ces données à Gemini (`gemini_helper.js`) qui rédige un message adapté ;
4. publie le tout dans le salon `CHANNEL_ID` ;
5. écrit le résultat dans le fichier de log du jour.

Pour changer l'heure, modifiez `SEND_TIME` dans `.env` puis **redémarrez le bot**.

---

## 🤖 Message personnalisé par Gemini

Gemini reçoit les données météo (température, pluie, vent, ciel…) et produit un message court et naturel. Par exemple :

> ☔ Journée grise à Paris avec 14°C et des averses l'après-midi. Prends un parapluie et une veste, le vent va souffler un peu !

Pour changer le ton (plus drôle, plus sérieux, avec plus d'emojis…), modifiez le prompt dans `gemini_helper.js`.

Si Gemini ne répond pas (quota, erreur réseau), vérifiez les logs : l'erreur y est enregistrée.

---

## ▶️ Lancer le bot

```bash
node index.js
```

(ou `npm start` si le script est défini dans `package.json`)

### Le laisser tourner en permanence (serveur Debian)

Avec **pm2** :

```bash
sudo npm install -g pm2
pm2 start index.js --name meteobot
pm2 save
pm2 startup        # suivre la commande affichée pour le lancement au démarrage
```

Commandes utiles : `pm2 logs meteobot`, `pm2 restart meteobot`, `pm2 stop meteobot`.

---

## 💬 Commande `/meteo`

Tapez `/meteo` dans un salon où le bot est présent pour recevoir la météo actuelle immédiatement, sans attendre l'envoi programmé.
