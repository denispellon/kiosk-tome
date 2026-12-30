# > tome //

> Licence : MIT — Copyright (c) 2026 TwoNest.

## 1. Vision et objectif

Tome est une application web gratuite, open source et statique qui permet de créer ou de modifier un document avec deux points de vue :

- Markdown : écrire directement le source Markdown avec un aperçu réactif ;
- Office : éditer visuellement un document enrichi, comme dans un traitement de texte en ligne.

Un troisième mode, Lecture, présente le document paginé sans les outils d’édition. 

Le document peut ensuite être téléchargé en Markdown (`.md`), en PDF ou en OpenDocument (`.odt`).

L’objectif est de rester simple à utiliser pour un non-développeur tout en conservant un source Markdown exploitable par les développeurs. L’application fonctionne entièrement dans le navigateur, sans compte utilisateur ni backend.

## 2. Interface générale

### Menu principal

Le bouton Menu, placé à droite de l’en-tête, contient :

- les modes Markdown, Office et Lecture
- la gestion document : Nouveau document, Importer et Téléchargement
- les contrôles de zoom (de 40 % à 200 %), avec retour à 100 % en cliquant sur le niveau
- La langue pour basculer l’interface en français ou en anglais.

### Barres latérales

En mode Office, les outils sont regroupés sur les côtés pour laisser davantage de place au document :

- la **barre d’impression** est à gauche et contient des options relatives à la page de manière général
- la **barre principale** est à droite et contient des options relatives au texte et l'édition

En mode Markdown, aucune barre latérale n’est affichée : l’utilisateur dispose uniquement de la zone d'édition et de l'aperçu.

### Smartphones et orientation

Sur les smartphones uniquement, l’interface détecte le passage en portrait ou en paysage et donne des recommendation d'orientation. Le mode Markdown n’affiche pas l’aperçu et conseille le portrait, comme le mode Lecture. Le mode Office conseille le paysage pour faciliter l'intégration et l'affichage des barres d'outils. Une invite propose le changement d’orientation si nécessaire, l’utilisateur peut aussi tourner manuellement son appareil. Rien n'est verrouillé, toutes les orientations restent disponibles dans tous les modes, ce ne sont que des conseils d'utilisation. Les tablettes, elles, conservent exactement le même affichage que les ordinateurs.

### Import

La fenêtre d'import permet de glisser un document dans le cadre ou de cliquer pour le sélectionner. Les formats acceptés sont Markdown (`.md`, `.markdown`, `.txt`) et OpenDocument (`.odt`). Le fichier est converti côté navigateur puis chargé dans l’éditeur.

### Téléchargement

La fenêtre de téléchargement permet de :

- choisir le nom du fichier
- choisir le format PDF, Markdown (.md) ou OpenDocument (.odt)
- pour le PDF, cocher *Télécharger également le document source* pour lancer aussi le fichier `.md` modifiable
- générer un aperçu final pour PDF ou Markdown (pas d’aperçu natif pour ODT)
- lancer le téléchargement.

### Raccourcis

- `Ctrl/Cmd + P` : ouvrir le téléchargement ;
- `Ctrl/Cmd + Z` : annuler ;
- `Ctrl/Cmd + Shift + Z` ou `Ctrl + Y` : rétablir ;
- `Échap` : quitter le mode Lecture ou fermer une modale lorsque cela est possible.

## 4. Les trois modes

### 4.1 Markdown

Le mode Markdown affiche deux panneaux :

- à gauche, une zone de saisie du source Markdown
- à droite, un aperçu HTML réactif (avec synchronisation proportionnelle du défilement)

Aucun outil de mise en forme latéral n’est affiché dans ce mode.

Les marqueurs spéciaux suivants sont reconnus hors des blocs de code :

```markdown
=== pagebreak ===
```
*Force un saut de page*

```markdown
=== sommaire ===
```
*Positionne un sommaire automatique qui sera affiché dans les aperçu, modes Office et dans le document téléchargé*

