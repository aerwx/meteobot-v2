<p align="center">
<img src="logo meteobot.png" alt="Logo MeteoBot" width="160">
</p>

<h1 align="center">☀️ MeteoBot v2</h1>

<p align="center">
<strong>La météo directement sur votre serveur Discord !</strong>
<br>
Un bot qui récupère les prévisions météo, génère une carte
et utilise l'intelligence artificielle pour rédiger un message personnalisé.
</p>

<p align="center">
<img src="https://img.shields.io/badge/Node.js-18%2B-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js">
<img src="https://img.shields.io/badge/Discord.js-Bot-5865F2?style=flat-square&logo=discord&logoColor=white" alt="Discord.js">
<img src="https://img.shields.io/badge/Google-Gemini-4285F4?style=flat-square&logo=googlegemini&logoColor=white" alt="Gemini">
<img src="https://img.shields.io/badge/Plateforme-Linux-FCC624?style=flat-square&logo=linux&logoColor=black" alt="Linux">
</p>

<p align="center">
<a href="#-présentation">Présentation</a> •
<a href="#-fonctionnalités">Fonctionnalités</a> •
<a href="#-technologies-utilisées">Technologies</a> •
<a href="#-installation">Installation</a> •
<a href="#-configuration">Configuration</a> •
<a href="#-déploiement">Déploiement</a>
</p>

📌 Présentation

MeteoBot v2 est un projet personnel de développement d'un bot Discord en JavaScript avec Node.js.

L'objectif est simple : permettre à une communauté Discord de recevoir automatiquement les prévisions météo du jour, directement dans un salon dédié.

Chaque matin, à l'heure configurée, le bot récupère les données météorologiques, génère une carte météo et fait appel à l'API Google Gemini pour rédiger un message adapté aux conditions du jour.

Plutôt qu'un simple affichage de températures, l'idée est de proposer un message agréable à lire, avec quelques conseils pratiques : prendre un parapluie, prévoir une veste ou profiter du soleil !

Le bot dispose également d'une commande /meteo permettant de consulter la météo à la demande.

⚡ Fonctionnalités

Voici les principales fonctionnalités développées dans le projet :

Envoi automatique quotidien : publication des prévisions météo à une heure définie dans la configuration.
Intégration de Gemini : génération de messages personnalisés en fonction des conditions météorologiques.
Carte météo : création d'un support visuel accompagnant les prévisions.
Commande /meteo : consultation de la météo à la demande directement depuis Discord.
Configuration personnalisable : choix de l'heure d'envoi et du fuseau horaire.
Système de logs : enregistrement des événements et des erreurs dans des fichiers journaliers.
Exécution en continu : possibilité d'héberger le bot sur un serveur Linux avec PM2.
🖥️ Aperçu du projet

Le fonctionnement de MeteoBot repose sur plusieurs étapes :

text
       Récupération des données météo
                    |
                    v
          Génération de la carte
                    |
                    v
          Analyse avec Gemini
                    |
                    v
       Création du message personnalisé
                    |
                    v
          Publication sur Discord
                    |
                    v
             Enregistrement
                des logs

🛠️ Technologies utilisées

Le projet repose sur plusieurs technologies et services qui communiquent entre eux.

Technologie	Utilisation
JavaScript	Langage principal du projet
Node.js	Exécution de l'application
Discord.js	Communication avec l'API Discord
Google Gemini API	Génération des messages personnalisés
API météo	Récupération des données météorologiques
Linux	Environnement d'hébergement
PM2	Gestion du processus et redémarrage automatique
Git / GitHub	Gestion et hébergement du code source
📁 Architecture du projet

Le code est organisé en plusieurs fichiers afin de séparer les différentes responsabilités de l'application.

text
meteobot-v2/
│
├── commands/
│   └── meteo.js          # Commande slash /meteo
│
├── logs/                 # Fichiers de logs journaliers
│
├── .env.example          # Modèle de configuration
├── gemini_helper.js      # Communication avec Gemini
├── index.js              # Point d'entrée et planification
├── logger.js             # Gestion des logs
├── map_helper.js         # Génération de la carte météo
├── meteo_helper.js       # Récupération des données météo
│
├── logo meteobot.png
├── package.json
└── package-lock.json


