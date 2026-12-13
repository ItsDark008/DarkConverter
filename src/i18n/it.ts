export const IT: Record<string, string> = {
  // Navigation & shell
  "Overview": "Panoramica",
  "Image Converter": "Convertitore Immagini",
  "Video Converter": "Convertitore Video",
  "Audio Converter": "Convertitore Audio",
  "Document Converter": "Convertitore Documenti",
  "Data Converter": "Convertitore Dati",
  "Archive Converter": "Convertitore Archivi",
  "History": "Cronologia",
  "Conversion History": "Cronologia Conversioni",
  "Settings": "Impostazioni",
  "About": "Informazioni",
  "Images": "Immagini",
  "Video": "Video",
  "Audio": "Audio",
  "Documents": "Documenti",
  "Data": "Dati",
  "Archives": "Archivi",
  "Engine ready": "Motore pronto",
  "Optional tools missing": "Strumenti opzionali mancanti",
  "Engine attention": "Motore da configurare",
  "Checking engine": "Verifica motore",
  "Collapse sidebar": "Comprimi barra laterale",
  "Expand sidebar": "Espandi barra laterale",
  "Local Engine": "Motore locale",
  "Minimize": "Riduci a icona",
  "Maximize": "Ingrandisci",
  "Restore": "Ripristina",
  "Close": "Chiudi",
  "Cancel": "Annulla",
  "Open": "Apri",
  "Browse": "Sfoglia",
  "Refresh": "Aggiorna",
  "Reset": "Ripristina",
  "Clear": "Pulisci",
  "Remove": "Rimuovi",
  "Try again": "Riprova",
  "Loading": "Caricamento",
  "Keyboard shortcuts": "Scorciatoie da tastiera",

  // States
  "Queued": "In coda",
  "Converting": "Conversione",
  "Completed": "Completato",
  "Failed": "Fallito",
  "Cancelled": "Annullato",

  // Overview
  "Your local file conversions at a glance.": "Le tue conversioni locali a colpo d'occhio.",
  "Drop any file to start converting": "Trascina qualsiasi file per iniziare",
  "DarkConverter detects the file type automatically and opens the matching workspace. All processing stays local.":
    "DarkConverter riconosce automaticamente il formato e apre la sezione corretta. Tutto avviene in locale sul tuo PC.",
  "Drop files to add": "Rilascia i file per aggiungerli",
  "Browse files": "Scegli file",
  "Active conversions": "Conversioni attive",
  "Total output": "Output totale",
  "Nothing converting": "Nessuna conversione attiva",
  "Conversions you start appear here with live progress and are saved directly to your output folder.":
    "Le conversioni avviate compaiono qui con il progresso in tempo reale e vengono salvate direttamente nella cartella di output.",
  "Recent activity": "Attività recente",
  "Open history": "Apri cronologia",
  "No conversions yet": "Nessuna conversione",
  "Completed, failed and cancelled conversions are recorded locally on this device.":
    "Le conversioni completate, fallite o annullate vengono registrate localmente su questo dispositivo.",
  "Format workspaces": "Aree di conversione",
  "Conversion engines": "Motori di conversione",
  "Inspect": "Gestisci",
  "Install missing": "Installa mancanti",
  "Installing…": "Installazione…",
  "Missing": "Mancante",
  "Optional": "Opzionale",
  "Ready": "Pronto",
  "{count} queued": "{count} in coda",
  "{count} active": "{count} attive",

  // Workspaces
  "Open output folder": "Apri cartella output",
  "Clear finished": "Pulisci completati",
  "Clear list": "Svuota lista",
  "Ready to convert ({count})": "Pronti da convertire ({count})",
  "Conversions": "Conversioni",
  "No conversions in this session": "Nessuna conversione in questa sessione",
  "Add files above, choose a target format, and click Start conversion.":
    "Aggiungi i file sopra, scegli il formato di destinazione e clicca Avvia conversione.",
  "Conversion settings": "Impostazioni conversione",
  "Target format": "Formato di destinazione",
  "Choose the output format. Hover or open the list to compare file size, quality and compatibility.":
    "Scegli il formato finale. Apri il menu per confrontare peso, qualità e compatibilità.",
  "Start conversion": "Avvia conversione",
  "Starting…": "Avvio…",
  "Convert {count} files": "Converti {count} file",
  "Supported formats": "Formati supportati",
  "Batch conversion is supported — add one or multiple files.": "Conversione multipla supportata: aggiungi uno o più file.",
  "Optional runtime dependency not detected": "Dipendenza opzionale non rilevata",
  "All other formats in this workspace are ready locally.": "Tutti gli altri formati in questa sezione sono già pronti in locale.",
  "Conversion started": "Conversione avviata",
  "{count} conversions started": "{count} conversioni avviate",
  "Open file": "Apri file",
  "Show in folder": "Mostra nella cartella",

  // Category descriptions
  "Convert raster and vector images with quality, resize and metadata controls.":
    "Converti immagini con controllo di qualità, ridimensionamento e rimozione metadati.",
  "Transcode video containers locally with FFmpeg, CRF quality and resolution scaling.":
    "Converti video in locale con FFmpeg, controllo qualità CRF, risoluzione e FPS.",
  "Convert lossless and compressed audio tracks with bitrate and sample-rate control.":
    "Converti tracce audio lossless o compresse scegliendo bitrate, frequenza e canali.",
  "Convert documents between PDF, DOCX, TXT, RTF, ODT and legacy DOC.":
    "Converti documenti tra PDF, DOCX, TXT, RTF, ODT e vecchio formato DOC.",
  "Transform structured data cleanly between JSON, XML, CSV, YAML and TOML.":
    "Trasforma dati strutturati tra JSON, XML, CSV, YAML e TOML con formattazione pulita.",
  "Repack archives between ZIP, TAR, GZ and 7Z with configurable compression.":
    "Riconfeziona archivi tra ZIP, TAR, GZ e 7Z scegliendo il livello di compressione.",

  // Image options
  "Quality": "Qualità",
  "Higher values keep finer details at a larger file size. 85% looks nearly identical to 100% while saving 40–60% space; 65–75% is ideal for web.":
    "Valori più alti mantengono più dettagli ma pesano di più. 85% è quasi identico al 100% ma occupa il 40–60% in meno; 65–75% è ideale per il web.",
  "Width (px)": "Larghezza (px)",
  "Height (px)": "Altezza (px)",
  "Original": "Originale",
  "Leave blank to keep original dimensions. Setting only one side scales the other automatically when aspect ratio is locked.":
    "Lascia vuoto per mantenere le dimensioni originali. Impostando un solo lato l'altro si adatta in proporzione.",
  "Maintain aspect ratio": "Mantieni proporzioni",
  "Prevents stretching: fits inside your target size instead of forcing exact width and height.":
    "Evita deformazioni: adatta l'immagine nelle dimensioni scelte senza schiacciarla.",
  "Lossless encoding": "Codifica senza perdita (Lossless)",
  "Keeps 100% identical pixels (like PNG) instead of compressing. Files are typically 2–4× larger than quality 85%.":
    "Mantiene i pixel identici al 100% (come PNG) senza compressione. I file pesano in genere 2–4× in più rispetto a qualità 85%.",
  "Strip EXIF metadata": "Rimuovi metadati EXIF",
  "Removes camera model, GPS coordinates and dates for privacy and slightly smaller files.":
    "Elimina modello fotocamera, posizione GPS e date per privacy e file leggermente più leggeri.",

  // Video options
  "Quality (CRF)": "Qualità video (CRF)",
  "Lower CRF = sharper video & bigger file. 18 is visually lossless (~2× larger), 23 is the standard balance, 28+ cuts size in half with softer detail.":
    "CRF più basso = video più nitido ma più pesante. 18 è quasi senza perdita (~2× più grande), 23 è il bilanciamento standard, 28+ dimezza il peso riducendo i dettagli fini.",
  "Higher quality (14)": "Massima qualità (14)",
  "Smaller file (35)": "File più leggero (35)",
  "Resolution": "Risoluzione",
  "Downscaling from 4K to 1080p cuts file size by ~60–75% and converts much faster; 720p is ideal for quick sharing.":
    "Scalare da 4K a 1080p riduce il peso del 60–75% ed è molto più veloce; 720p è ottimo per invio rapido.",
  "Keep original": "Mantieni originale",
  "Frame rate": "Fotogrammi al secondo (FPS)",
  "60 fps looks ultra-smooth for gaming/sports; 30 fps is standard web video (half the frames); 24 fps gives a cinema look.":
    "60 fps è fluidissimo (gaming/sport); 30 fps è lo standard web; 24 fps ha resa cinematografica.",
  "Audio track": "Traccia audio",
  "Choose how to handle video sound. Copy keeps the original audio untouched (fastest).":
    "Scegli come trattare l'audio del video. Copia mantiene la traccia originale senza ricodifica (più veloce).",

  // Audio options
  "Bitrate": "Bitrate",
  "Higher kbps = better audio fidelity and larger file. 192 kbps sounds transparent to most ears (~1.4 MB/min); 320 kbps is max MP3 (~2.4 MB/min); 128 kbps is compact (~1 MB/min).":
    "Più kbps = maggiore fedeltà e file più grande. 192 kbps è trasparente per quasi tutti (~1,4 MB/min); 320 kbps è il massimo MP3 (~2,4 MB/min); 128 kbps è compatto (~1 MB/min).",
  "Sample rate": "Frequenza di campionamento",
  "48 kHz is standard for video/streaming; 44.1 kHz is Audio CD quality; 22 kHz saves space for voice recordings.":
    "48 kHz è lo standard video/streaming; 44.1 kHz è qualità CD; 22 kHz risparmia spazio per voce e appunti.",
  "Channels": "Canali audio",
  "Stereo keeps left/right separation for music; Mono merges to 1 channel (~30–50% smaller, great for podcasts and voice).":
    "Stereo mantiene destra/sinistra per la musica; Mono unisce in 1 canale (30–50% più leggero, ideale per voce e podcast).",
  "Stereo": "Stereo",
  "Mono": "Mono",

  // Document options
  "Page size": "Formato pagina",
  "A4 (210×297 mm) is the international/European standard; US Letter (8.5×11 in) is standard in North America.":
    "A4 (210×297 mm) è lo standard europeo/internazionale; US Letter (8,5×11 pollici) è lo standard nordamericano.",
  "Base font size": "Dimensione testo",
  "Controls body text size in generated PDF/DOCX. 11 pt is standard; 10 pt fits more per page; 12–14 pt improves readability.":
    "Controlla la dimensione del testo nei PDF/DOCX generati. 11 pt è lo standard; 10 pt fa stare più testo; 12–14 pt facilita la lettura.",

  // Data options
  "Pretty-print output": "Formatta in modo leggibile",
  "Adds indentation and line breaks for humans vs compact single-line output (smaller for APIs and scripts).":
    "Aggiunge indentazione e a capo per leggere facilmente, invece di un'unica riga compatta (più leggera per API e script).",
  "Indentation": "Indentazione",
  "2 spaces is compact and standard in JS/YAML; 4 spaces makes deeply nested structures easier to scan.":
    "2 spazi è compatto e standard in JS/YAML; 4 spazi rende più chiare le strutture molto annidate.",
  "CSV delimiter": "Separatore CSV",
  "Comma (,) is universal; Semicolon (;) opens directly in columns in Italian/European Excel; Tab creates TSV.":
    "Virgola (,) è lo standard internazionale; Punto e virgola (;) apre subito in colonne su Excel italiano/europeo; Tab crea un TSV.",

  // Archive options
  "Compression level": "Livello di compressione",
  "Balances speed vs final archive size. Higher compression saves more space on text/code, less on already-compressed media (JPG/MP4).":
    "Bilancia velocità e dimensione finale. Una compressione alta risparmia molto su testo/codice, poco su file già compressi (JPG/MP4).",

  // Settings sections
  "General": "Generali",
  "Conversion": "Conversione",
  "Appearance": "Aspetto",
  "Engine": "Motori",
  "Privacy": "Privacy",
  "Queue & Files": "Coda e File",
  "Default output folder": "Cartella di output predefinita",
  "Converted files are saved directly to this folder on your computer.":
    "I file convertiti vengono salvati direttamente in questa cartella sul tuo computer.",
  "Concurrent conversions": "Conversioni simultanee",
  "How many files convert at the same time. 1–2 keeps the PC quiet and responsive; 4–6 is faster on multi-core CPUs for large batches.":
    "Quanti file vengono convertiti insieme. 1–2 mantiene il PC silenzioso e reattivo; 4–6 è più veloce su CPU multi-core per batch grandi.",
  "When an output file exists": "Se il file di destinazione esiste già",
  "Decide whether to keep previous conversions safely by adding (1), (2)… or replace the existing file.":
    "Scegli se conservare le versioni precedenti aggiungendo (1), (2)… oppure sovrascrivere il file esistente.",
  "Clean temporary files automatically": "Pulisci automaticamente i file temporanei",
  "Deletes intermediate upload and extraction buffers as soon as each conversion finishes (recommended to save disk space).":
    "Elimina i buffer temporanei appena finisce ogni conversione (consigliato per non occupare spazio su disco).",
  "Application": "Applicazione",
  "Language": "Lingua",
  "Interface language for menus, labels and hints. System default follows your operating system.":
    "Lingua dell'interfaccia, dei menu e delle descrizioni. Predefinita di sistema segue la lingua del PC.",
  "System default": "Predefinita di sistema",
  "Use the system window frame": "Usa la barra finestra di sistema",
  "Replaces DarkConverter's custom title bar with your OS window border. Useful on tiling Linux window managers.":
    "Sostituisce la barra del titolo di DarkConverter con quella del sistema operativo. Utile su alcuni window manager Linux.",
  "Confirm before closing during conversions": "Chiedi conferma prima di chiudere durante conversioni",
  "Prevents accidentally cancelling active conversions if you close the window.":
    "Evita di interrompere per sbaglio conversioni ancora in corso quando chiudi la finestra.",

  // Conversion defaults
  "Default conversion presets": "Preset di conversione predefiniti",
  "Default image quality": "Qualità immagini predefinita",
  "Starting quality for JPG, WEBP and AVIF. 85% is the sweet spot (~50% smaller than 100% with virtually identical look).":
    "Qualità iniziale per JPG, WEBP e AVIF. 85% è il miglior compromesso (~50% più leggero del 100% con resa quasi identica).",
  "Default video quality (CRF)": "Qualità video predefinita (CRF)",
  "Starting CRF for video transcoding. 18 = near-lossless (large), 23 = balanced default, 28 = compact (~50% smaller).":
    "CRF iniziale per i video. 18 = quasi senza perdita (pesante), 23 = bilanciato, 28 = compatto (~50% più leggero).",
  "Default audio bitrate": "Bitrate audio predefinito",
  "Starting bitrate for MP3, AAC, OGG and M4A. 192 kbps is transparent for most music; 320 kbps is maximum MP3; 128 kbps is compact.":
    "Bitrate iniziale per MP3, AAC, OGG e M4A. 192 kbps è trasparente per la musica; 320 kbps è il massimo MP3; 128 kbps è compatto.",
  "Default archive compression": "Compressione archivi predefinita",
  "Starting level for ZIP, GZ and 7Z. Normal balances speed and size; Store is instant with no compression; Maximum is slowest and smallest.":
    "Livello iniziale per ZIP, GZ e 7Z. Normale bilancia velocità e peso; Store è istantaneo senza comprimere; Massimo è più lento ma più piccolo.",

  // Appearance
  "Theme": "Tema",
  "OLED black uses pure #000000 surfaces (turns pixels off on OLED screens); Dark uses softer charcoal gray (#0B0B0D) for lower contrast.":
    "OLED nero usa nero puro #000000 (spegne i pixel sugli schermi OLED); Scuro usa grigio antracite (#0B0B0D) con contrasto più morbido.",
  "OLED black": "OLED nero",
  "Dark": "Scuro",
  "Background": "Sfondo OLED",
  "Accent color": "Colore accent",
  "Highlights active buttons, progress bars and the selected navigation item.":
    "Evidenzia pulsanti principali, barre di progresso e voce attiva nella sidebar.",
  "Layout": "Layout",
  "Sidebar": "Barra laterale",
  "Remember state keeps your manual toggle; Collapse automatically shrinks to icons on narrow windows (< 1100 px).":
    "Ricorda stato mantiene la tua scelta manuale; Comprimi automaticamente riduce a icone su finestre strette (< 1100 px).",
  "Shows only icons (60 px wide) instead of full labels (228 px wide) to maximize workspace room.":
    "Mostra solo le icone (60 px) invece delle etichette complete (228 px) per dare più spazio all'area di lavoro.",
  "Interface density": "Densità interfaccia",
  "Comfortable (14 px) has generous spacing; Compact (13 px) fits more files and settings on screen at once.":
    "Comoda (14 px) offre più respiro; Compatta (13 px) mostra più file e opzioni contemporaneamente.",
  "Comfortable": "Comoda",
  "Compact": "Compatta",
  "Animations": "Animazioni",
  "Smooth hover, sidebar and dialog transitions. Turning off makes UI switches instantaneous (OS reduced-motion is always honored).":
    "Transizioni fluide per menu, sidebar e finestre. Disattivandole i cambi diventano istantanei (rispetta sempre le impostazioni OS).",

  // Engine
  "Conversion backends & system tools": "Motori di conversione e strumenti di sistema",
  "Sources": "Origine strumenti",
  "Use tools installed on this system": "Usa strumenti già installati sul sistema",
  "When on, DarkConverter uses FFmpeg, 7-Zip or tar found on your system PATH if no managed copy is installed. Turn off to use only DarkConverter's managed downloads.":
    "Se attivo, DarkConverter usa FFmpeg, 7-Zip o tar già presenti sul sistema se non c'è una copia gestita. Disattiva per usare solo i binari scaricati dall'app.",
  "Repair FFmpeg": "Ripara FFmpeg",
  "Repair FFmpeg & FFprobe?": "Riparare FFmpeg e FFprobe?",
  "DarkConverter will re-download FFmpeg and FFprobe from official builds into its own data folder, replacing any existing managed copy.":
    "DarkConverter scaricherà di nuovo FFmpeg e FFprobe dalle build ufficiali nella propria cartella dati, sostituendo la copia gestita.",
  "Download LibreOffice": "Scarica LibreOffice",
  "Available": "Disponibile",
  "Bundled": "Integrato",
  "Managed": "Gestito",
  "System": "Sistema",
  "Not installed": "Non installato",

  // Privacy
  "Storage & Data": "Archiviazione e Dati",
  "Clear temporary files": "Pulisci file temporanei",
  "Clear conversion history": "Cancella cronologia conversioni",
  "Reset all settings": "Ripristina tutte le impostazioni",
  "Removes all history entries. Converted output files are not deleted.":
    "Rimuove tutte le voci della cronologia. I file convertiti su disco non vengono eliminati.",
  "Restores every setting to its default. History and output files are kept.":
    "Ripristina tutte le impostazioni ai valori iniziali. Cronologia e file convertiti vengono mantenuti.",

  // History
  "Every conversion is recorded locally on this device. Removing an entry keeps output files unless you choose to delete them.":
    "Ogni conversione viene salvata localmente su questo dispositivo. Rimuovere una voce mantiene i file su disco salvo diversa scelta.",
  "Clear history": "Svuota cronologia",
  "Search file names and formats": "Cerca nomi file e formati",
  "All categories": "Tutte le categorie",
  "Any status": "Qualsiasi stato",
  "Newest first": "Più recenti",
  "Oldest first": "Meno recenti",
  "File name": "Nome file",
  "Largest first": "Più grandi",
  "No matching conversions": "Nessuna conversione trovata",
  "No history yet": "Nessuna cronologia",
  "Try a different search or filter.": "Prova una ricerca o un filtro diverso.",
  "Completed, failed and cancelled conversions will be listed here.":
    "Le conversioni completate, fallite e annullate compariranno qui.",
  "Remove selected": "Rimuovi selezionati",
  "Remove from history": "Rimuovi dalla cronologia",

  // About
  "Any file. Local speed.": "Ogni file. Velocità locale.",
  "Created by": "Creato da",
  "Local-first privacy": "Privacy locale",
  "Licenses": "Licenze",
  "Changelog": "Cronologia versioni",
  "Switch between pages": "Cambia pagina",
  "Collapse or expand the sidebar": "Comprimi o espandi la barra laterale",
  "Open settings": "Apri impostazioni",
  "Show keyboard shortcuts": "Mostra scorciatoie da tastiera",
  "Version": "Versione",
  "just now": "ora",
  "This view ran into a problem": "Questa vista ha riscontrato un problema",
  "DarkConverter could not start": "Impossibile avviare DarkConverter",
  "Cancel conversion": "Annulla conversione",
  "Remove job": "Rimuovi attività",
  "Could not cancel conversion": "Impossibile annullare la conversione",
  "Could not remove job": "Impossibile rimuovere l'attività",
  "Could not open file": "Impossibile aprire il file",
  "Could not open folder": "Impossibile aprire la cartella",
  "Drop {category} here or browse": "Trascina qui i file ({category}) o sfoglia",
  "Requires {dep}": "Richiede {dep}",

  // Updated category descriptions
  "Convert raster and vector images with quality, resize, rotation and PDF export.":
    "Converti immagini con controllo di qualità, ridimensionamento, rotazione ed esportazione PDF.",
  "Transcode video locally with codec selection, trim, GIF export and audio extraction.":
    "Converti video in locale scegliendo codec, taglio, esportazione GIF ed estrazione audio.",
  "Convert audio tracks with bitrate, loudness normalization and trim controls.":
    "Converti tracce audio con bitrate, normalizzazione volume e taglio.",
  "Convert documents between PDF, DOCX, Markdown, HTML, TXT, RTF, ODT and DOC.":
    "Converti documenti tra PDF, DOCX, Markdown, HTML, TXT, RTF, ODT e vecchio DOC.",

  // OLED presets & picker
  "The base color of the OLED theme. Cards, borders and menus are derived from it. Pure black turns pixels off on OLED displays.":
    "Colore base del tema OLED da cui vengono ricavati card, bordi e menu. Il nero puro spegne i pixel sugli schermi OLED.",
  "Pure black": "Nero puro",
  "Midnight": "Mezzanotte",
  "Plum": "Prugna",
  "Forest": "Foresta",
  "Ember": "Brace",
  "Graphite": "Grafite",
  "This color is too bright for the OLED theme.": "Questo colore è troppo chiaro per il tema OLED.",

  // Engine tool descriptions & notes
  "High-speed local image processing for PNG, JPG, WEBP, AVIF, GIF, SVG and ICO.":
    "Elaborazione immagini locale ad alta velocità per PNG, JPG, WEBP, AVIF, GIF, SVG e ICO.",
  "Local video and audio transcoding (MP4, MKV, MOV, WEBM, AVI, MP3, WAV, FLAC, AAC, OGG, M4A).":
    "Transcodifica locale video e audio (MP4, MKV, MOV, WEBM, AVI, MP3, WAV, FLAC, AAC, OGG, M4A).",
  "Reads media duration and stream metadata for accurate conversion progress.":
    "Legge durata e metadati dei flussi multimediali per mostrare un progresso accurato.",
  "Local PDF, DOCX, TXT, RTF and ODT conversion powered by pdf-lib, docx, mammoth and pdf-parse.":
    "Conversione locale di PDF, DOCX, MD, HTML, TXT, RTF e ODT tramite librerie integrate.",
  "Local structured data conversion for JSON, XML, CSV, YAML and TOML.":
    "Conversione locale di dati strutturati tra JSON, XML, CSV, YAML e TOML.",
  "Handles 7Z archive extraction and creation alongside ZIP/TAR/GZ.":
    "Gestisce estrazione e creazione di archivi 7Z insieme a ZIP/TAR/GZ.",
  "Handles TAR and GZ (.tar.gz) archive extraction and creation.":
    "Gestisce estrazione e creazione di archivi TAR e GZ (.tar.gz).",
  "Optional backend for legacy binary Microsoft Word (.doc) documents.":
    "Motore opzionale per i vecchi documenti binari Microsoft Word (.doc).",
  "Click Install missing above to download FFmpeg automatically into DarkConverter.":
    "Clicca Installa mancanti sopra per scaricare automaticamente FFmpeg dentro DarkConverter.",
  "Click Install missing above to download standalone 7-Zip automatically into DarkConverter.":
    "Clicca Installa mancanti sopra per scaricare automaticamente 7-Zip dentro DarkConverter.",
  "Only needed for legacy .DOC files. PDF, DOCX, TXT, RTF and ODT work built-in without LibreOffice.":
    "Serve solo per i vecchi file .DOC. PDF, DOCX, MD, HTML, TXT, RTF e ODT funzionano già integrati senza LibreOffice.",

  // Privacy & confirm dialogs
  "DarkConverter processes every file locally on this device. There is no telemetry, no analytics, no accounts, and no cloud upload.":
    "DarkConverter elabora ogni file localmente su questo dispositivo. Nessuna telemetria, nessuna analisi, nessun account e nessun caricamento sul cloud.",
  "Deletes leftover intermediate buffers ({size} currently used).":
    "Elimina i buffer temporanei residui ({size} attualmente occupati).",
  "Temporary files cleared": "File temporanei eliminati",
  "{size} freed": "{size} liberati",
  "Could not clear temporary files": "Impossibile eliminare i file temporanei",
  "Clear conversion history?": "Cancellare la cronologia conversioni?",
  "Reset all settings?": "Ripristinare tutte le impostazioni?",
  "Every history entry is removed. Converted files stay on disk. This cannot be undone.":
    "Tutte le voci della cronologia verranno rimosse. I file convertiti restano su disco. Questa azione non può essere annullata.",
  "All settings return to their defaults. This cannot be undone.":
    "Tutte le impostazioni torneranno ai valori predefiniti. Questa azione non può essere annullata.",
  "Reset settings": "Ripristina impostazioni",
  "History cleared": "Cronologia svuotata",
  "Could not clear history": "Impossibile svuotare la cronologia",
  "Settings reset": "Impostazioni ripristinate",
  "Could not reset settings": "Impossibile ripristinare le impostazioni",

  // History extra strings
  "1 entry": "1 voce",
  "{count} entries": "{count} voci",
  "{count} selected": "{count} selezionate",
  "File cleaned": "File rimosso",
  "Clear all history?": "Svuotare tutta la cronologia?",
  "Remove 1 entry?": "Rimuovere 1 voce?",
  "Remove {count} entries?": "Rimuovere {count} voci?",
  "This removes every history entry. Converted files on disk are kept. This cannot be undone.":
    "Rimuove tutte le voci dalla cronologia. I file convertiti su disco vengono mantenuti. Questa azione non può essere annullata.",
  "The selected entries are removed from history. Converted files stay on disk unless you choose to delete them below.":
    "Le voci selezionate vengono rimosse dalla cronologia. I file convertiti restano su disco a meno che tu non scelga di eliminarli qui sotto.",
  "Remove and delete files": "Rimuovi ed elimina file",
  "Also permanently delete the converted output files": "Elimina definitivamente anche i file convertiti dal disco",

  // About full text & licenses
  "DarkConverter is a free, open-source desktop file converter for images, video, audio, documents, structured data and archives. Every conversion runs directly on this device with local libraries and system tools, saving output straight to your chosen folder without cloud uploads or file-size limits.":
    "DarkConverter è un convertitore desktop gratuito e open-source per immagini, video, audio, documenti, dati strutturati e archivi. Ogni conversione gira direttamente su questo dispositivo con librerie locali e strumenti di sistema, salvando subito nella tua cartella senza upload sul cloud né limiti di dimensione.",
  "Your files never leave your computer. DarkConverter has no telemetry, analytics, tracking, advertisements, accounts or cloud storage. Temporary buffers are cleaned automatically after each conversion.":
    "I tuoi file non lasciano mai il tuo computer. DarkConverter non ha telemetria, analytics, tracciamento, pubblicità, account o archiviazione cloud. I buffer temporanei vengono puliti automaticamente dopo ogni conversione.",
  "DarkConverter is released under the MIT License. It builds on the following projects:":
    "DarkConverter è rilasciato sotto licenza MIT e si basa sui seguenti progetti:",
  "Desktop application framework": "Framework per applicazioni desktop",
  "User interface library": "Libreria per l'interfaccia utente",
  "Accessible interface primitives": "Componenti di interfaccia accessibili",
  "Icons": "Icone",
  "Typeface": "Carattere tipografico",
  "Local image processing": "Elaborazione immagini locale",
  "Local video and audio transcoding": "Transcodifica locale video e audio",
  "Local document and archive processing": "Elaborazione locale documenti e archivi",
  "Structured data parsing and serialization": "Parsing e serializzazione dati strutturati",

  // Updates & repository
  "Updates": "Aggiornamenti",
  "Current version": "Versione corrente",
  "Automatic updates": "Aggiornamenti automatici",
  "DarkConverter checks at startup and every 6 hours. Only version metadata is requested; every package is verified against the signing key before installing.":
    "DarkConverter controlla all'avvio e ogni 6 ore. Viene richiesta solo la versione disponibile; ogni pacchetto viene verificato tramite chiave di firma prima dell'installazione.",
  "Check now": "Controlla ora",
  "Install": "Installa",
  "Restart and install": "Riavvia e installa",
  "Restart now": "Riavvia ora",
  "Download": "Scarica",
  "View": "Visualizza",
  "Source code": "Codice sorgente",
  "Release changelog": "Cronologia delle release",
  "Update {version} available": "Aggiornamento {version} disponibile",
  "Version {version} is available": "La versione {version} è disponibile",
  "DarkConverter {version} is ready": "DarkConverter {version} è pronto",
  "DarkConverter {version} is available": "DarkConverter {version} è disponibile",
  "It installs when you close DarkConverter, or restart now.": "Si installa alla chiusura di DarkConverter, oppure riavvia ora.",
  "DarkConverter {version} is the latest version.": "DarkConverter {version} è già l'ultima versione.",
  "DarkConverter {version} is downloaded and verified. It installs when you close DarkConverter.":
    "DarkConverter {version} è scaricato e verificato. Verrà installato alla chiusura di DarkConverter.",
  "This portable or development copy cannot update itself. Download the new version from the releases page.":
    "Questa copia portatile o di sviluppo non può aggiornarsi da sola. Scarica la nuova versione dalla pagina delle release.",
  "This build was compiled without an update signing key. New versions are available from the GitHub releases page.":
    "Questa build è stata compilata senza chiave di firma per gli aggiornamenti. Le nuove versioni sono disponibili su GitHub Releases.",
  "Could not check for updates.": "Impossibile verificare la presenza di aggiornamenti.",
  "Update failed": "Aggiornamento non riuscito",
};
