MINDORA LOCAL, VERSION 1.0
==========================

Un petit site de révision qui marche sans compte, sans serveur et sans clé payante.
Tes données restent sur ton appareil.

Ce qui fonctionne vraiment
--------------------------
- Fiches (question / réponse) rangées dans des paquets.
- Révision avec répétition espacée (algorithme SM-2) : une fiche réussie revient
  après 1 jour, puis 6 jours, puis de plus en plus tard. Une fiche ratée revient demain.
- Quiz à choix multiples fabriqué avec tes fiches (il faut au moins 4 réponses différentes).
- Cours : tu colles un texte ou tu importes un fichier .txt ou .md, et Mindora en tire
  un résumé et les mots importants. C'est un résumé par extraction de phrases, pas de l'IA.
- Progression : objectif du jour, série de jours, graphique des 14 derniers jours.
- Sauvegarde et restauration de toutes tes données.
- Thème clair, sombre ou automatique.

Ce qui n'est PAS dans cette version (et n'est pas simulé)
---------------------------------------------------------
- Assistant pédagogique (IA)
- Lecture de PDF, d'images (OCR) ou de vidéos YouTube
- Comptes et synchronisation entre appareils (pour passer d'un appareil à l'autre,
  utilise l'export puis la restauration)
- Schémas

Ce dossier est séparé de ton dépôt Mindora existant : rien n'y est modifié.
C'est toi qui décides si tu intègres quelque chose.


1) ESSAYER TOUT DE SUITE
------------------------
1. Décompresse le ZIP (dans l'appli Fichiers : appui long sur le ZIP, puis « Extraire »).
2. Ouvre le fichier  tout-en-un.html  avec Chrome.

Sur certains téléphones, un fichier ouvert depuis le stockage ne peut pas enregistrer
tes données : un bandeau orange s'affiche alors en haut de l'écran. Dans ce cas, mets le
site en ligne (partie 2). Il reste gratuit.


2) METTRE LE SITE EN LIGNE GRATUITEMENT (GitHub Pages)
------------------------------------------------------
À faire dans un NOUVEAU dépôt, pas dans ton dépôt mindora.

1. Sur github.com, crée un nouveau dépôt public, par exemple  mindora-local.
2. Dans ce dépôt : « Add file », puis « Upload files ». Choisis tous les fichiers du
   dossier décompressé (le ZIP lui-même n'est pas nécessaire), puis « Commit changes ».
3. Va dans « Settings », puis « Pages ». Dans « Build and deployment », choisis
   « Deploy from a branch », la branche  main  et le dossier  / (root), puis « Save ».
4. Attends environ une minute. Ton site sera à l'adresse
   https://TON-NOM-UTILISATEUR.github.io/mindora-local/
5. Ouvre cette adresse dans Chrome. Menu ⋮ puis « Ajouter à l'écran d'accueil »
   pour l'avoir comme une appli.

Astuce : si les boutons de GitHub sont difficiles à utiliser sur téléphone, active
« Version pour ordinateur » dans le menu ⋮ de Chrome.


3) TES DONNÉES
--------------
- Elles sont enregistrées dans le navigateur de l'appareil (IndexedDB).
- Si tu vides les données du navigateur, tout est effacé.
- Exporte une sauvegarde de temps en temps : Réglages, puis « Exporter un fichier »
  (ou « Copier le texte » si le téléchargement est bloqué).
- Pour restaurer : Réglages, puis « Choisir un fichier » (ou colle le texte), puis
  « Restaurer cette sauvegarde ». Cela remplace les données actuelles.
- Les préférences (objectif du jour, thème) sont gardées à part, dans localStorage.


4) AJOUTER DES FICHES RAPIDEMENT
--------------------------------
Dans un paquet, ouvre « Importer plusieurs fiches » et écris une fiche par ligne :

    Capitale du Mali :: Bamako
    Capitale du Niger :: Niamey

Une tabulation ou un point-virgule à la place de « :: » fonctionne aussi
(pratique pour copier une liste depuis un tableur).


5) LES FICHIERS
---------------
index.html       la page de départ (version en plusieurs fichiers)
style.css        les couleurs et la mise en page (les couleurs sont en haut du fichier)
logic.js         les calculs : répétition espacée, quiz, résumé
store.js         l'enregistrement des données et des préférences
sample.js        les exemples du premier lancement
ui.js            petits outils d'affichage
views-study.js   écrans accueil, paquets, révision, quiz
views-more.js    écrans cours, progression, réglages
main.js          démarrage et navigation
tout-en-un.html  tout ce qui précède dans un seul fichier, pratique pour essayer
README.md        ce fichier

Si tu modifies les fichiers ci-dessus, utilise index.html : tout-en-un.html est une
copie assemblée qui ne suit pas tes modifications.

Les exemples (paquet de capitales et cours sur la répétition espacée) portent la mention
« Exemple » et se suppriment comme le reste. « Réglages », puis « Ajouter les exemples »
les remet.
