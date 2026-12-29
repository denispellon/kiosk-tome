import { computed, ref } from 'vue'

const STORAGE_KEY = 'kiosk-tome:language'
const DEFAULT_LANGUAGE = 'fr'

export const SUPPORTED_LANGUAGES = Object.freeze({
  fr: Object.freeze({ code: 'fr', label: 'Français' }),
  en: Object.freeze({ code: 'en', label: 'English' }),
})

const TRANSLATIONS = {
  fr: {
    'app.menu': 'Menu',
    'app.openMenu': 'Ouvrir le menu',
    'app.mode': 'Mode',
    'app.reading': 'Lecture',
    'app.documentManagement': 'Gestion document',
    'app.zoom': 'Zoom',
    'app.zoomOut': 'Réduire le zoom',
    'app.zoomIn': 'Augmenter le zoom',
    'app.zoomResetTitle': 'Réinitialiser le zoom à 100 %',
    'app.importMarkdown': 'Importer (MD)',
    'app.importDocument': 'Importer',
    'app.newDocument': 'Nouveau document',
    'app.download': 'Téléchargement',
    'app.downloadMenuTitle': 'Télécharger le document en Markdown, PDF ou OpenDocument',
    'app.languageLabel': 'Langue : {language}',
    'app.languageTitle': 'Changer la langue',
    'app.language': 'Langue',
    'app.metaDescription': 'Convertissez vos Markdown en PDF soignés : édition en direct, sommaire paginé, en-têtes et pieds de page. 100 % local, gratuit et open source.',
    'language.french': 'Français',
    'language.english': 'Anglais',
    'app.englishVersionComingSoon': 'Passer à l’anglais',
    'app.frenchVersionComingSoon': 'Passer au français',
    'app.license': 'Licence MIT',
    'app.exitReading': 'Quitter la lecture',
    'app.exitReadingTitle': 'Retour à l’édition (Échap)',
    'app.generatingFile': 'Génération du fichier…',
    'app.generatingFileLabel': 'Génération du fichier',
    'app.inProgress': 'En cours',

    'orientation.landscapeTitle': 'Passez en paysage',
    'orientation.landscapeDescription': 'Pour une meilleure édition sur smartphone, tournez votre appareil ou utilisez le bouton ci-dessous.',
    'orientation.portraitTitle': 'Format portrait',
    'orientation.portraitDescription': 'Pour une meilleure utilisation, revenez en format portrait.',
    'orientation.landscapeAction': 'Passer en paysage',
    'orientation.portraitAction': 'Rebasculer en portrait',
    'orientation.continue': 'Continuer dans l’orientation actuelle',
    'orientation.lockUnavailable': 'Le verrouillage automatique n’est pas disponible sur cet appareil. Tournez manuellement votre smartphone.',

    'common.close': 'Fermer',
    'common.cancel': 'Annuler',
    'common.remove': 'Retirer',
    'common.default': 'Défaut',
    'common.left': 'Gauche',
    'common.center': 'Centre',
    'common.right': 'Droite',
    'common.unknownError': 'erreur inconnue',
    'common.create': 'Créer',
    'common.delete': 'Supprimer',
    'common.toc': 'Sommaire',
    'common.pageCounter': 'Page {page} / {pages}',

    'colors.black': 'Noir',
    'colors.red': 'Rouge',
    'colors.green': 'Vert',
    'colors.blue': 'Bleu',
    'colors.violet': 'Violet',
    'colors.yellow': 'Jaune',
    'colors.orange': 'Orange',
    'colors.pink': 'Rose',

    'fonts.inter': 'Inter (sans serif)',
    'fonts.lora': 'Lora (serif)',
    'fonts.georgia': 'Georgia (serif)',
    'fonts.timesNewRoman': 'Times New Roman (serif)',
    'fonts.jetBrainsMono': 'JetBrains Mono',
    'fonts.roboto': 'Roboto',

    'presets.sobre': 'Sobre',
    'presets.rapport': 'Rapport',
    'presets.technique': 'Technique',
    'presets.notes': 'Notes',

    'document.tocTitle': 'Sommaire',

    'download.defaultFilename': 'document',
    'download.title': 'Télécharger le document',
    'download.filename': 'Nom du fichier',
    'download.format': 'Format',
    'download.alsoSource': 'Télécharger également le document source',
    'download.sourceHelp':
      'Le document source est un markdown (.md) qui vous permettra de charger et modifier ce même document ici plus tard',
    'download.file': 'Fichier :',
    'download.finalPreview': 'Aperçu final',
    'download.generatingPreview': 'Génération de l’aperçu…',
    'download.downloading': 'Téléchargement…',
    'download.previewError': 'Aperçu impossible : {error}',
    'download.success': 'Téléchargement de {filename} lancé.',
    'download.successMultiple': 'Téléchargements de {filename} et {sourceFilename} lancés.',
    'download.error': 'Échec du téléchargement : {error}',
    'download.previewTitle': 'Aperçu final — {filename}',
    'download.pdfPreviewTitle': 'Aperçu final du PDF',
    'download.previewPlaceholder':
      'Choisissez le nom et le format, puis lancez l’aperçu final si besoin.',
    'download.action': 'Télécharger {format}',
    'download.odt': 'OpenDocument (.odt)',
    'download.odtPreviewUnavailable': 'L’aperçu n’est pas disponible pour le format ODT.',

    'import.title': 'Importer un document',
    'import.dropzone': 'Glisser un document ici ou cliquer pour sélectionner',
    'import.formats': 'Markdown (.md, .markdown, .txt) ou OpenDocument (.odt)',
    'import.choose': 'Choisir un fichier',
    'import.selected': 'Fichier sélectionné : {filename}',
    'import.action': 'Importer',
    'import.busy': 'Import en cours…',
    'import.success': '{filename} a été importé.',
    'import.error': 'Import impossible : {error}',
    'import.invalidType': 'Format non pris en charge. Choisissez un fichier Markdown ou ODT.',
    'odt.invalid': 'Fichier ODT invalide ou illisible.',
    'odt.missingContent': 'Le fichier ODT ne contient pas de document lisible.',
    'odt.exportError': 'Export ODT impossible.',

    'headerFooter.title': 'En-tête et pied de page',
    'headerFooter.header': 'En-tête',
    'headerFooter.footer': 'Pied de page',
    'headerFooter.hideHeaderFirstPage': 'Masquer l’en-tête sur la première page',
    'headerFooter.paginationPlaceholder': '(pagination si activée)',
    'headerFooter.pageNumber': 'Pagination « Page {page} / {pages} » (bas droite)',
    'headerFooter.hideFooterFirstPage': 'Masquer le pied sur la première page',

    'markdown.sourcePlaceholder': 'Écrivez ou collez votre Markdown ici…',
    'markdown.textPlaceholder': 'texte',
    'markdown.linkPlaceholder': 'lien',
    'markdown.columnA': 'Colonne A',
    'markdown.columnB': 'Colonne B',
    'markdown.value': 'valeur',
    'markdown.boldPlaceholder': 'gras',
    'markdown.italicPlaceholder': 'italique',
    'markdown.strikethroughPlaceholder': 'barré',

    'preview.renderErrorFallback': 'Échec du rendu paginé',
    'preview.paginationBusy': 'Pagination en cours…',
    'preview.renderError': 'Erreur de rendu : {error}',
    'preview.page': '{count} page',
    'preview.pages': '{count} pages',

    'pagination.unavailable': 'Calcul de pagination indisponible',

    'office.documentLabel': 'Document Office',
    'office.showPrintBar': 'Afficher la barre d’impression',
    'office.hidePrintBar': 'Masquer la barre d’impression',
    'office.tocPlacementNotice':
      'Placez le curseur à l’endroit souhaité dans le document, puis cliquez de nouveau sur Sommaire.',
    'office.paginationWarning':
      'Calcul de pagination indisponible — les repères précédents sont conservés.',
    'office.pageCounter': 'Page {page} / {pages}',
    'office.nextPage': 'Page suivante ({type})',
    'office.manualBreak': 'Saut',
    'office.automaticBreak': 'Auto',
    'office.showMainBar': 'Afficher la barre principale',
    'office.hideMainBar': 'Masquer la barre principale',

    'schema.start': 'Début',
    'schema.processing': 'Traitement',
    'schema.step': 'Étape {number}',
    'schema.invalid': 'Ce schéma Mermaid est invalide. Vérifiez les identifiants et les liens.',
    'schema.emptyError': 'Le schéma ne peut pas être vide.',
    'schema.missing': 'Le schéma à modifier n’existe plus.',
    'schema.editTitle': 'Modifier un schéma',
    'schema.createTitle': 'Créer un schéma',
    'schema.orientation': 'Orientation',
    'schema.horizontal': 'Horizontale',
    'schema.vertical': 'Verticale',
    'schema.nodes': 'Nœuds',
    'schema.addNode': 'Ajouter un nœud',
    'schema.nodeIdLabel': 'Identifiant du nœud',
    'schema.nodeIdPlaceholder': 'Identifiant',
    'schema.nodeTextLabel': 'Texte du nœud',
    'schema.nodeTextPlaceholder': 'Texte affiché',
    'schema.links': 'Liens',
    'schema.addLink': 'Ajouter un lien',
    'schema.startNodeLabel': 'Nœud de départ',
    'schema.to': 'vers',
    'schema.endNodeLabel': 'Nœud d’arrivée',
    'schema.preview': 'Aperçu Mermaid',
    'schema.advancedSource': 'Source Mermaid avancée',
    'schema.saveChanges': 'Enregistrer les modifications',
    'schema.insert': 'Insérer le schéma',

    'style.undoTitle': 'Annuler (Ctrl+Z)',
    'style.undo': 'Annuler',
    'style.redoTitle': 'Rétablir (Ctrl+Shift+Z)',
    'style.redo': 'Rétablir',
    'style.presetsTitle': 'Styles prédéfinis',
    'style.presets': 'Presets',
    'style.reset': 'Réinitialiser les styles',
    'style.pageTitle': 'Marges et échelle des titres',
    'style.margins': 'Marges…',
    'style.marginsMm': 'Marges (mm)',
    'style.decreaseMargins': 'Réduire les marges',
    'style.increaseMargins': 'Augmenter les marges',
    'style.headingScale': 'Échelle des titres',
    'style.decreaseHeadingScale': 'Réduire l’échelle des titres',
    'style.increaseHeadingScale': 'Augmenter l’échelle des titres',
    'style.tocOptions': 'Options du sommaire',
    'style.toc': 'Sommaire',
    'style.tocTitle': 'Titre du sommaire',
    'style.tocDepth': 'Profondeur',
    'style.hideToc': 'Masquer le sommaire',
    'style.showToc': 'Afficher le sommaire',
    'style.headerFooterTitle': 'En-tête, pied de page et pagination',
    'style.headerFooter': 'En-tête & pied',

    'table.rowsError': 'Le nombre de lignes doit être un entier entre {min} et {max}.',
    'table.columnsError': 'Le nombre de colonnes doit être un entier entre {min} et {max}.',
    'table.editorUnavailable': 'L’éditeur n’est pas disponible.',
    'table.insertError': 'Le tableau n’a pas pu être inséré à la position actuelle.',
    'table.createTitle': 'Créer un tableau',
    'table.rows': 'Nombre de lignes',
    'table.decreaseRows': 'Réduire le nombre de lignes',
    'table.increaseRows': 'Augmenter le nombre de lignes',
    'table.columns': 'Nombre de colonnes',
    'table.decreaseColumns': 'Réduire le nombre de colonnes',
    'table.increaseColumns': 'Augmenter le nombre de colonnes',
    'table.headerRow': 'Première ligne en en-tête (titre)',
    'table.help': 'Le tableau sera inséré à la position du curseur dans le document.',
    'table.insert': 'Insérer le tableau',

    'format.fontTitle': 'Police, taille et espacement',
    'format.font': 'Police',
    'format.documentFont': 'Police du document',
    'format.textSize': 'Taille du texte',
    'format.selectedTextSize': 'Taille du texte sélectionné',
    'format.documentDefault': 'Défaut du document',
    'format.spacing': 'Espacement',
    'format.lineHeight': 'Interligne',
    'format.textColor': 'Couleur du texte',
    'format.defaultBlack': 'Défaut (noir)',
    'format.highlight': 'Surlignage',
    'format.defaultNone': 'Défaut (aucun)',
    'format.alignment': 'Alignement',
    'format.alignLeft': 'Aligner à gauche',
    'format.center': 'Centrer',
    'format.alignRight': 'Aligner à droite',
    'format.justify': 'Justifier',
    'format.textStyles': 'Styles du texte',
    'format.bold': 'Gras',
    'format.italic': 'Italique',
    'format.underline': 'Souligné',
    'format.strikethrough': 'Barré',
    'format.chooseTitle': 'Choisir un titre',
    'format.title': 'Titre',
    'format.heading': 'Titre {level}',
    'format.bulletList': 'Liste à puces',
    'format.bullets': 'Puces',
    'format.orderedList': 'Liste numérotée',
    'format.numbered': 'Numérotée',
    'format.quote': 'Citation',
    'format.rulesAndPageBreaks': 'Traits et sauts de page',
    'format.horizontalRule': 'Trait séparateur',
    'format.rule': 'Trait',
    'format.nextPageBreak': 'Page suivante (Saut)',
    'format.insertion': 'Insertion',
    'format.table': 'Tableau',
    'format.addRowBefore': 'Ajouter une ligne au-dessus',
    'format.rowBefore': '+ Ligne avant',
    'format.addRowAfter': 'Ajouter une ligne en dessous',
    'format.rowAfter': '+ Ligne après',
    'format.addColumnBefore': 'Ajouter une colonne avant',
    'format.columnBefore': '+ Colonne avant',
    'format.addColumnAfter': 'Ajouter une colonne après',
    'format.columnAfter': '+ Colonne après',
    'format.insertImage': 'Insérer une image',
    'format.image': 'Image',
    'format.link': 'Lien',
    'format.createSchema': 'Créer un schéma Mermaid',
    'format.schemas': 'Schémas',
    'format.inlineCode': 'Code en ligne',
    'format.code': 'Code',
    'format.codeBlock': 'Bloc de code',
    'format.linkUrlPrompt': 'URL du lien :',
    'link.title': 'Lien',
    'link.editTitle': 'Modifier le lien',
    'link.url': 'URL du lien',
    'link.urlPlaceholder': 'https://exemple.com',
    'link.save': 'Enregistrer',
    'link.delete': 'Supprimer le lien',
    'link.urlRequired': 'Saisissez une URL pour le lien.',
    'link.editorUnavailable': 'L’éditeur n’est pas disponible.',
    'link.saveError': 'Impossible d’enregistrer le lien.',
    'link.deleteError': 'Impossible de supprimer le lien.',
    'color.custom': 'Couleur personnalisée',
    'color.customLabel': '{label} personnalisée',

    'richText.pageBreak': 'Page suivante (Saut)',
    'richText.tocPlaceholder': 'Sommaire — ajoutez des titres pour le générer',
    'richText.replaceImage': 'Cliquer pour remplacer l’image',
    'richText.chooseImage': 'Cliquer pour choisir une image',
    'richText.imageFileError': 'Choisissez un fichier image.',
    'richText.imageSizeError': 'Image trop volumineuse (5 Mo maximum).',
    'richText.imageReadError': 'Impossible de lire cette image.',
    'richText.mermaidEdit': 'Modifier un schéma',
    'richText.mermaidError': 'Diagramme Mermaid invalide — utilisez « Modifier un schéma ».',
    'richText.code': 'Code',
    'richText.chooseCodeLanguage': 'Choisir le langage du bloc de code',
    'richText.plainText': 'Texte brut',
    'richText.language': 'Langage',
    'richText.doubleEnterQuote': 'Double Entrée pour quitter la citation',
    'richText.doubleSpaceCode': 'Double espace pour quitter le code en ligne',
    'richText.placeholder': 'Commencez à écrire votre document…',

    'pagedRender.tocTitle': 'Sommaire',
    'pagedRender.pageNumber': 'Page {page} / {pages}',

    'pdfExport.fontHttpError': 'police {font} ({variant}) : HTTP {status}',
    'pdfExport.fontUnavailable': 'police {font} indisponible',
    'pdfExport.imageUnavailable': '[image indisponible]',
    'pdfExport.pageNumber': 'Page {page} / {pages}',
    'pdfExport.tocTitle': 'Sommaire',

    'mermaid.canvasUnavailable': 'canvas indisponible',
    'mermaid.svgRasterizationError': 'rastérisation SVG impossible',
  },
  en: {
    'app.menu': 'Menu',
    'app.openMenu': 'Open the menu',
    'app.mode': 'Mode',
    'app.reading': 'Reading',
    'app.documentManagement': 'Document management',
    'app.zoom': 'Zoom',
    'app.zoomOut': 'Zoom out',
    'app.zoomIn': 'Zoom in',
    'app.zoomResetTitle': 'Reset zoom to 100%',
    'app.importMarkdown': 'Import (MD)',
    'app.importDocument': 'Import',
    'app.newDocument': 'New document',
    'app.download': 'Download',
    'app.downloadMenuTitle': 'Download the document as Markdown, PDF or OpenDocument',
    'app.languageLabel': 'Language: {language}',
    'app.languageTitle': 'Change language',
    'app.language': 'Language',
    'app.metaDescription': 'Convert your Markdown into polished PDFs: live editing, paginated table of contents, headers and footers. 100% local, free and open source.',
    'language.french': 'French',
    'language.english': 'English',
    'app.englishVersionComingSoon': 'Switch to English',
    'app.frenchVersionComingSoon': 'Switch to French',
    'app.license': 'MIT License',
    'app.exitReading': 'Exit reading mode',
    'app.exitReadingTitle': 'Back to editing (Esc)',
    'app.generatingFile': 'Generating file…',
    'app.generatingFileLabel': 'Generating file',
    'app.inProgress': 'In progress',

    'orientation.landscapeTitle': 'Switch to landscape',
    'orientation.landscapeDescription': 'For a better editing experience on your phone, rotate your device or use the button below.',
    'orientation.portraitTitle': 'Portrait orientation',
    'orientation.portraitDescription': 'For a better experience, switch back to portrait orientation.',
    'orientation.landscapeAction': 'Switch to landscape',
    'orientation.portraitAction': 'Switch back to portrait',
    'orientation.continue': 'Continue in the current orientation',
    'orientation.lockUnavailable': 'Automatic orientation locking is unavailable on this device. Rotate your phone manually.',

    'common.close': 'Close',
    'common.cancel': 'Cancel',
    'common.remove': 'Remove',
    'common.default': 'Default',
    'common.left': 'Left',
    'common.center': 'Center',
    'common.right': 'Right',
    'common.unknownError': 'unknown error',
    'common.create': 'Create',
    'common.delete': 'Delete',
    'common.toc': 'Table of contents',
    'common.pageCounter': 'Page {page} / {pages}',

    'colors.black': 'Black',
    'colors.red': 'Red',
    'colors.green': 'Green',
    'colors.blue': 'Blue',
    'colors.violet': 'Purple',
    'colors.yellow': 'Yellow',
    'colors.orange': 'Orange',
    'colors.pink': 'Pink',

    'fonts.inter': 'Inter (sans-serif)',
    'fonts.lora': 'Lora (serif)',
    'fonts.georgia': 'Georgia (serif)',
    'fonts.timesNewRoman': 'Times New Roman (serif)',
    'fonts.jetBrainsMono': 'JetBrains Mono',
    'fonts.roboto': 'Roboto',

    'presets.sobre': 'Minimal',
    'presets.rapport': 'Report',
    'presets.technique': 'Technical',
    'presets.notes': 'Notes',

    'document.tocTitle': 'Table of contents',

    'download.defaultFilename': 'document',
    'download.title': 'Download document',
    'download.filename': 'Filename',
    'download.format': 'Format',
    'download.alsoSource': 'Also download the source document',
    'download.sourceHelp':
      'The source document is a Markdown file (.md) that lets you load and edit this same document here later',
    'download.file': 'File:',
    'download.finalPreview': 'Final preview',
    'download.generatingPreview': 'Generating preview…',
    'download.downloading': 'Downloading…',
    'download.previewError': 'Preview unavailable: {error}',
    'download.success': 'Download of {filename} started.',
    'download.successMultiple': 'Downloads of {filename} and {sourceFilename} started.',
    'download.error': 'Download failed: {error}',
    'download.previewTitle': 'Final preview — {filename}',
    'download.pdfPreviewTitle': 'PDF final preview',
    'download.previewPlaceholder':
      'Choose a name and format, then start the final preview if needed.',
    'download.action': 'Download {format}',
    'download.odt': 'OpenDocument (.odt)',
    'download.odtPreviewUnavailable': 'Preview is not available for ODT files.',

    'import.title': 'Import a document',
    'import.dropzone': 'Drop a document here or click to select',
    'import.formats': 'Markdown (.md, .markdown, .txt) or OpenDocument (.odt)',
    'import.choose': 'Choose a file',
    'import.selected': 'Selected file: {filename}',
    'import.action': 'Import',
    'import.busy': 'Importing…',
    'import.success': '{filename} has been imported.',
    'import.error': 'Import failed: {error}',
    'import.invalidType': 'Unsupported format. Choose a Markdown or ODT file.',
    'odt.invalid': 'Invalid or unreadable ODT file.',
    'odt.missingContent': 'The ODT file does not contain a readable document.',
    'odt.exportError': 'ODT export failed.',

    'headerFooter.title': 'Header and footer',
    'headerFooter.header': 'Header',
    'headerFooter.footer': 'Footer',
    'headerFooter.hideHeaderFirstPage': 'Hide header on the first page',
    'headerFooter.paginationPlaceholder': '(page numbering if enabled)',
    'headerFooter.pageNumber': 'Page numbering “Page {page} / {pages}” (bottom right)',
    'headerFooter.hideFooterFirstPage': 'Hide footer on the first page',

    'markdown.sourcePlaceholder': 'Write or paste your Markdown here…',
    'markdown.textPlaceholder': 'text',
    'markdown.linkPlaceholder': 'link',
    'markdown.columnA': 'Column A',
    'markdown.columnB': 'Column B',
    'markdown.value': 'value',
    'markdown.boldPlaceholder': 'bold',
    'markdown.italicPlaceholder': 'italic',
    'markdown.strikethroughPlaceholder': 'strikethrough',

    'preview.renderErrorFallback': 'Paged rendering failed',
    'preview.paginationBusy': 'Pagination in progress…',
    'preview.renderError': 'Rendering error: {error}',
    'preview.page': '{count} page',
    'preview.pages': '{count} pages',

    'pagination.unavailable': 'Pagination calculation unavailable',

    'office.documentLabel': 'Office document',
    'office.showPrintBar': 'Show print toolbar',
    'office.hidePrintBar': 'Hide print toolbar',
    'office.tocPlacementNotice':
      'Place the cursor where you want the table of contents in the document, then click Table of contents again.',
    'office.paginationWarning':
      'Pagination calculation unavailable — previous markers have been preserved.',
    'office.pageCounter': 'Page {page} / {pages}',
    'office.nextPage': 'Next page ({type})',
    'office.manualBreak': 'Manual',
    'office.automaticBreak': 'Automatic',
    'office.showMainBar': 'Show main toolbar',
    'office.hideMainBar': 'Hide main toolbar',

    'schema.start': 'Start',
    'schema.processing': 'Processing',
    'schema.step': 'Step {number}',
    'schema.invalid': 'This Mermaid diagram is invalid. Check the identifiers and links.',
    'schema.emptyError': 'The diagram cannot be empty.',
    'schema.missing': 'The diagram to edit no longer exists.',
    'schema.editTitle': 'Edit diagram',
    'schema.createTitle': 'Create diagram',
    'schema.orientation': 'Orientation',
    'schema.horizontal': 'Horizontal',
    'schema.vertical': 'Vertical',
    'schema.nodes': 'Nodes',
    'schema.addNode': 'Add a node',
    'schema.nodeIdLabel': 'Node identifier',
    'schema.nodeIdPlaceholder': 'Identifier',
    'schema.nodeTextLabel': 'Node text',
    'schema.nodeTextPlaceholder': 'Displayed text',
    'schema.links': 'Links',
    'schema.addLink': 'Add a link',
    'schema.startNodeLabel': 'Start node',
    'schema.to': 'to',
    'schema.endNodeLabel': 'End node',
    'schema.preview': 'Mermaid preview',
    'schema.advancedSource': 'Advanced Mermaid source',
    'schema.saveChanges': 'Save changes',
    'schema.insert': 'Insert diagram',

    'style.undoTitle': 'Undo (Ctrl+Z)',
    'style.undo': 'Undo',
    'style.redoTitle': 'Redo (Ctrl+Shift+Z)',
    'style.redo': 'Redo',
    'style.presetsTitle': 'Preset styles',
    'style.presets': 'Presets',
    'style.reset': 'Reset styles',
    'style.pageTitle': 'Margins and heading scale',
    'style.margins': 'Margins…',
    'style.marginsMm': 'Margins (mm)',
    'style.decreaseMargins': 'Decrease margins',
    'style.increaseMargins': 'Increase margins',
    'style.headingScale': 'Heading scale',
    'style.decreaseHeadingScale': 'Decrease heading scale',
    'style.increaseHeadingScale': 'Increase heading scale',
    'style.tocOptions': 'Table of contents options',
    'style.toc': 'Table of contents',
    'style.tocTitle': 'Table of contents title',
    'style.tocDepth': 'Depth',
    'style.hideToc': 'Hide table of contents',
    'style.showToc': 'Show table of contents',
    'style.headerFooterTitle': 'Header, footer and page numbering',
    'style.headerFooter': 'Header & footer',

    'table.rowsError': 'The number of rows must be an integer between {min} and {max}.',
    'table.columnsError': 'The number of columns must be an integer between {min} and {max}.',
    'table.editorUnavailable': 'The editor is unavailable.',
    'table.insertError': 'The table could not be inserted at the current position.',
    'table.createTitle': 'Create a table',
    'table.rows': 'Number of rows',
    'table.decreaseRows': 'Decrease number of rows',
    'table.increaseRows': 'Increase number of rows',
    'table.columns': 'Number of columns',
    'table.decreaseColumns': 'Decrease number of columns',
    'table.increaseColumns': 'Increase number of columns',
    'table.headerRow': 'First row as header (title)',
    'table.help': 'The table will be inserted at the cursor position in the document.',
    'table.insert': 'Insert table',

    'format.fontTitle': 'Font, size and spacing',
    'format.font': 'Font',
    'format.documentFont': 'Document font',
    'format.textSize': 'Text size',
    'format.selectedTextSize': 'Selected text size',
    'format.documentDefault': 'Document default',
    'format.spacing': 'Spacing',
    'format.lineHeight': 'Line height',
    'format.textColor': 'Text color',
    'format.defaultBlack': 'Default (black)',
    'format.highlight': 'Highlight',
    'format.defaultNone': 'Default (none)',
    'format.alignment': 'Alignment',
    'format.alignLeft': 'Align left',
    'format.center': 'Center',
    'format.alignRight': 'Align right',
    'format.justify': 'Justify',
    'format.textStyles': 'Text styles',
    'format.bold': 'Bold',
    'format.italic': 'Italic',
    'format.underline': 'Underline',
    'format.strikethrough': 'Strikethrough',
    'format.chooseTitle': 'Choose a heading',
    'format.title': 'Heading',
    'format.heading': 'Heading {level}',
    'format.bulletList': 'Bulleted list',
    'format.bullets': 'Bullets',
    'format.orderedList': 'Numbered list',
    'format.numbered': 'Numbered',
    'format.quote': 'Quote',
    'format.rulesAndPageBreaks': 'Rules and page breaks',
    'format.horizontalRule': 'Horizontal rule',
    'format.rule': 'Rule',
    'format.nextPageBreak': 'Next page (Break)',
    'format.insertion': 'Insert',
    'format.table': 'Table',
    'format.addRowBefore': 'Add a row above',
    'format.rowBefore': '+ Row before',
    'format.addRowAfter': 'Add a row below',
    'format.rowAfter': '+ Row after',
    'format.addColumnBefore': 'Add a column before',
    'format.columnBefore': '+ Column before',
    'format.addColumnAfter': 'Add a column after',
    'format.columnAfter': '+ Column after',
    'format.insertImage': 'Insert an image',
    'format.image': 'Image',
    'format.link': 'Link',
    'format.createSchema': 'Create a Mermaid diagram',
    'format.schemas': 'Diagrams',
    'format.inlineCode': 'Inline code',
    'format.code': 'Code',
    'format.codeBlock': 'Code block',
    'format.linkUrlPrompt': 'Link URL:',
    'link.title': 'Link',
    'link.editTitle': 'Edit link',
    'link.url': 'Link URL',
    'link.urlPlaceholder': 'https://example.com',
    'link.save': 'Save',
    'link.delete': 'Delete link',
    'link.urlRequired': 'Enter a URL for the link.',
    'link.editorUnavailable': 'The editor is unavailable.',
    'link.saveError': 'Unable to save the link.',
    'link.deleteError': 'Unable to delete the link.',
    'color.custom': 'Custom color',
    'color.customLabel': '{label} custom',

    'richText.pageBreak': 'Next page (Break)',
    'richText.tocPlaceholder': 'Table of contents — add headings to generate it',
    'richText.replaceImage': 'Click to replace the image',
    'richText.chooseImage': 'Click to choose an image',
    'richText.imageFileError': 'Choose an image file.',
    'richText.imageSizeError': 'Image too large (5 MB maximum).',
    'richText.imageReadError': 'Unable to read this image.',
    'richText.mermaidEdit': 'Edit diagram',
    'richText.mermaidError': 'Invalid Mermaid diagram — use “Edit diagram”.',
    'richText.code': 'Code',
    'richText.chooseCodeLanguage': 'Choose the code block language',
    'richText.plainText': 'Plain text',
    'richText.language': 'Language',
    'richText.doubleEnterQuote': 'Press Enter twice to exit the quote',
    'richText.doubleSpaceCode': 'Press Space twice to exit inline code',
    'richText.placeholder': 'Start writing your document…',

    'pagedRender.tocTitle': 'Table of contents',
    'pagedRender.pageNumber': 'Page {page} / {pages}',

    'pdfExport.fontHttpError': 'font {font} ({variant}): HTTP {status}',
    'pdfExport.fontUnavailable': 'font {font} unavailable',
    'pdfExport.imageUnavailable': '[image unavailable]',
    'pdfExport.pageNumber': 'Page {page} / {pages}',
    'pdfExport.tocTitle': 'Table of contents',

    'mermaid.canvasUnavailable': 'canvas unavailable',
    'mermaid.svgRasterizationError': 'SVG rasterization unavailable',
  },
}