Chaque module possède un rôle précis, ce qui facilite la maintenance du projet et permet de faire évoluer les fonctionnalités sans devoir modifier toute l'application.

🚀 Installation

Vous souhaitez installer votre propre instance de MeteoBot ? Voici les différentes étapes à suivre.

Prérequis

Avant de commencer, vous aurez besoin de :

Une machine Linux ou un VPS.
Node.js 18 ou supérieur.
npm et Git.
Un compte Discord et un serveur sur lequel vous pouvez ajouter un bot.
Une application Discord créée sur le Developer Portal.
Une clé API Google Gemini.
Un compte GitHub pour récupérer le projet.

Environnement conseillé :

Ubuntu 22.04 ou supérieur.
Debian 12 ou supérieur.
1 cœur CPU et 1 Go de RAM minimum.
1. Préparer le serveur

Commencez par mettre à jour votre système et installer les outils nécessaires :

bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl


Installez ensuite Node.js avec le dépôt NodeSource :

bash
curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
sudo apt install -y nodejs


Vérifiez que l'installation s'est bien déroulée :

bash
node -v
npm -v

2. Créer le bot Discord

Rendez-vous sur le Discord Developer Portal.

Cliquez sur New Application et choisissez un nom.
Dans General Information, récupérez l'Application ID. Il correspond à CLIENT_ID.
Dans l'onglet Bot, générez un token. Il correspond à DISCORD_TOKEN.
Ouvrez OAuth2 → URL Generator.

Dans Scopes, sélectionnez :

bot
applications.commands

Dans Bot Permissions, sélectionnez :

View Channels
Send Messages
Embed Links
Attach Files

Copiez ensuite l'URL générée et utilisez-la pour inviter le bot sur votre serveur.

🔒 Le token Discord est une information confidentielle. Ne le partagez jamais et ne le publiez pas sur GitHub.
3. Obtenir une clé API Gemini

MeteoBot utilise Gemini pour générer ses messages personnalisés.

Pour obtenir votre clé :

Rendez-vous sur Google AI Studio.
Connectez-vous avec votre compte Google.
Cliquez sur Create API key.
Copiez la clé obtenue. Elle sera utilisée dans GEMINI_API_KEY.
4. Récupérer les identifiants Discord

Il faut maintenant récupérer l'identifiant de votre serveur et celui du salon destiné à recevoir les prévisions.

Dans Discord :

Ouvrez les paramètres utilisateur.
Allez dans Avancés.
Activez le Mode développeur.

Vous pourrez ensuite :

Faire un clic droit sur votre serveur et sélectionner Copier l'identifiant du serveur (GUILD_ID).
Faire un clic droit sur le salon souhaité et sélectionner Copier l'identifiant du salon (CHANNEL_ID).
5. Récupérer le projet

Clonez le dépôt GitHub et installez les dépendances :

bash
git clone git@github.com:aerwx/meteobot-v2.git
cd meteobot-v2
npm install


Si vous utilisez Git en SSH, assurez-vous que votre clé SSH est configurée sur GitHub. Vous pouvez également utiliser l'URL HTTPS du dépôt.

6. Préparer la configuration

Créez votre fichier .env à partir du modèle fourni :

bash
cp .env.example .env


Ouvrez-le :

bash
nano .env


Renseignez les différentes informations nécessaires. La configuration est détaillée dans la section suivante.

⚙️ Configuration

Le fichier .env permet de renseigner les identifiants et les paramètres nécessaires au fonctionnement du bot.

Voici un exemple de configuration :

env
DISCORD_TOKEN=votre_token_discord
CLIENT_ID=votre_client_id
GUILD_ID=votre_guild_id
CHANNEL_ID=votre_channel_id

GEMINI_API_KEY=votre_cle_gemini

SEND_TIME=07:30
TIMEZONE=Europe/Paris