Pour les balises qui ne sont pas des syntaxe Markdown native, le système utilise des balises HTML (par exemple pour l'alignement de texte). Ici, dans les aperçu et les documents téléchargés, tout est compatible. Si vous ouvrez le document Markdown ensuite dans un autre éditeur, il est possible que cela présente des soucis de compatibilité.

### 4.2 Office

Fonctionnalités disponibles :

- édition visuelle synchronisée avec le Markdown
- gras, italique, souligné, barré
- titres H1 à H6
- listes à puces et numérotées
- citations
- code en ligne et blocs de code avec langage
- liens : création et modification via une fenêtre secondaire
- tableaux : création via une fenêtre secondaire avec choix du nombre de lignes / colonnes et en-tête spécifique
- insertion d'image (convertie dans le fichier Markdown pour la conservation, limitée à 5 Mo)
- traits séparateurs et sauts de page
- alignement gauche, centre, droite ou justifié
- police et interligne, taille du texte, palette de couleurs et surlignage
- création et modification de schémas via une fenêtre secondaire (Sur le fichier Markdown, le schéma est converti en Mermaid dans un bloc de code)

Dans un bloc de code, `Tab` indente la ligne et `Shift + Tab` retire l’indentation. Une petite en-tête au-dessus du bloc affiche le langage à droite ; son menu permet de choisir un langage, d’appliquer la coloration syntaxique et de formater le code. Les espaces, les tabulations et les retours à la ligne sont conservés lors de la synchronisation avec le Markdown.

#### Sommaire en Office

La fenêtre sommaire permet de:

- modifier le titre du sommaire ;
- choisir la profondeur H1, H1–H2 ou H1–H3 ;
- masquer ou afficher le sommaire.

Le sommaire est généré automatiquement en fonction de la profondeur choisie. Le sommaire généré n’est pas une zone de texte éditable. Son marqueur `=== sommaire ===` est conservé dans le Markdown et dans les exports.

### 4.3 Lecture

Le mode Lecture affiche le document paginé sans barres d’outils ni zone d’édition.

Il conserve :

- la pagination réelle des pages ;
- le sommaire et ses numéros de page ;
- les en-têtes et pieds de page ;
- la numérotation `Page X / Y` ;
- le zoom de l’interface.

Le bouton "Quitter le mode lecture" permet de retourner au mode précédent.

## 5. Import, sauvegarde et export

| Format | Import | Export |
| --- | --- | --- |
| Markdown `.md` | Oui | Oui |
| PDF `.pdf` | Non | Oui |
| OpenDocument `.odt` | Oui | Oui |

### Sauvegarde locale

Le contenu Markdown, le mode actif, le zoom et les styles sont sauvegardés automatiquement dans le navigateur avec `localStorage`. Il n’y a pas de compte, de synchronisation cloud ou de base de données.

Nouveau document vide le contenu courant. La sauvegarde locale peut être effacée en vidant le stockage du site dans les réglages du navigateur si nécessaire.

### Export PDF

L’export utilise **pdfmake** et produit un PDF vectoriel avec du texte sélectionnable. Il prend en charge les titres, listes, tableaux, citations, blocs de code, liens, images (y compris dans les paragraphes), schémas Mermaid, sommaire, en-têtes, pieds de page et sauts de page.

### Export et import OpenDocument

L’export ODT utilise **JSZip** pour produire une archive OpenDocument valide (`mimetype`, `content.xml`, `styles.xml`, `meta.xml` et manifeste). Le convertisseur reprend les titres, paragraphes, listes, tableaux, liens, styles de texte, images et blocs de code présents dans le HTML du document. L’import lit le même format et reconvertit son contenu en Markdown. Les éléments propres à une mise en page complexe peuvent être simplifiés selon les capacités.

## 7. Architecture technique

### 7.1 Stack

| Couche | Technologie | Rôle |
| --- | --- | --- |
| Interface | Vue 3 + Vite, JavaScript | Composants réactifs et build statique |
| Édition riche | TipTap 3 / ProseMirror | Édition Office et extensions de document |
| Styles inline et images | TipTap TextStyle, FontSize, Color, Highlight et Image | Tailles, couleurs, surlignage et insertion d’images |
| Markdown | markdown-it | Conversion du source en HTML |
| Sécurité HTML | DOMPurify | Assainissement du HTML généré |
| Coloration | highlight.js | Coloration des blocs de code |
| Synchronisation | Turndown + plugin GFM | Conversion HTML Office vers Markdown |
| Pagination | Paged.js + calcul géométrique | Aperçu Lecture ; repères Office basés sur la hauteur A4 |
| PDF | pdfmake | Génération et téléchargement du PDF |
| OpenDocument | JSZip + XML ODF | Import et export `.odt` dans le navigateur |
| Schémas | Mermaid | Rendu des diagrammes |
| Persistance | localStorage | Sauvegarde locale automatique |

### 7.2 Flux de données

```text
Source Markdown
      │
      ├─ markdown-it ─ DOMPurify ─ HTML ─ aperçu Markdown
      │                                      │
      │                                      ├─ Paged.js ─ mode Lecture
      │                                      ├─ pdfmake ─ export PDF
      │                                      └─ JSZip ─ import/export ODT
      │
      └─ état central ─ TipTap HTML ↔ Turndown ─ Markdown Office
```

Le composant `PaginationCalculator` utilise `officePagination.js` pour mesurer les lignes du DOM Office et calculer les transitions à partir de la hauteur utile A4, sans modifier la feuille en cours d’édition.

### 7.3 Organisation du code

```text
kiosk-tome/
├── index.html
├── vite.config.js
├── package.json
└── src/
    ├── App.vue                         # coquille, modes, zoom, raccourcis
    ├── main.js
    ├── components/
    │   ├── AppToolbar.vue              # en-tête, menu, import, zoom
    │   ├── MarkdownPane.vue            # source Markdown et aperçu
    │   ├── OfficePane.vue              # éditeur TipTap et feuille continue
    │   ├── PreviewPane.vue             # rendu Paged.js en lecture seule
    │   ├── FormatToolbar.vue           # outils de mise en forme Office
    │   ├── ColorPalette.vue            # palette de couleurs et couleur personnalisée
    │   ├── StyleBar.vue                # presets, page, sommaire, en-têtes/pieds
    │   ├── PaginationCalculator.vue    # calcul géométrique des repères Office
    │   ├── SchemaCreator.vue           # création/modification Mermaid
    │   ├── TableCreator.vue            # dimensions avec boutons - / + et en-tête du tableau
    │   ├── HeaderFooterModal.vue       # en-tête, pied de page et pagination
    │   ├── MaterialIcon.vue            # icônes Material Symbols partagées
    │   ├── LinkModal.vue               # création, modification et suppression d’un lien
    │   ├── OrientationPrompt.vue       # invite portrait/paysage pour smartphone
    │   ├── ImportModal.vue             # sélection ou glisser-déposer Markdown/ODT
    │   └── DownloadModal.vue           # nom, format, aperçu et export
    ├── composables/
    │   ├── useDocumentState.js         # état, styles, historique, persistance
    │   ├── useEditorTarget.js          # cible d’édition Markdown
    │   └── useDeviceOrientation.js     # détection et verrouillage d’orientation mobile
    ├── utils/
    │   ├── markdownSync.js             # HTML ↔ Markdown et marqueurs spéciaux
    │   ├── richText.js                 # extensions TipTap, blocs de code et aides clavier
    │   ├── codeBlock.js                # langages, coloration et formatage du code
    │   ├── pagedRender.js              # HTML/CSS, sommaire et Paged.js
    │   ├── officePagination.js         # hauteur A4 en px et pagination des lignes Office
    │   ├── pdfExport.js                # conversion HTML vers pdfmake
    │   ├── odt.js                      # import/export OpenDocument avec JSZip
    │   ├── mermaid.js                  # rendu Mermaid et conversion image
    │   ├── traduction.js               # dictionnaire FR/EN et langue réactive persistée
    │   └── download.js                 # téléchargement d’un Blob
    └── styles/
        └── theme.css                   # styles de l’interface et du document
```

À la racine du dépôt :

```text
├── README.md                           # documentation du projet (anglais)
├── README-FR.md                        # documentation du projet (français)
├── LICENSE                             # licence MIT
└── .github/workflows/deploy-pages.yml  # déploiement GitHub Pages
```

### 7.4 Responsabilités principales

- **`useDocumentState.js`** : état central, rendu Markdown assaini, extraction des titres, presets, historique Annuler/Rétablir et sauvegarde locale.
- **`traduction.js`** : dictionnaire central FR/EN, interpolation des messages, sélecteur de langue et persistance de la préférence.
- **`OfficePane.vue`** : éditeur enrichi, feuille continue, synchronisation avec le Markdown et repères de pagination.
- **`codeBlock.js`** : liste des langages, segmentation highlight.js, formatage JSON et indentation automatique.
- **`ColorPalette.vue`** : palette courte de teintes, libellés pour le surlignage et couleur personnalisée.
- **`TableCreator.vue`** : modale de création du tableau avec contrôleurs `- / +` pour les dimensions et option de première ligne en en-tête.
- **`ImportModal.vue`** : sélection ou glisser-déposer de documents Markdown et OpenDocument, avec validation et messages d’erreur.
- **`LinkModal.vue`** : création et modification d’un lien TipTap, avec suppression du marqueur de lien existant.
- **`odt.js`** : lecture du conteneur ODT et génération d’archives OpenDocument dans le navigateur.
- **`PreviewPane.vue`** : rendu Paged.js strictement en lecture seule pour le mode Lecture.
- **`PaginationCalculator.vue`** : recalcul des repères Office à partir du DOM et des styles, sans remplacer la feuille en cours d’édition.
- **`officePagination.js`** : conversion de la hauteur A4 en px, mesure des lignes TipTap et calcul des sauts automatiques.
- **`pagedRender.js`** : assemblage du contenu, génération du sommaire, CSS d’impression et instance Paged.js pour Lecture.
- **`markdownSync.js`** : règles Turndown pour les tableaux, les blocs de code, l’alignement, Mermaid, le sommaire et les sauts de page.
- **`pdfExport.js`** : conversion du HTML en contenu pdfmake, polices, images et métadonnées de pagination.

## 9. Déploiement GitHub Pages

Le workflow `.github/workflows/deploy-pages.yml` est exécuté à chaque push sur `main`, ainsi que manuellement.

Il :

1. installe les dépendances avec `npm ci` depuis `kiosk-tome/package-lock.json` ;
2. construit l’application avec `npm run build` ;
3. publie `kiosk-tome/dist` avec GitHub Pages Actions.

Dans les réglages du dépôt GitHub, activer **Pages → Build and deployment → Source: GitHub Actions**. L’application sera servie sous :

```text
https://<utilisateur>.github.io/kiosk-tome/
```

`vite.config.js` adapte automatiquement le chemin de base lorsque `GITHUB_PAGES=true`.