# > tome //
*Version française du README disponible à la racine du projet (README-FR)*

> License: MIT — Copyright (c) 2026 TwoNest.

## 1. Vision and Goal

Tome is a free, open-source, static web application for creating or editing documents from two perspectives:

- Markdown: write Markdown source directly with a live preview;
- Office: visually edit a rich document, just like in an online word processor.

A third mode, Reading, displays the paginated document without editing tools.

The document can then be downloaded as Markdown (`.md`), PDF, or OpenDocument (`.odt`).

The goal is to stay simple for non-developers while preserving Markdown source that developers can use. The app runs entirely in the browser, with no user accounts or backend.

## 2. General Interface

### Main Menu

The Menu button, located on the right side of the header, contains:

- Markdown, Office, and Reading modes
- Document management: New document, Import, and Download
- Zoom controls (40% to 200%), with a reset to 100% by clicking the level
- Language selector to switch the interface between French and English.

### Sidebars

In Office mode, tools are grouped on the sides to leave more room for the document:

- the **print bar** is on the left and contains general page options
- the **main bar** is on the right and contains text and editing options

In Markdown mode, no sidebar is shown: you only have the editing area and the preview.

### Smartphones and Orientation

On smartphones only, the interface detects portrait or landscape mode and provides orientation recommendations. Markdown mode hides the preview and recommends portrait, like Reading mode. Office mode recommends landscape to make toolbars easier to fit and display. A prompt suggests rotating if needed, and you can also rotate your device manually. Nothing is locked—all orientations remain available in every mode; these are only usage tips. Tablets keep the exact same layout as desktops.

### Import

The import dialog lets you drag a document into the frame or click to select one. Accepted formats are Markdown (`.md`, `.markdown`, `.txt`) and OpenDocument (`.odt`). The file is converted in the browser and then loaded into the editor.

### Download

The download dialog lets you:

- choose the file name
- choose PDF, Markdown (.md), or OpenDocument (.odt)
- for PDF, check *Also download the source document* to download the editable `.md` file as well
- generate a final preview for PDF or Markdown (no native preview for ODT)
- start the download.

### Shortcuts

- `Ctrl/Cmd + P`: open download;
- `Ctrl/Cmd + Z`: undo;
- `Ctrl/Cmd + Shift + Z` or `Ctrl + Y`: redo;
- `Esc`: exit Reading mode or close a modal when possible.

## 4. The Three Modes

### 4.1 Markdown

Markdown mode displays two panes:

- on the left, a Markdown source input area
- on the right, a live HTML preview (with proportional scroll sync)

No side formatting tools are shown in this mode.

The following special markers are recognized outside code blocks:

```markdown
=== pagebreak ===

```

*Forces a page break*

```markdown
=== sommaire ===

```

*Places an automatic table of contents that will appear in previews, Office mode, and the downloaded document*

For formatting that is not native Markdown syntax, the system uses HTML tags (for example, for text alignment). Here, in previews and downloaded documents, everything is supported. If you later open the Markdown file in another editor, compatibility issues may occur.

### 4.2 Office

Available features:

* visual editing synced with Markdown
* bold, italic, underline, strikethrough
* headings H1 to H6
* bulleted and numbered lists
* blockquotes
* inline code and code blocks with language
* links: create and edit via a secondary dialog
* tables: create via a secondary dialog with row/column counts and a dedicated header
* image insertion (converted into the Markdown file for portability, capped at 5 MB)
* horizontal rules and page breaks
* left, center, right, or justified alignment
* font and line height, font size, color palette, and highlight
* diagram creation and editing via a secondary dialog (in the Markdown file, the diagram is converted to Mermaid inside a code block)

Inside a code block, `Tab` indents the line and `Shift + Tab` outdents it. A small header above the block shows the language on the right; its menu lets you pick a language, apply syntax highlighting, and format the code. Spaces, tabs, and line breaks are preserved when syncing with Markdown.

#### Table of Contents in Office

The table of contents dialog lets you:

* edit the table of contents title;
* choose depth H1, H1–H2, or H1–H3;
* show or hide the table of contents.