Détail des variables
Variable	Description
DISCORD_TOKEN	Token de connexion du bot Discord
CLIENT_ID	Identifiant de l'application Discord
GUILD_ID	Identifiant du serveur Discord
CHANNEL_ID	Identifiant du salon de publication
GEMINI_API_KEY	Clé API Google Gemini
SEND_TIME	Heure d'envoi quotidienne au format HH:MM
TIMEZONE	Fuseau horaire utilisé pour la planification

Quelques précisions :

SEND_TIME utilise le format 24 heures. Exemple : 07:30 ou 18:45.
TIMEZONE utilise un identifiant de fuseau horaire reconnu. Pour la France métropolitaine : Europe/Paris.
Sécurité : le fichier .env contient des informations sensibles. Il doit rester privé et être exclu du dépôt GitHub grâce au .gitignore.

Le fichier .env.example sert uniquement de modèle et peut être partagé publiquement.

▶️ Démarrer le bot

Une fois la configuration terminée, vous pouvez lancer MeteoBot depuis le dossier du projet :

bash
node index.js


Si tout fonctionne correctement, le bot devrait apparaître en ligne sur Discord.

Vous pouvez alors tester la commande /meteo pour vérifier que les interactions fonctionnent.

Pour arrêter le bot, utilisez Ctrl + C.

Si un script start est défini dans votre package.json, vous pouvez également utiliser :

bash
npm start

⏰ Envoi automatique

L'un des principaux objectifs de MeteoBot est de publier les prévisions sans intervention manuelle.

Le système de planification permet de définir une heure d'envoi quotidienne.

Lors de chaque exécution, le bot :

Récupère les données météo avec meteo_helper.js.
Génère la carte avec map_helper.js.
Transmet les informations à Gemini avec gemini_helper.js.
Génère un message personnalisé.
Publie les résultats dans le salon Discord configuré.
Enregistre l'exécution dans les logs.
Modifier l'heure de publication

Si la planification est définie directement dans index.js, recherchez l'expression cron :