const listeners = new Set()

function isSupportedLanguage(language) {
  return (
    typeof language === 'string' &&
    Object.prototype.hasOwnProperty.call(SUPPORTED_LANGUAGES, language)
  )
}

function readStoredLanguage() {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_LANGUAGE
    const stored = localStorage.getItem(STORAGE_KEY)
    return isSupportedLanguage(stored) ? stored : DEFAULT_LANGUAGE
  } catch {
    return DEFAULT_LANGUAGE
  }
}

function updateDocumentLanguage(language) {
  try {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.lang = language
      const metaDescription = document.querySelector('meta[name="description"]')
      if (metaDescription) {
        metaDescription.content = translate('app.metaDescription', {}, language)
      }
    }
  } catch {
    // Le stockage DOM peut être indisponible dans certains contextes.
  }
}

const currentLanguage = ref(readStoredLanguage())
updateDocumentLanguage(currentLanguage.value)

function interpolate(message, params) {
  if (!params || typeof params !== 'object') return message
  return message.replace(/\{([\w.-]+)\}/g, (placeholder, name) => {
    if (!Object.prototype.hasOwnProperty.call(params, name) || params[name] == null) {
      return placeholder
    }
    return String(params[name])
  })
}

export function translate(key, params = {}, language) {
  const normalizedKey = String(key ?? '')
  const requestedLanguage = isSupportedLanguage(language) ? language : currentLanguage.value
  const message =
    TRANSLATIONS[requestedLanguage]?.[normalizedKey] ??
    TRANSLATIONS[DEFAULT_LANGUAGE][normalizedKey] ??
    normalizedKey
  return interpolate(message, params)
}

export function getLanguage() {
  return currentLanguage.value
}

export function setLanguage(language) {
  if (!isSupportedLanguage(language)) return false

  const previousLanguage = currentLanguage.value
  currentLanguage.value = language

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, language)
    }
  } catch {
    // La langue reste utilisable même si la persistance est indisponible.
  }

  updateDocumentLanguage(language)

  if (previousLanguage !== language) {
    const currentListeners = Array.from(listeners)
    for (const listener of currentListeners) {
      try {
        listener(language, previousLanguage)
      } catch {
        // Un abonné en erreur ne doit pas bloquer les autres abonnés.
      }
    }
  }
  return true
}

function toggleLanguage() {
  return setLanguage(currentLanguage.value === 'fr' ? 'en' : 'fr')
}

export function onLanguageChange(listener) {
  if (typeof listener !== 'function') return () => {}
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useTranslation() {
  const language = computed(() => currentLanguage.value)
  const t = (key, params) => translate(key, params, currentLanguage.value)
  return { language, setLanguage, toggleLanguage, t }
}