The table of contents is generated automatically based on the selected depth. The generated TOC is not an editable text box. Its `=== sommaire ===` marker is preserved in Markdown and exports.

### 4.3 Reading

Reading mode displays the paginated document without toolbars or an editing area.

It preserves:

* actual page breaks;
* the table of contents and its page numbers;
* headers and footers;
* `Page X / Y` numbering;
* interface zoom.

The "Exit reading mode" button returns you to the previous mode.

## 5. Import, Save, and Export

| Format | Import | Export |
| --- | --- | --- |
| Markdown `.md` | Yes | Yes |
| PDF `.pdf` | No | Yes |
| OpenDocument `.odt` | Yes | Yes |

### Local Save

Markdown content, active mode, zoom, and styles are saved automatically in the browser using `localStorage`. There is no account, cloud sync, or database.

New document clears the current content. Local storage can be cleared in your browser settings if needed.

### PDF Export

Export uses **pdfmake** and produces a vector PDF with selectable text. It supports headings, lists, tables, blockquotes, code blocks, links, images (including inline within paragraphs), Mermaid diagrams, table of contents, headers, footers, and page breaks.

### OpenDocument Import and Export

ODT export uses **JSZip** to generate a valid OpenDocument archive (`mimetype`, `content.xml`, `styles.xml`, `meta.xml`, and manifest). The converter handles headings, paragraphs, lists, tables, links, text styles, images, and code blocks from the document HTML. Import reads the same format and converts its content back to Markdown. Complex layout elements may be simplified depending on format support.

## 7. Technical Architecture

### 7.1 Stack

| Layer | Technology | Role |
| --- | --- | --- |
| Interface | Vue 3 + Vite, JavaScript | Reactive components and static build |
| Rich editing | TipTap 3 / ProseMirror | Office editing and document extensions |
| Inline styles & images | TipTap TextStyle, FontSize, Color, Highlight, and Image | Sizes, colors, highlighting, and image insertion |
| Markdown | markdown-it | Source-to-HTML conversion |
| HTML security | DOMPurify | Sanitizing generated HTML |
| Syntax highlighting | highlight.js | Code block highlighting |
| Sync | Turndown + GFM plugin | Office HTML to Markdown conversion |
| Pagination | Paged.js + geometric calculation | Reading preview; Office markers based on A4 height |
| PDF | pdfmake | PDF generation and download |
| OpenDocument | JSZip + ODF XML | Browser-based `.odt` import and export |
| Diagrams | Mermaid | Diagram rendering |
| Persistence | localStorage | Automatic local saving |

### 7.2 Data Flow

```text
Markdown source
      │
      ├─ markdown-it ─ DOMPurify ─ HTML ─ Markdown preview
      │                                      │
      │                                      ├─ Paged.js ─ Reading mode
      │                                      ├─ pdfmake ─ PDF export
      │                                      └─ JSZip ─ ODT import/export
      │
      └─ central state ─ TipTap HTML ↔ Turndown ─ Office Markdown

```

The `PaginationCalculator` component uses `officePagination.js` to measure Office DOM lines and compute page transitions from the usable A4 height, without modifying the sheet being edited.

### 7.3 Code Organization