js
cron.schedule('45 7 * * *', () => {


Les deux premières valeurs correspondent aux minutes puis aux heures.

Quelques exemples :

Heure	Expression cron
07h30	30 7 * * *
09h00	0 9 * * *
12h00	0 12 * * *
18h30	30 18 * * *

Pour programmer un envoi à 9h :

js
cron.schedule('0 9 * * *', () => {


Enregistrez vos modifications puis redémarrez le bot.

Si votre version utilise directement les variables du .env, modifiez plutôt SEND_TIME.

Gestion du fuseau horaire

Pour vérifier le fuseau horaire de votre serveur :

bash
timedatectl


Pour utiliser le fuseau français :

bash
sudo timedatectl set-timezone Europe/Paris


Il est important de vérifier ce paramètre afin d'éviter les décalages horaires lors des publications.

🤖 Intégration de Google Gemini

L'intégration de Gemini apporte une dimension supplémentaire aux messages météo.

Au lieu de simplement afficher des données brutes, MeteoBot transmet les informations météorologiques à l'IA pour obtenir un texte court et naturel.

Par exemple, avec une température de 14°C et des averses prévues dans l'après-midi, le résultat pourrait être :

☔ Journée assez grise avec 14°C et quelques averses prévues cet après-midi. Pense à prendre un parapluie et une petite veste avant de sortir !

L'objectif est de rendre les prévisions plus agréables à consulter et d'apporter quelques conseils adaptés à la journée.

Personnaliser les messages

Le prompt utilisé par Gemini se trouve dans gemini_helper.js.

Il est possible de modifier le style des réponses :

Ton humoristique ou plus sérieux.
Messages courts ou plus détaillés.
Utilisation de davantage d'emojis.
Conseils adaptés aux conditions météorologiques.

En cas d'erreur, vérifiez la clé API, les quotas disponibles et les logs de l'application.

💬 Commande /meteo

En complément de l'envoi automatique, MeteoBot propose une commande slash permettant de demander la météo à tout moment.

Il suffit de saisir :

text
/meteo


Le bot récupère alors les informations météo et renvoie une réponse directement sur Discord.

Cette fonctionnalité permet de consulter les prévisions sans attendre la prochaine publication quotidienne.

🚀 Déploiement avec PM2

Pour une utilisation en continu, il est préférable de ne pas laisser le bot tourner directement dans un terminal.

PM2 permet de gérer les processus Node.js en arrière-plan et de relancer automatiquement l'application en cas de plantage ou de redémarrage du serveur.

Installez PM2 :

bash
sudo npm install -g pm2


Démarrez MeteoBot :

bash
pm2 start index.js --name meteobot


Enregistrez la configuration :

bash
pm2 save


Activez le démarrage automatique :

bash
pm2 startup


PM2 affichera une commande supplémentaire à exécuter pour terminer la configuration.

Commandes utiles
Commande	Fonction
pm2 status	Afficher les processus actifs
pm2 logs meteobot	Consulter les logs en direct
pm2 restart meteobot	Redémarrer le bot
pm2 stop meteobot	Arrêter le bot
pm2 delete meteobot	Supprimer le processus
📝 Gestion des logs

Un système de logs permet de conserver un historique du fonctionnement de MeteoBot.

Les fichiers sont enregistrés dans le dossier logs/, avec un fichier différent pour chaque journée.

Le format utilisé est :

text
logs/bot-AAAA-MM-JJ.log


Par exemple :

text
logs/bot-2026-12-13.log


Ces fichiers permettent notamment de retrouver les erreurs et de vérifier le déroulement des différentes opérations.

Pour consulter les logs en direct avec PM2 :

bash
pm2 logs meteobot

🔄 Mettre à jour le projet

Pour récupérer les dernières modifications du dépôt, placez-vous dans le dossier du projet et exécutez :

bash
git pull
npm install
pm2 restart meteobot


Cela permet de récupérer les modifications, d'installer les éventuelles nouvelles dépendances et de redémarrer l'application.

Pensez à conserver votre fichier .env, qui contient votre configuration personnelle.

🛠️ Dépannage

Voici quelques vérifications à effectuer en cas de problème.

Problème	Vérifications
Le bot reste hors ligne	Vérifier DISCORD_TOKEN et l'état du processus avec pm2 status.
La commande /meteo n'apparaît pas	Vérifier le scope applications.commands et GUILD_ID.
Aucun message automatique	Vérifier CHANNEL_ID, les permissions du bot et la configuration de la planification.
Le message arrive à la mauvaise heure	Vérifier TIMEZONE et le fuseau horaire du serveur.
Gemini renvoie une erreur	Vérifier la clé API, le quota et la connexion réseau.
node: command not found	Vérifier l'installation de Node.js.
Une dépendance est manquante	Exécuter npm install dans le dossier du projet.

En cas de problème, commencez par consulter les logs :

bash
pm2 logs meteobot


Ils permettent souvent de retrouver rapidement l'origine d'une erreur.

🎯 Ce que ce projet m'a permis de mettre en pratique

MeteoBot est avant tout un projet personnel qui me permet de développer et de mettre en pratique différentes compétences en programmation.

À travers ce projet, j'ai notamment travaillé sur :

Le développement d'un bot Discord avec Node.js et Discord.js.
L'intégration et l'utilisation d'API externes.
L'utilisation d'une API d'intelligence artificielle avec Google Gemini.
L'automatisation de tâches avec une planification quotidienne.
La génération de contenus visuels à partir de données météo.
La gestion des variables d'environnement et des informations sensibles.
La mise en place d'un système de logs et de gestion des erreurs.
Le déploiement et l'administration d'une application sur un serveur Linux.

Ce projet me permet également d'expérimenter, d'améliorer mon organisation et de faire évoluer progressivement mon code.

<p align="center">
<strong>Merci d'avoir pris le temps de découvrir MeteoBot ! ☀️</strong>
<br>
<sub>Un projet personnel développé avec Node.js, Discord et un peu d'intelligence artificielle.</sub>
</p>