```text
kiosk-tome/
├── index.html
├── vite.config.js
├── package.json
└── src/
    ├── App.vue                         # shell, modes, zoom, shortcuts
    ├── main.js
    ├── components/
    │   ├── AppToolbar.vue              # header, menu, import, zoom
    │   ├── MarkdownPane.vue            # Markdown source and preview
    │   ├── OfficePane.vue              # TipTap editor and continuous sheet
    │   ├── PreviewPane.vue             # read-only Paged.js render
    │   ├── FormatToolbar.vue           # Office formatting tools
    │   ├── ColorPalette.vue            # color palette and custom color
    │   ├── StyleBar.vue                # presets, page, TOC, headers/footers
    │   ├── PaginationCalculator.vue    # geometric calculation of Office markers
    │   ├── SchemaCreator.vue           # Mermaid creation/editing
    │   ├── TableCreator.vue            # dimensions with - / + buttons and table header
    │   ├── HeaderFooterModal.vue       # header, footer, and pagination
    │   ├── MaterialIcon.vue            # shared Material Symbols icons
    │   ├── LinkModal.vue               # create, edit, and remove a link
    │   ├── OrientationPrompt.vue       # smartphone portrait/landscape prompt
    │   ├── ImportModal.vue             # select or drag-and-drop Markdown/ODT
    │   └── DownloadModal.vue           # name, format, preview, and export
    ├── composables/
    │   ├── useDocumentState.js         # state, styles, history, persistence
    │   ├── useEditorTarget.js          # Markdown editing target
    │   └── useDeviceOrientation.js     # mobile orientation detection and lock
    ├── utils/
    │   ├── markdownSync.js             # HTML ↔ Markdown and special markers
    │   ├── richText.js                 # TipTap extensions, code blocks, keyboard helpers
    │   ├── codeBlock.js                # languages, highlighting, code formatting
    │   ├── pagedRender.js              # HTML/CSS, TOC, and Paged.js
    │   ├── officePagination.js         # A4 height in px and Office line pagination
    │   ├── pdfExport.js                # HTML-to-pdfmake conversion
    │   ├── odt.js                      # OpenDocument import/export with JSZip
    │   ├── mermaid.js                  # Mermaid rendering and image conversion
    │   ├── traduction.js               # FR/EN dictionary and persisted reactive locale
    │   └── download.js                 # Blob download helper
    └── styles/
        └── theme.css                   # UI and document styles

```

At the repository root:

```text
├── README.md                           # project documentation (english)
├── README-FR.md                        # project documentation (french)
├── LICENSE                             # MIT license
└── .github/workflows/deploy-pages.yml  # GitHub Pages deployment

```

### 7.4 Key Responsibilities

* **`useDocumentState.js`**: central state, sanitized Markdown rendering, heading extraction, presets, Undo/Redo history, and local saving.
* **`traduction.js`**: central FR/EN dictionary, message interpolation, language selector, and preference persistence.
* **`OfficePane.vue`**: rich editor, continuous sheet, Markdown sync, and pagination markers.
* **`codeBlock.js`**: language list, highlight.js segmentation, JSON formatting, and auto-indentation.
* **`ColorPalette.vue`**: compact shade palette, highlight labels, and custom color.
* **`TableCreator.vue`**: table creation modal with `- / +` dimension controls and first-row header option.
* **`ImportModal.vue`**: selection or drag-and-drop for Markdown and OpenDocument files, with validation and error messages.
* **`LinkModal.vue`**: create and edit a TipTap link, including removing an existing link mark.
* **`odt.js`**: ODT container reading and OpenDocument archive generation in the browser.
* **`PreviewPane.vue`**: strictly read-only Paged.js rendering for Reading mode.
* **`PaginationCalculator.vue`**: recalculates Office markers from the DOM and styles without replacing the sheet being edited.
* **`officePagination.js`**: converts A4 height to px, measures TipTap lines, and calculates automatic breaks.
* **`pagedRender.js`**: content assembly, TOC generation, print CSS, and Paged.js instance for Reading.
* **`markdownSync.js`**: Turndown rules for tables, code blocks, alignment, Mermaid, TOC, and page breaks.
* **`pdfExport.js`**: converts HTML to pdfmake content, fonts, images, and pagination metadata.

## 9. GitHub Pages Deployment

The `.github/workflows/deploy-pages.yml` workflow runs on every push to `main`, as well as manually.

It:

1. installs dependencies with `npm ci` from `kiosk-tome/package-lock.json`;
2. builds the app with `npm run build`;
3. publishes `kiosk-tome/dist` using GitHub Pages Actions.

In the GitHub repository settings, enable **Pages → Build and deployment → Source: GitHub Actions**. The app will be served at:

```text
https://<username>.github.io/kiosk-tome/

```

`vite.config.js` automatically adjusts the base path when `GITHUB_PAGES=true`.