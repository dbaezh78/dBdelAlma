(function () {
  'use strict';

  // =========================================================================
  // PALETAS DE COLORES DE ACENTO
  // =========================================================================
  const ACCENTS = {
    gold: {
      name: 'Dorado cálido',
      primary: '#f5b841',
      bright: '#fef08a',
      deep: '#b45309',
      glow: 'rgba(245, 184, 65, 0.85)',
      soft: 'rgba(245, 184, 65, 0.22)',
      border: 'rgba(245, 184, 65, 0.58)',
    },
    pearl: {
      name: 'Blanco perla',
      primary: '#f1f5f9',
      bright: '#ffffff',
      deep: '#94a3b8',
      glow: 'rgba(248, 250, 252, 0.85)',
      soft: 'rgba(241, 245, 249, 0.2)',
      border: 'rgba(248, 250, 252, 0.58)',
    },
    neonBlue: {
      name: 'Azul neón',
      primary: '#38bdf8',
      bright: '#e0f2fe',
      deep: '#0284c7',
      glow: 'rgba(56, 189, 248, 0.9)',
      soft: 'rgba(56, 189, 248, 0.22)',
      border: 'rgba(56, 189, 248, 0.62)',
    },
    emerald: {
      name: 'Verde esmeralda',
      primary: '#34d399',
      bright: '#d1fae5',
      deep: '#047857',
      glow: 'rgba(52, 211, 153, 0.88)',
      soft: 'rgba(52, 211, 153, 0.22)',
      border: 'rgba(52, 211, 153, 0.6)',
    },
  };

  function normalizeHexColor(hex, fallback = '#f43f5e') {
    if (typeof hex !== 'string') return fallback;
    const clean = hex.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean.toLowerCase();
    return fallback;
  }

  function mixHexColors(hexA, hexB, ratio) {
    const a = normalizeHexColor(hexA, '#000000');
    const b = normalizeHexColor(hexB, '#ffffff');
    const t = Math.max(0, Math.min(1, Number(ratio) || 0));
    const r = Math.round(parseInt(a.slice(1, 3), 16) * (1 - t) + parseInt(b.slice(1, 3), 16) * t);
    const g = Math.round(parseInt(a.slice(3, 5), 16) * (1 - t) + parseInt(b.slice(3, 5), 16) * t);
    const bl = Math.round(parseInt(a.slice(5, 7), 16) * (1 - t) + parseInt(b.slice(5, 7), 16) * t);
    const toH = (c) => Math.max(0, Math.min(255, c)).toString(16).padStart(2, '0');
    return `#${toH(r)}${toH(g)}${toH(bl)}`;
  }

  function hexToRgba(hex, alpha = 1) {
    const clean = normalizeHexColor(hex, '#0f172a');
    const r = parseInt(clean.slice(1, 3), 16);
    const g = parseInt(clean.slice(3, 5), 16);
    const b = parseInt(clean.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, Number(alpha) || 0))})`;
  }

  const VALID_TEXT_STYLES = ['classic', 'gold3d', 'silver3d', 'custom3d'];
  const VALID_TEXT_EFFECTS = ['none', 'fade', 'zoom', 'typewriter', 'magicStars'];

  function buildCustomAccent(hex) {
    const safeHex = normalizeHexColor(hex, '#f43f5e');
    const r = parseInt(safeHex.slice(1, 3), 16);
    const g = parseInt(safeHex.slice(3, 5), 16);
    const b = parseInt(safeHex.slice(5, 7), 16);

    const mixWhite = (c, amt) => Math.min(255, Math.round(c + (255 - c) * amt));
    const scaleDark = (c, amt) => Math.max(0, Math.round(c * amt));
    const toHex = (c) => c.toString(16).padStart(2, '0');

    const brightHex = `#${toHex(mixWhite(r, 0.58))}${toHex(mixWhite(g, 0.58))}${toHex(mixWhite(b, 0.58))}`;
    const deepHex = `#${toHex(scaleDark(r, 0.52))}${toHex(scaleDark(g, 0.52))}${toHex(scaleDark(b, 0.52))}`;

    return {
      name: `Personalizado (${safeHex.toUpperCase()})`,
      primary: safeHex,
      bright: brightHex,
      deep: deepHex,
      glow: `rgba(${r}, ${g}, ${b}, 0.88)`,
      soft: `rgba(${r}, ${g}, ${b}, 0.24)`,
      border: `rgba(${r}, ${g}, ${b}, 0.62)`,
    };
  }

  function parseDurationSec(val, fallback) {
    const n = parseFloat(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(0, Math.min(20, n));
  }

  const VISUALIZER_LABELS = window.DBVideoVisualizer.VISUALIZER_SHORT_MAP;
  const SCRIPT_FONTS = new Set(['Great Vibes', 'Dancing Script', 'Alex Brush', 'Pacifico']);
  const ATTR_STORAGE_KEY = 'dbdelalma_mp4_attributes_v1';
  const LOCAL_SAVE_THRESHOLD_BYTES = 30 * 1024 * 1024; // 30 MB
  const STREAM_TO_DISK_THRESHOLD_BYTES = 350 * 1024 * 1024; // 350 MB: búfer temporal en disco (OPFS) sin saturar RAM

  const DEFAULT_ATTRIBUTES = {
    artist: 'Carlos David Baez',
    writers: 'dB del Alma',
    album: '',
    comment: 'dbaezh78@gmail.com',
  };

  function loadStoredAttributes() {
    try {
      const raw = window.localStorage.getItem(ATTR_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_ATTRIBUTES };
      const parsed = JSON.parse(raw);
      return {
        artist:
          typeof parsed.artist === 'string' ? parsed.artist : DEFAULT_ATTRIBUTES.artist,
        writers:
          typeof parsed.writers === 'string' ? parsed.writers : DEFAULT_ATTRIBUTES.writers,
        album: typeof parsed.album === 'string' ? parsed.album : DEFAULT_ATTRIBUTES.album,
        comment:
          typeof parsed.comment === 'string' ? parsed.comment : DEFAULT_ATTRIBUTES.comment,
      };
    } catch {
      return { ...DEFAULT_ATTRIBUTES };
    }
  }

  function saveStoredAttributes(attrs) {
    try {
      window.localStorage.setItem(
        ATTR_STORAGE_KEY,
        JSON.stringify({
          artist: attrs.artist,
          writers: attrs.writers,
          album: attrs.album,
          comment: attrs.comment,
        })
      );
    } catch {
      // Ignorar si localStorage no está disponible
    }
  }

  const initialAttrs = loadStoredAttributes();

  // =========================================================================
  // ESTADO GLOBAL DEL MÓDULO
  // =========================================================================
  const state = {
    currentProjectId: null,

    format: '16:9', // '16:9' | '9:16'
    quality: '1080', // '1080' | '720'
    showSafeZoneGuide: true,

    audioBuffer: null,
    audioBlob: null,
    audioFileName: '',
    trimStart: 0,
    trimEnd: 0,

    bgImage: null,
    bgImageBlob: null,
    bgImageName: '',
    bgPosX: 0, // -100..100
    bgPosY: 0, // -100..100
    bgZoom: 100, // 100..250
    kenBurns: true,

    logoImage: null,
    logoImageBlob: null,
    logoImageName: '',

    visualizerStyle: 'classic',
    waveScale: 100, // 50..200 (%)
    wavePosY16x9: 10, // 0% (fondo) .. 100% (arriba) en 16:9
    wavePosY9x16: 30, // 0% (fondo) .. 100% (arriba) en 9:16 (por defecto sobre zona segura Shorts)
    accentKey: 'gold',
    customAccentHex: '#f43f5e',
    dualColorTop: '#ff0000',
    dualColorBottom: '#0066ff',

    songTitle: 'Mi Canción del Alma',
    titleEyebrow: 'Audio Oficial',
    titleFont: 'Montserrat',
    titleSize: 100, // 40..400 (%)
    titlePosX: 0, // -100..100 (%)
    titlePosY: 0, // -100..100 (%)
    titleVisualStyle: 'classic', // 'classic' | 'gold3d' | 'silver3d' | 'custom3d'
    titleFillColor: '#ffffff',
    titleStrokeColor: '#000000',
    titleStrokeWidth: 4, // 0..24 px
    titleDelaySec: 0, // 0..30 seg
    titleExitSec: 0, // 0 = nunca ocultar; >0 = segundo exacto de desaparición
    titleIntroEffect: 'none', // 'none' | 'fade' | 'zoom' | 'typewriter' | 'magicStars'
    titleExitEffect: 'fade', // 'none' | 'fade' | 'zoom' | 'typewriter' | 'magicStars'
    titleCometEnabled: false,
    titleGlowEnabled: false,
    titleGlowIntervalSec: 6, // 2..30 seg
    manualTitleTestStartSec: null,

    // Notas / Texto Flotante libre (URLs, créditos, mensajes)
    noteText: '',
    noteFont: 'Montserrat',
    noteSize: 100, // 30..400 (%)
    notePosX: 0, // -100..100 (%)
    notePosY: 0, // -100..100 (%)
    noteVisualStyle: 'classic', // 'classic' | 'gold3d' | 'silver3d' | 'custom3d'
    noteFillColor: '#ffffff',
    noteStrokeColor: '#000000',
    noteStrokeWidth: 2, // 0..12 px
    noteBgEnabled: false,
    noteBgColor: '#0f172a',
    noteDelaySec: 0, // 0..60+ seg
    noteExitSec: 0, // 0 = nunca ocultar
    noteIntroEffect: 'none',
    noteExitEffect: 'fade',
    noteCometEnabled: false,
    noteGlowEnabled: false,
    noteGlowIntervalSec: 6,
    manualNoteTestStartSec: null,

    channelName: 'dB del Alma',
    channelSubtitle: 'Canal Oficial',
    channelFont: 'Montserrat',
    channelSize: 100, // 40..400 (%)
    badgePosX: 0, // -100..100 (%)
    badgePosY: 0, // -100..100 (%)

    introEffect: 'fade', // 'fade' | 'zoom' | 'slide'
    introDuration: 2,
    outroEffect: 'fade', // 'fade' | 'dissolve' | 'zoomOut'
    outroDuration: 3,

    // Call-to-Action animado (Like y Suscribirse)
    ctaEnabled: true,
    likeSubAboveBadge: false,
    likeSubEvery5Min: true,
    ctaStyle: 'classicCard',
    ctaLang: 'es',
    manualCtaTestStartSec: null,

    // Atributos / Metadatos MP4 para Windows Explorer
    attrTitle: 'Mi Canción del Alma',
    attrTitleCustom: false,
    attrArtist: initialAttrs.artist,
    attrWriters: initialAttrs.writers,
    attrAlbum: initialAttrs.album,
    attrComment: initialAttrs.comment,

    // Metadatos opcionales de letra sincronizada recibidos desde Modo Karaoke
    syncedLyricsLrc: '',
    lyricsTimestamps: [],

    // Reproducción y scrubber
    isPreviewing: false,
    loopPreview: false,
    previewOffsetSec: 0, // Posición dentro del fragmento [0, trimEnd - trimStart]
    isScrubbing: false,

    isExporting: false,
    exportCancelled: false,

    // Estado de sincronización en la nube (Firebase Auth + Firestore + Storage)
    cloudUser: null,
    cloudAudioUrl: '',
    cloudBackgroundUrl: '',
    cloudLogoUrl: '',
    dirtyAudio: false,
    dirtyBgImage: false,
    dirtyLogoImage: false,
    isCloudSyncing: false,
  };

  // Motor del visualizador de 7 estilos
  const visualizerEngine = new window.DBVideoVisualizer.ReactiveVisualizerEngine();

  // Audio y animación
  let audioCtx = null;
  let activeSource = null;
  let activeAnalyser = null;
  let activeFreqData = null;
  let activeTimeData = null;
  let activeRecorder = null;
  let playbackStartedAt = 0; // audioCtx.currentTime cuando inició el tramo actual
  let playbackStartOffset = 0; // offset inicial dentro del fragmento al pulsar Play o seek
  let activeTrimDuration = 0;
  let rafId = null;
  let exportSafetyTimer = null;
  let idleTime = 0;

  // Referencias al DOM
  const els = {
    formatBadge: document.getElementById('formatBadge'),
    encoderBadge: document.getElementById('encoderBadge'),
    btnCloudSignIn: document.getElementById('btnCloudSignIn'),
    cloudUserChip: document.getElementById('cloudUserChip'),
    cloudUserAvatar: document.getElementById('cloudUserAvatar'),
    cloudUserLabel: document.getElementById('cloudUserLabel'),
    btnCloudSignOut: document.getElementById('btnCloudSignOut'),
    projectsModalSub: document.getElementById('projectsModalSub'),
    cloudSyncPanel: document.getElementById('cloudSyncPanel'),
    cloudSyncStatus: document.getElementById('cloudSyncStatus'),
    cloudSyncPercent: document.getElementById('cloudSyncPercent'),
    cloudSyncFill: document.getElementById('cloudSyncFill'),

    btnSaveProject: document.getElementById('btnSaveProject'),
    btnSaveAsNewProject: document.getElementById('btnSaveAsNewProject'),
    btnOpenProjects: document.getElementById('btnOpenProjects'),
    projectsCountBadge: document.getElementById('projectsCountBadge'),
    btnOpenSongList: document.getElementById('btnOpenSongList'),
    songListPendingBadge: document.getElementById('songListPendingBadge'),
    btnExportProject: document.getElementById('btnExportProject'),
    importProjectInput: document.getElementById('importProjectInput'),
    projectsModal: document.getElementById('projectsModal'),
    btnCloseProjectsModal: document.getElementById('btnCloseProjectsModal'),
    projectsSearchInput: document.getElementById('projectsSearchInput'),
    projectsCategoryTabs: document.getElementById('projectsCategoryTabs'),
    projectsList: document.getElementById('projectsList'),

    songListModal: document.getElementById('songListModal'),
    songListModalSub: document.getElementById('songListModalSub'),
    btnCloseSongListModal: document.getElementById('btnCloseSongListModal'),
    importSongListTxtInput: document.getElementById('importSongListTxtInput'),
    btnTogglePasteSongs: document.getElementById('btnTogglePasteSongs'),
    btnExportSongListTxt: document.getElementById('btnExportSongListTxt'),
    songListPastePanel: document.getElementById('songListPastePanel'),
    songListPasteTextarea: document.getElementById('songListPasteTextarea'),
    btnConfirmPasteSongs: document.getElementById('btnConfirmPasteSongs'),
    btnCancelPasteSongs: document.getElementById('btnCancelPasteSongs'),
    songListAddForm: document.getElementById('songListAddForm'),
    newSongTitleInput: document.getElementById('newSongTitleInput'),
    newSongNoteInput: document.getElementById('newSongNoteInput'),
    songListSearchInput: document.getElementById('songListSearchInput'),
    songListFilterTabs: document.getElementById('songListFilterTabs'),
    songFilterCountAll: document.getElementById('songFilterCountAll'),
    songFilterCountPending: document.getElementById('songFilterCountPending'),
    songFilterCountDone: document.getElementById('songFilterCountDone'),
    songListFeedback: document.getElementById('songListFeedback'),
    songListContainer: document.getElementById('songListContainer'),

    btnFormat16x9: document.getElementById('btnFormat16x9'),
    btnFormat9x16: document.getElementById('btnFormat9x16'),
    qualitySelect: document.getElementById('qualitySelect'),
    safeZoneRow: document.getElementById('safeZoneRow'),
    showSafeZoneGuide: document.getElementById('showSafeZoneGuide'),
    btnResetFormat: document.getElementById('btnResetFormat'),
    btnResetAudioTrim: document.getElementById('btnResetAudioTrim'),
    btnResetVisualizer: document.getElementById('btnResetVisualizer'),
    btnResetBranding: document.getElementById('btnResetBranding'),
    btnResetEffects: document.getElementById('btnResetEffects'),
    btnResetCta: document.getElementById('btnResetCta'),
    btnResetAttributes: document.getElementById('btnResetAttributes'),

    audioInput: document.getElementById('audioInput'),
    audioFileLabel: document.getElementById('audioFileLabel'),
    audioMetaLabel: document.getElementById('audioMetaLabel'),
    waveformBox: document.getElementById('waveformBox'),
    waveformCanvas: document.getElementById('waveformCanvas'),
    trimDurationBadge: document.getElementById('trimDurationBadge'),
    totalDurationLabel: document.getElementById('totalDurationLabel'),
    btnTrim45: document.getElementById('btnTrim45'),
    btnTrim60: document.getElementById('btnTrim60'),
    btnTrimFull: document.getElementById('btnTrimFull'),
    trimStart: document.getElementById('trimStart'),
    trimEnd: document.getElementById('trimEnd'),
    trimStartFmt: document.getElementById('trimStartFmt'),
    trimEndFmt: document.getElementById('trimEndFmt'),

    bgImageInput: document.getElementById('bgImageInput'),
    bgImageLabel: document.getElementById('bgImageLabel'),
    bgPosX: document.getElementById('bgPosX'),
    bgPosY: document.getElementById('bgPosY'),
    bgZoom: document.getElementById('bgZoom'),
    bgPosXVal: document.getElementById('bgPosXVal'),
    bgPosYVal: document.getElementById('bgPosYVal'),
    bgZoomVal: document.getElementById('bgZoomVal'),
    kenBurnsToggle: document.getElementById('kenBurnsToggle'),
    btnResetBg: document.getElementById('btnResetBg'),

    visualizerStylePicker: document.getElementById('visualizerStylePicker'),
    waveScaleSlider: document.getElementById('waveScaleSlider'),
    waveScaleVal: document.getElementById('waveScaleVal'),
    wavePosYSlider: document.getElementById('wavePosYSlider'),
    wavePosYVal: document.getElementById('wavePosYVal'),
    wavePosYFormatTag: document.getElementById('wavePosYFormatTag'),
    btnResetWavePosY: document.getElementById('btnResetWavePosY'),
    accentPicker: document.getElementById('accentPicker'),
    customAccentSwatch: document.getElementById('customAccentSwatch'),
    customAccentInput: document.getElementById('customAccentInput'),
    customAccentHexLabel: document.getElementById('customAccentHexLabel'),
    dualColorControls: document.getElementById('dualColorControls'),
    dualColorTopInput: document.getElementById('dualColorTopInput'),
    dualColorTopHex: document.getElementById('dualColorTopHex'),
    dualColorBottomInput: document.getElementById('dualColorBottomInput'),
    dualColorBottomHex: document.getElementById('dualColorBottomHex'),

    songTitleInput: document.getElementById('songTitleInput'),
    titleEyebrowInput: document.getElementById('titleEyebrowInput'),
    btnClearTitleEyebrow: document.getElementById('btnClearTitleEyebrow'),
    titleFontPicker: document.getElementById('titleFontPicker'),
    titleSizeSlider: document.getElementById('titleSizeSlider'),
    titleSizeVal: document.getElementById('titleSizeVal'),
    titlePosXSlider: document.getElementById('titlePosXSlider'),
    titlePosXVal: document.getElementById('titlePosXVal'),
    titlePosYSlider: document.getElementById('titlePosYSlider'),
    titlePosYVal: document.getElementById('titlePosYVal'),
    titleVisualStyleSelect: document.getElementById('titleVisualStyleSelect'),
    titleFillColorInput: document.getElementById('titleFillColorInput'),
    titleFillColorHex: document.getElementById('titleFillColorHex'),
    titleStrokeColorInput: document.getElementById('titleStrokeColorInput'),
    titleStrokeColorHex: document.getElementById('titleStrokeColorHex'),
    titleStrokeWidthSlider: document.getElementById('titleStrokeWidthSlider'),
    titleStrokeWidthVal: document.getElementById('titleStrokeWidthVal'),
    titleDelaySlider: document.getElementById('titleDelaySlider'),
    titleDelayVal: document.getElementById('titleDelayVal'),
    titleExitSlider: document.getElementById('titleExitSlider'),
    titleExitVal: document.getElementById('titleExitVal'),
    titleIntroEffectSelect: document.getElementById('titleIntroEffectSelect'),
    titleExitEffectSelect: document.getElementById('titleExitEffectSelect'),
    btnTestTitleIntro: document.getElementById('btnTestTitleIntro'),
    titleCometToggle: document.getElementById('titleCometToggle'),
    titleGlowToggle: document.getElementById('titleGlowToggle'),
    titleGlowIntervalRow: document.getElementById('titleGlowIntervalRow'),
    titleGlowIntervalInput: document.getElementById('titleGlowIntervalInput'),

    btnResetNote: document.getElementById('btnResetNote'),
    noteTextInput: document.getElementById('noteTextInput'),
    noteFontPicker: document.getElementById('noteFontPicker'),
    noteSizeSlider: document.getElementById('noteSizeSlider'),
    noteSizeVal: document.getElementById('noteSizeVal'),
    notePosXSlider: document.getElementById('notePosXSlider'),
    notePosXVal: document.getElementById('notePosXVal'),
    notePosYSlider: document.getElementById('notePosYSlider'),
    notePosYVal: document.getElementById('notePosYVal'),
    noteVisualStyleSelect: document.getElementById('noteVisualStyleSelect'),
    noteFillColorInput: document.getElementById('noteFillColorInput'),
    noteFillColorHex: document.getElementById('noteFillColorHex'),
    noteStrokeColorInput: document.getElementById('noteStrokeColorInput'),
    noteStrokeColorHex: document.getElementById('noteStrokeColorHex'),
    noteStrokeWidthSlider: document.getElementById('noteStrokeWidthSlider'),
    noteStrokeWidthVal: document.getElementById('noteStrokeWidthVal'),
    noteBgEnabledToggle: document.getElementById('noteBgEnabledToggle'),
    noteBgColorRow: document.getElementById('noteBgColorRow'),
    noteBgColorInput: document.getElementById('noteBgColorInput'),
    noteBgColorHex: document.getElementById('noteBgColorHex'),
    noteDelaySlider: document.getElementById('noteDelaySlider'),
    noteDelayVal: document.getElementById('noteDelayVal'),
    noteExitSlider: document.getElementById('noteExitSlider'),
    noteExitVal: document.getElementById('noteExitVal'),
    noteIntroEffectSelect: document.getElementById('noteIntroEffectSelect'),
    noteExitEffectSelect: document.getElementById('noteExitEffectSelect'),
    btnTestNoteIntro: document.getElementById('btnTestNoteIntro'),
    noteCometToggle: document.getElementById('noteCometToggle'),
    noteGlowToggle: document.getElementById('noteGlowToggle'),
    noteGlowIntervalRow: document.getElementById('noteGlowIntervalRow'),
    noteGlowIntervalInput: document.getElementById('noteGlowIntervalInput'),

    channelNameInput: document.getElementById('channelNameInput'),
    channelSubtitleInput: document.getElementById('channelSubtitleInput'),
    channelFontPicker: document.getElementById('channelFontPicker'),
    channelSizeSlider: document.getElementById('channelSizeSlider'),
    channelSizeVal: document.getElementById('channelSizeVal'),
    badgePosXSlider: document.getElementById('badgePosXSlider'),
    badgePosXVal: document.getElementById('badgePosXVal'),
    badgePosYSlider: document.getElementById('badgePosYSlider'),
    badgePosYVal: document.getElementById('badgePosYVal'),
    logoInput: document.getElementById('logoInput'),
    logoFileLabel: document.getElementById('logoFileLabel'),
    btnClearLogo: document.getElementById('btnClearLogo'),

    introEffect: document.getElementById('introEffect'),
    introDuration: document.getElementById('introDuration'),
    outroEffect: document.getElementById('outroEffect'),
    outroDuration: document.getElementById('outroDuration'),

    ctaEnabledToggle: document.getElementById('ctaEnabledToggle'),
    ctaAboveBadgeRow: document.getElementById('ctaAboveBadgeRow'),
    ctaAboveBadgeToggle: document.getElementById('ctaAboveBadgeToggle'),
    ctaRepeat5MinRow: document.getElementById('ctaRepeat5MinRow'),
    ctaRepeat5MinToggle: document.getElementById('ctaRepeat5MinToggle'),
    ctaStyleSelect: document.getElementById('ctaStyleSelect'),
    ctaLangSelect: document.getElementById('ctaLangSelect'),
    btnTestCta: document.getElementById('btnTestCta'),

    attrTitleInput: document.getElementById('attrTitleInput'),
    attrArtistInput: document.getElementById('attrArtistInput'),
    attrWritersInput: document.getElementById('attrWritersInput'),
    attrAlbumInput: document.getElementById('attrAlbumInput'),
    attrYearInput: document.getElementById('attrYearInput'),
    attrCommentInput: document.getElementById('attrCommentInput'),

    liveDot: document.getElementById('liveDot'),
    playbackStatusText: document.getElementById('playbackStatusText'),
    currentTimecode: document.getElementById('currentTimecode'),
    totalTimecode: document.getElementById('totalTimecode'),
    canvasFrame: document.getElementById('canvasFrame'),
    canvas: document.getElementById('previewCanvas'),

    btnSkipBack: document.getElementById('btnSkipBack'),
    btnSkipForward: document.getElementById('btnSkipForward'),
    previewScrubber: document.getElementById('previewScrubber'),
    scrubberCurrent: document.getElementById('scrubberCurrent'),
    scrubberTotal: document.getElementById('scrubberTotal'),

    btnPreview: document.getElementById('btnPreview'),
    previewBtnIcon: document.getElementById('previewBtnIcon'),
    previewBtnText: document.getElementById('previewBtnText'),
    btnExport: document.getElementById('btnExport'),
    btnCancelExport: document.getElementById('btnCancelExport'),
    monitorAudioExport: document.getElementById('monitorAudioExport'),
    previewLoopToggle: document.getElementById('previewLoopToggle'),
    outputFilenameLabel: document.getElementById('outputFilenameLabel'),

    progressPanel: document.getElementById('progressPanel'),
    progressStatus: document.getElementById('progressStatus'),
    progressPercent: document.getElementById('progressPercent'),
    progressFill: document.getElementById('progressFill'),
    alertBox: document.getElementById('alertBox'),
  };

  const ctx = els.canvas.getContext('2d', { alpha: false });
  let titleFontPickerApi = null;
  let noteFontPickerApi = null;
  let channelFontPickerApi = null;
  let visualizerPickerApi = null;
  let cachedProjectsForModal = [];
  let activeProjectsCategoryKey = '__all__';
  let cachedCloudProjectsLive = [];
  let unsubscribeCloudProjects = null;

  let songListItems = [];
  let activeSongListFilter = 'all'; // 'all' | 'pending' | 'done'
  let editingSongItemId = null;
  let unsubscribeCloudSongList = null;
  let songListFeedbackTimer = null;

  // =========================================================================
  // UTILIDADES
  // =========================================================================
  function getActiveAccent() {
    if (state.accentKey === 'custom') {
      return buildCustomAccent(state.customAccentHex);
    }
    return ACCENTS[state.accentKey] || ACCENTS.gold;
  }

  function syncAccentPickerUI() {
    const hexUpper = normalizeHexColor(state.customAccentHex, '#f43f5e').toUpperCase();
    if (els.customAccentInput) els.customAccentInput.value = hexUpper.toLowerCase();
    if (els.customAccentHexLabel) els.customAccentHexLabel.textContent = hexUpper;
    if (els.accentPicker) {
      els.accentPicker.querySelectorAll('.accent-swatch').forEach((el) => {
        el.classList.toggle('active', el.dataset.accent === state.accentKey);
      });
    }
  }

  const DUAL_COLOR_STYLES = new Set(['perspectiveBicolorMirror', 'hollowBicolorPills']);

  function syncDualColorControlsUI() {
    const topHex = normalizeHexColor(state.dualColorTop, '#ff0000');
    const botHex = normalizeHexColor(state.dualColorBottom, '#0066ff');
    state.dualColorTop = topHex;
    state.dualColorBottom = botHex;
    if (els.dualColorTopInput) els.dualColorTopInput.value = topHex;
    if (els.dualColorTopHex) els.dualColorTopHex.textContent = topHex.toUpperCase();
    if (els.dualColorBottomInput) els.dualColorBottomInput.value = botHex;
    if (els.dualColorBottomHex) els.dualColorBottomHex.textContent = botHex.toUpperCase();
    if (els.dualColorControls) {
      els.dualColorControls.classList.toggle('hidden', !DUAL_COLOR_STYLES.has(state.visualizerStyle));
    }
  }

  function syncTitleExitSliderBounds() {
    const clipDur = getSelectedDuration();
    if (els.titleExitSlider) {
      const curVal = Math.max(0, Number(state.titleExitSec) || 0);
      const dynamicMax = Math.max(60, Math.ceil(clipDur || 0), Math.ceil(curVal));
      els.titleExitSlider.max = String(dynamicMax);
      els.titleExitSlider.value = String(curVal);
      if (els.titleExitVal) {
        els.titleExitVal.textContent = curVal <= 0 ? 'Nunca ocultar' : `${curVal.toFixed(1)}s`;
      }
    }
    if (els.noteDelaySlider) {
      const curNoteDelay = Math.max(0, Number(state.noteDelaySec) || 0);
      const maxDelay = Math.max(60, Math.ceil(clipDur || 0), Math.ceil(curNoteDelay));
      els.noteDelaySlider.max = String(maxDelay);
      els.noteDelaySlider.value = String(curNoteDelay);
      if (els.noteDelayVal) {
        els.noteDelayVal.textContent = `${curNoteDelay.toFixed(1)}s`;
      }
    }
    if (els.noteExitSlider) {
      const curNoteExit = Math.max(0, Number(state.noteExitSec) || 0);
      const maxExit = Math.max(60, Math.ceil(clipDur || 0), Math.ceil(curNoteExit));
      els.noteExitSlider.max = String(maxExit);
      els.noteExitSlider.value = String(curNoteExit);
      if (els.noteExitVal) {
        els.noteExitVal.textContent = curNoteExit <= 0 ? 'Nunca ocultar' : `${curNoteExit.toFixed(1)}s`;
      }
    }
  }

  function syncTitleStyleControlsUI() {
    const fillHex = normalizeHexColor(state.titleFillColor, '#ffffff');
    const strokeHex = normalizeHexColor(state.titleStrokeColor, '#000000');
    state.titleFillColor = fillHex;
    state.titleStrokeColor = strokeHex;
    state.titleVisualStyle = VALID_TEXT_STYLES.includes(state.titleVisualStyle)
      ? state.titleVisualStyle
      : 'classic';
    state.titleIntroEffect = VALID_TEXT_EFFECTS.includes(state.titleIntroEffect)
      ? state.titleIntroEffect
      : 'none';
    state.titleExitEffect = VALID_TEXT_EFFECTS.includes(state.titleExitEffect)
      ? state.titleExitEffect
      : 'fade';
    if (els.titleVisualStyleSelect) els.titleVisualStyleSelect.value = state.titleVisualStyle;
    if (els.titlePosXSlider) els.titlePosXSlider.value = String(state.titlePosX);
    if (els.titlePosXVal) els.titlePosXVal.textContent = `${state.titlePosX}%`;
    if (els.titlePosYSlider) els.titlePosYSlider.value = String(state.titlePosY);
    if (els.titlePosYVal) els.titlePosYVal.textContent = `${state.titlePosY}%`;
    if (els.titleFillColorInput) els.titleFillColorInput.value = fillHex;
    if (els.titleFillColorHex) els.titleFillColorHex.textContent = fillHex.toUpperCase();
    if (els.titleStrokeColorInput) els.titleStrokeColorInput.value = strokeHex;
    if (els.titleStrokeColorHex) els.titleStrokeColorHex.textContent = strokeHex.toUpperCase();
    if (els.titleStrokeWidthSlider) els.titleStrokeWidthSlider.value = String(state.titleStrokeWidth);
    if (els.titleStrokeWidthVal) els.titleStrokeWidthVal.textContent = `${state.titleStrokeWidth} px`;
    if (els.titleDelaySlider) els.titleDelaySlider.value = String(state.titleDelaySec);
    if (els.titleDelayVal) els.titleDelayVal.textContent = `${Number(state.titleDelaySec).toFixed(1)}s`;
    syncTitleExitSliderBounds();
    if (els.titleIntroEffectSelect) els.titleIntroEffectSelect.value = state.titleIntroEffect;
    if (els.titleExitEffectSelect) els.titleExitEffectSelect.value = state.titleExitEffect;
    if (els.titleCometToggle) els.titleCometToggle.checked = Boolean(state.titleCometEnabled);
    if (els.titleGlowToggle) els.titleGlowToggle.checked = Boolean(state.titleGlowEnabled);
    if (els.titleGlowIntervalInput) {
      els.titleGlowIntervalInput.value = String(state.titleGlowIntervalSec);
      els.titleGlowIntervalInput.disabled = !state.titleGlowEnabled;
    }
    if (els.titleGlowIntervalRow) {
      els.titleGlowIntervalRow.style.opacity = state.titleGlowEnabled ? '1' : '0.45';
    }
    if (els.previewLoopToggle) {
      els.previewLoopToggle.checked = Boolean(state.loopPreview);
    }
  }

  function syncNoteControlsUI() {
    const fillHex = normalizeHexColor(state.noteFillColor, '#ffffff');
    const strokeHex = normalizeHexColor(state.noteStrokeColor, '#000000');
    const bgHex = normalizeHexColor(state.noteBgColor, '#0f172a');
    state.noteFillColor = fillHex;
    state.noteStrokeColor = strokeHex;
    state.noteBgColor = bgHex;
    state.noteVisualStyle = VALID_TEXT_STYLES.includes(state.noteVisualStyle)
      ? state.noteVisualStyle
      : 'classic';
    state.noteIntroEffect = VALID_TEXT_EFFECTS.includes(state.noteIntroEffect)
      ? state.noteIntroEffect
      : 'none';
    state.noteExitEffect = VALID_TEXT_EFFECTS.includes(state.noteExitEffect)
      ? state.noteExitEffect
      : 'fade';

    if (els.noteTextInput) els.noteTextInput.value = state.noteText || '';
    if (els.noteSizeSlider) els.noteSizeSlider.value = String(state.noteSize);
    if (els.noteSizeVal) els.noteSizeVal.textContent = `${state.noteSize}%`;
    if (els.notePosXSlider) els.notePosXSlider.value = String(state.notePosX);
    if (els.notePosXVal) els.notePosXVal.textContent = `${state.notePosX}%`;
    if (els.notePosYSlider) els.notePosYSlider.value = String(state.notePosY);
    if (els.notePosYVal) els.notePosYVal.textContent = `${state.notePosY}%`;
    if (els.noteVisualStyleSelect) els.noteVisualStyleSelect.value = state.noteVisualStyle;
    if (els.noteFillColorInput) els.noteFillColorInput.value = fillHex;
    if (els.noteFillColorHex) els.noteFillColorHex.textContent = fillHex.toUpperCase();
    if (els.noteStrokeColorInput) els.noteStrokeColorInput.value = strokeHex;
    if (els.noteStrokeColorHex) els.noteStrokeColorHex.textContent = strokeHex.toUpperCase();
    if (els.noteStrokeWidthSlider) els.noteStrokeWidthSlider.value = String(state.noteStrokeWidth);
    if (els.noteStrokeWidthVal) els.noteStrokeWidthVal.textContent = `${state.noteStrokeWidth} px`;
    if (els.noteBgEnabledToggle) els.noteBgEnabledToggle.checked = Boolean(state.noteBgEnabled);
    if (els.noteBgColorInput) {
      els.noteBgColorInput.value = bgHex;
      els.noteBgColorInput.disabled = !state.noteBgEnabled;
    }
    if (els.noteBgColorHex) els.noteBgColorHex.textContent = bgHex.toUpperCase();
    if (els.noteBgColorRow) els.noteBgColorRow.style.opacity = state.noteBgEnabled ? '1' : '0.45';
    syncTitleExitSliderBounds();
    if (els.noteIntroEffectSelect) els.noteIntroEffectSelect.value = state.noteIntroEffect;
    if (els.noteExitEffectSelect) els.noteExitEffectSelect.value = state.noteExitEffect;
    if (els.noteCometToggle) els.noteCometToggle.checked = Boolean(state.noteCometEnabled);
    if (els.noteGlowToggle) els.noteGlowToggle.checked = Boolean(state.noteGlowEnabled);
    if (els.noteGlowIntervalInput) {
      els.noteGlowIntervalInput.value = String(state.noteGlowIntervalSec);
      els.noteGlowIntervalInput.disabled = !state.noteGlowEnabled;
    }
    if (els.noteGlowIntervalRow) {
      els.noteGlowIntervalRow.style.opacity = state.noteGlowEnabled ? '1' : '0.45';
    }
  }

  function formatTime(seconds) {
    const safe = Math.max(0, Number(seconds) || 0);
    const mins = Math.floor(safe / 60);
    const secs = Math.floor(safe % 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function sanitizeBaseName(title) {
    return (
      (title || 'Canción dB del Alma')
        .replace(/_/g, ' ')
        .replace(/[\/\\:*?"<>|\x00-\x1F]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/\.+$/g, '')
        .slice(0, 80) || 'Canción dB del Alma'
    );
  }

  function sanitizeFilename(title) {
    return `${sanitizeBaseName(title)}.mp4`;
  }

  function getSelectedDuration() {
    if (!state.audioBuffer) return 0;
    return Math.max(0.5, state.trimEnd - state.trimStart);
  }

  function getTargetDimensions() {
    const is1080 = state.quality === '1080';
    if (state.format === '9:16') {
      return is1080 ? { width: 1080, height: 1920 } : { width: 720, height: 1280 };
    }
    return is1080 ? { width: 1920, height: 1080 } : { width: 1280, height: 720 };
  }

  function showAlert(message, type = 'info') {
    if (!message) {
      els.alertBox.className = 'alert-box hidden';
      els.alertBox.textContent = '';
      return;
    }
    els.alertBox.className = `alert-box ${type}`;
    els.alertBox.textContent = message;
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
  }

  function easeInOutQuad(t) {
    const x = Math.max(0, Math.min(1, t));
    return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  }

  function easeOutBack(t) {
    const x = Math.max(0, Math.min(1, t));
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }

  function drawFourPointStar(context, cx, cy, outerR, innerR, rotRad, color, alpha) {
    context.save();
    context.translate(cx, cy);
    context.rotate(rotRad || 0);
    context.globalAlpha *= Math.max(0, Math.min(1, alpha));
    context.fillStyle = color;
    context.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / 4;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
    context.restore();
  }

  function preloadFont(fontKey) {
    window.DBFontPicker.preloadFont(fontKey);
  }

  const NATIVE_MP4_CANDIDATES = [
    // Priorizar MP4 auto-negociado y perfiles H.264 Level 4.2/4.0 Full HD (1920x1080 y 1080x1920)
    'video/mp4;codecs=h264,aac',
    'video/mp4',
    'video/mp4;codecs=avc1.4d002a,mp4a.40.2',
    'video/mp4;codecs=avc1.64002a,mp4a.40.2',
    'video/mp4;codecs=avc1,mp4a.40.2',
  ];

  const FALLBACK_WEBM_CANDIDATES = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];

  function detectNativeMp4Mime() {
    if (typeof MediaRecorder === 'undefined') return null;
    for (const mime of NATIVE_MP4_CANDIDATES) {
      try {
        if (MediaRecorder.isTypeSupported(mime)) return mime;
      } catch {
        // Ignorar
      }
    }
    return null;
  }

  function detectFallbackWebmMime() {
    if (typeof MediaRecorder === 'undefined') return null;
    for (const mime of FALLBACK_WEBM_CANDIDATES) {
      try {
        if (MediaRecorder.isTypeSupported(mime)) return mime;
      } catch {
        // Ignorar
      }
    }
    return null;
  }

  async function buildSupportedExportProfiles(width, height, videoBitrate, audioBitrate) {
    if (typeof MediaRecorder === 'undefined') return [];
    const profiles = [];
    const seenKeys = new Set();

    const pushProfile = (mimeType, isNativeMp4, vBps, aBps, label) => {
      const key = `${mimeType}|${vBps || 'auto'}|${aBps || 'auto'}`;
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      profiles.push({
        mimeType,
        isNativeMp4,
        videoBitsPerSecond: vBps,
        audioBitsPerSecond: aBps,
        label,
      });
    };

    // 1) Probar candidatos MP4 nativos verificando compatibilidad real con la resolución del canvas
    for (const mime of NATIVE_MP4_CANDIDATES) {
      let supported = false;
      try {
        supported = MediaRecorder.isTypeSupported(mime);
      } catch {
        supported = false;
      }
      if (!supported) continue;

      // Si el navegador expone WebCodecs VideoEncoder, filtrar perfiles avc1.xxxxxx que rechacen esta resolución
      const avcMatch = mime.match(/avc1\.[0-9a-fA-F]{6}/);
      if (
        avcMatch &&
        typeof window.VideoEncoder !== 'undefined' &&
        typeof window.VideoEncoder.isConfigSupported === 'function'
      ) {
        try {
          const check = await window.VideoEncoder.isConfigSupported({
            codec: avcMatch[0],
            width,
            height,
            bitrate: videoBitrate,
            framerate: 30,
          });
          if (!check || !check.supported) {
            continue;
          }
        } catch {
          // Si falla el sondeo, mantener como candidato de respaldo
        }
      }

      pushProfile(mime, true, videoBitrate, audioBitrate, mime);
    }

    // Respaldo MP4 genérico dejando que el navegador elija bitrate/perfil automáticamente
    const genericMp4 = detectNativeMp4Mime();
    if (genericMp4) {
      pushProfile(genericMp4, true, undefined, undefined, `${genericMp4} (auto bitrate)`);
    }
    try {
      if (MediaRecorder.isTypeSupported('video/mp4')) {
        pushProfile('video/mp4', true, undefined, undefined, 'video/mp4 (auto)');
      }
    } catch {
      // Ignorar
    }

    // 2) Respaldo WebM (VP9/VP8 + Opus) que luego FFmpeg.wasm convierte automáticamente a MP4
    for (const mime of FALLBACK_WEBM_CANDIDATES) {
      try {
        if (MediaRecorder.isTypeSupported(mime)) {
          pushProfile(mime, false, videoBitrate, audioBitrate, mime);
          pushProfile(mime, false, undefined, undefined, `${mime} (auto bitrate)`);
        }
      } catch {
        // Ignorar
      }
    }

    return profiles;
  }

  function updateEncoderBadge() {
    const mp4Mime = detectNativeMp4Mime();
    if (mp4Mime) {
      els.encoderBadge.textContent = 'MP4 Nativo (H.264 / AAC)';
      els.encoderBadge.title = `Codec detectado: ${mp4Mime}`;
    } else if (detectFallbackWebmMime()) {
      els.encoderBadge.textContent = 'MP4 vía FFmpeg.wasm';
      els.encoderBadge.title = 'Grabación WebM + conversión automática a MP4 H.264/AAC';
    } else {
      els.encoderBadge.textContent = 'Exportador no disponible';
    }
  }

  function updateCanvasResolutionAndUI() {
    const { width, height } = getTargetDimensions();
    els.canvas.width = width;
    els.canvas.height = height;

    const isVertical = state.format === '9:16';
    els.canvasFrame.classList.toggle('ratio-vertical', isVertical);
    els.canvasFrame.classList.toggle('ratio-horizontal', !isVertical);
    els.safeZoneRow.style.display = isVertical ? 'inline-flex' : 'none';

    const labelQuality = state.quality === '1080' ? 'Full HD' : 'HD';
    els.formatBadge.textContent = `${state.format} • ${width}×${height} ${labelQuality}`;
    els.outputFilenameLabel.textContent = sanitizeFilename(state.songTitle, state.format);

    // Sincronizar deslizador de Posición Vertical (Eje Y) independiente por formato
    const activeWaveY = isVertical ? state.wavePosY9x16 : state.wavePosY16x9;
    if (els.wavePosYSlider) {
      els.wavePosYSlider.value = String(activeWaveY);
      els.wavePosYVal.textContent = `${activeWaveY}%`;
      els.wavePosYFormatTag.textContent = state.format;
    }
  }

  function syncEffectDurationAvailability() {
    els.introDuration.disabled = state.introEffect === 'none' || state.isExporting;
    els.outroDuration.disabled = state.outroEffect === 'none' || state.isExporting;
  }

  function updateScrubberUI(currentSec, totalSec) {
    const safeTotal = Math.max(0, Number(totalSec) || 0);
    const safeCurrent = Math.max(0, Math.min(safeTotal, Number(currentSec) || 0));

    els.currentTimecode.textContent = formatTime(safeCurrent);
    els.totalTimecode.textContent = formatTime(safeTotal);
    els.scrubberCurrent.textContent = formatTime(safeCurrent);
    els.scrubberTotal.textContent = formatTime(safeTotal);

    if (!state.isScrubbing) {
      els.previewScrubber.max = String(safeTotal > 0 ? safeTotal : 100);
      els.previewScrubber.value = String(safeCurrent);
    }

    const enabled = Boolean(state.audioBuffer) && !state.isExporting;
    els.previewScrubber.disabled = !enabled;
    els.btnSkipBack.disabled = !enabled;
    els.btnSkipForward.disabled = !enabled;
  }

  function updateTrimUI() {
    if (!state.audioBuffer) {
      els.trimDurationBadge.textContent = 'Duración seleccionada: 00:00';
      els.totalDurationLabel.textContent = 'Total: 00:00';
      els.trimStartFmt.textContent = '00:00';
      els.trimEndFmt.textContent = '00:00';
      updateScrubberUI(0, 0);
      return;
    }

    const total = state.audioBuffer.duration;
    state.trimStart = Math.max(0, Math.min(state.trimStart, Math.max(0, total - 1)));
    state.trimEnd = Math.max(state.trimStart + 1, Math.min(state.trimEnd, total));

    els.trimStart.value = state.trimStart.toFixed(1);
    els.trimEnd.value = state.trimEnd.toFixed(1);
    els.trimStartFmt.textContent = formatTime(state.trimStart);
    els.trimEndFmt.textContent = formatTime(state.trimEnd);

    const selectedDur = Math.max(0, state.trimEnd - state.trimStart);
    state.previewOffsetSec = Math.min(state.previewOffsetSec, selectedDur);

    els.trimDurationBadge.textContent = `Fragmento: ${formatTime(selectedDur)} (${selectedDur.toFixed(1)}s)`;
    els.totalDurationLabel.textContent = `Total: ${formatTime(total)}`;
    updateScrubberUI(state.previewOffsetSec, selectedDur);
    syncTitleExitSliderBounds();
    drawWaveformPreview();
  }

  // =========================================================================
  // MINI ONDA VISUAL INTERACTIVA (RATÓN + TÁCTIL) PARA RECORTAR Y DESPLAZAR
  // =========================================================================
  function drawWaveformPreview() {
    if (!state.audioBuffer) return;
    const wfCanvas = els.waveformCanvas;
    const wCtx = wfCanvas.getContext('2d');
    const W = wfCanvas.width;
    const H = wfCanvas.height;
    const accent = getActiveAccent();

    wCtx.clearRect(0, 0, W, H);
    wCtx.fillStyle = '#0c0b0a';
    wCtx.fillRect(0, 0, W, H);

    const data = state.audioBuffer.getChannelData(0);
    const totalDur = state.audioBuffer.duration;
    const startRatio = state.trimStart / totalDur;
    const endRatio = state.trimEnd / totalDur;
    const xStart = startRatio * W;
    const xEnd = endRatio * W;
    const selW = Math.max(4, xEnd - xStart);

    // Resaltar zona seleccionada (azul/acento translúcido arrastrable)
    wCtx.fillStyle = 'rgba(56, 189, 248, 0.22)';
    wCtx.fillRect(xStart, 0, selW, H);
    wCtx.fillStyle = accent.soft;
    wCtx.fillRect(xStart, 0, selW, H);

    const bars = 90;
    const step = Math.max(1, Math.floor(data.length / bars));
    const barW = W / bars;

    for (let i = 0; i < bars; i++) {
      let peak = 0;
      const offset = i * step;
      for (let j = 0; j < step; j += 12) {
        const v = Math.abs(data[offset + j] || 0);
        if (v > peak) peak = v;
      }
      const x = i * barW;
      const ratio = i / bars;
      const inRange = ratio >= startRatio && ratio <= endRatio;
      const barH = Math.max(4, peak * (H - 12));
      wCtx.fillStyle = inRange ? accent.primary : 'rgba(255,255,255,0.22)';
      wCtx.fillRect(x + 1, (H - barH) / 2, Math.max(1.5, barW - 2), barH);
    }

    // Bordes superior e inferior finos de la selección
    wCtx.fillStyle = 'rgba(125, 211, 252, 0.85)';
    wCtx.fillRect(xStart, 0, selW, 2);
    wCtx.fillRect(xStart, H - 2, selW, 2);

    // Manijas táctiles izquierda y derecha para arrastrar inicio / fin
    const drawTrimHandle = (hx) => {
      const clampedX = Math.max(3, Math.min(W - 3, hx));
      wCtx.fillStyle = '#38bdf8';
      wCtx.fillRect(clampedX - 2, 0, 4, H);
      // Grip central redondeado
      wCtx.fillStyle = '#e0f2fe';
      wCtx.beginPath();
      if (wCtx.roundRect) {
        wCtx.roundRect(clampedX - 4, H * 0.24, 8, H * 0.52, 4);
      } else {
        wCtx.rect(clampedX - 4, H * 0.24, 8, H * 0.52);
      }
      wCtx.fill();
      wCtx.fillStyle = '#0284c7';
      wCtx.fillRect(clampedX - 1, H * 0.36, 2, H * 0.28);
    };
    drawTrimHandle(xStart);
    drawTrimHandle(xEnd);

    // Línea de posición actual (playhead)
    const playheadAbs = state.trimStart + state.previewOffsetSec;
    const playRatio = Math.max(0, Math.min(1, playheadAbs / totalDur));
    wCtx.fillStyle = '#ffffff';
    wCtx.fillRect(playRatio * W, 0, 1.8, H);
  }

  function setupWaveformTouchAndMouseTrim() {
    const wfCanvas = els.waveformCanvas;
    if (!wfCanvas) return;

    const MIN_CLIP_SEC = 1.0;
    const HANDLE_HIT_PX = 16; // Amplio para dedo en pantalla táctil
    let dragMode = null; // 'start' | 'end' | 'move'
    let dragStartX = 0;
    let initialStartSec = 0;
    let initialEndSec = 0;

    const getPointerMetrics = (e) => {
      const rect = wfCanvas.getBoundingClientRect();
      const px = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
      const ratio = rect.width > 0 ? px / rect.width : 0;
      return { rect, px, ratio };
    };

    const hitTestMode = (px, width) => {
      if (!state.audioBuffer || width <= 0) return null;
      const total = state.audioBuffer.duration;
      const startPx = (state.trimStart / total) * width;
      const endPx = (state.trimEnd / total) * width;
      const distStart = Math.abs(px - startPx);
      const distEnd = Math.abs(px - endPx);

      if (distStart <= HANDLE_HIT_PX && distStart <= distEnd) return 'start';
      if (distEnd <= HANDLE_HIT_PX) return 'end';
      if (px >= startPx && px <= endPx) return 'move';
      return 'jumpMove';
    };

    wfCanvas.addEventListener('pointerdown', (e) => {
      if (!state.audioBuffer || state.isExporting) return;
      e.preventDefault();

      const { rect, px, ratio } = getPointerMetrics(e);
      const total = state.audioBuffer.duration;
      const hit = hitTestMode(px, rect.width);
      if (!hit) return;

      if (hit === 'jumpMove') {
        // Al tocar fuera de la ventana azul, centrar la ventana manteniendo su duración exacta
        const span = Math.max(MIN_CLIP_SEC, state.trimEnd - state.trimStart);
        let newStart = ratio * total - span * 0.5;
        newStart = Math.max(0, Math.min(total - span, newStart));
        state.trimStart = newStart;
        state.trimEnd = Math.min(total, newStart + span);
        state.previewOffsetSec = 0;
        updateTrimUI();
        dragMode = 'move';
      } else {
        dragMode = hit;
      }

      dragStartX = px;
      initialStartSec = state.trimStart;
      initialEndSec = state.trimEnd;
      wfCanvas.classList.add('is-dragging');
      try {
        wfCanvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignorar si el navegador no soporta captura
      }
    });

    wfCanvas.addEventListener('pointermove', (e) => {
      if (!state.audioBuffer || state.isExporting) return;
      const { rect, px } = getPointerMetrics(e);
      const total = state.audioBuffer.duration;

      if (!dragMode) {
        const hover = hitTestMode(px, rect.width);
        if (hover === 'start' || hover === 'end') wfCanvas.style.cursor = 'ew-resize';
        else if (hover === 'move') wfCanvas.style.cursor = 'grab';
        else wfCanvas.style.cursor = 'pointer';
        return;
      }

      e.preventDefault();
      const deltaSec = ((px - dragStartX) / Math.max(1, rect.width)) * total;

      if (dragMode === 'move') {
        // Mantener exactamente la misma duración (ej. Short de 60s) al desplazar la selección azul
        const span = Math.max(MIN_CLIP_SEC, initialEndSec - initialStartSec);
        const clampedStart = Math.max(0, Math.min(total - span, initialStartSec + deltaSec));
        state.trimStart = clampedStart;
        state.trimEnd = Math.min(total, clampedStart + span);
        state.previewOffsetSec = 0;
      } else if (dragMode === 'start') {
        state.trimStart = Math.max(0, Math.min(initialEndSec - MIN_CLIP_SEC, initialStartSec + deltaSec));
        state.previewOffsetSec = 0;
      } else if (dragMode === 'end') {
        state.trimEnd = Math.min(total, Math.max(initialStartSec + MIN_CLIP_SEC, initialEndSec + deltaSec));
      }

      updateTrimUI();
    });

    const endDrag = (e) => {
      if (!dragMode) return;
      dragMode = null;
      wfCanvas.classList.remove('is-dragging');
      try {
        wfCanvas.releasePointerCapture(e.pointerId);
      } catch {
        // Ignorar
      }
    };

    wfCanvas.addEventListener('pointerup', endDrag);
    wfCanvas.addEventListener('pointercancel', endDrag);
  }

  // =========================================================================
  // MOTOR DE AUDIO (DECODIFICACIÓN + ANALYSER REACTIVO)
  // =========================================================================
  async function ensureAudioContext() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!audioCtx || audioCtx.state === 'closed') {
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }
    return audioCtx;
  }

  function createReactiveAnalyser(ac) {
    const analyser = ac.createAnalyser();
    // Alta resolución y respuesta rápida para bongó, güira y melodía del requinto
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.52;
    analyser.minDecibels = -85;
    analyser.maxDecibels = -18;
    return analyser;
  }

  async function loadAudioFromBlob(blob, fileName, preserveTrim = false) {
    stopPlayback(false);
    showAlert('Decodificando archivo de audio...', 'info');
    els.audioFileLabel.textContent = fileName || 'Audio cargado';
    els.audioMetaLabel.textContent = 'Analizando frecuencias...';

    const arrayBuffer = await blob.arrayBuffer();
    const ac = await ensureAudioContext();
    const decoded = await ac.decodeAudioData(arrayBuffer.slice(0));

    state.audioBuffer = decoded;
    state.audioBlob = blob;
    state.audioFileName = fileName || 'audio.mp3';

    if (!preserveTrim) {
      state.trimStart = 0;
      state.trimEnd = decoded.duration;
      state.previewOffsetSec = 0;

      if (state.songTitle === 'Mi Canción del Alma' || !state.songTitle.trim()) {
        const cleanName = state.audioFileName
          .replace(/\.[^/.]+$/, '')
          .replace(/[_-]+/g, ' ')
          .trim()
          .slice(0, 80);
        if (cleanName) {
          state.songTitle = cleanName;
          els.songTitleInput.value = cleanName;
          if (!state.attrTitleCustom) {
            state.attrTitle = cleanName;
            if (els.attrTitleInput) els.attrTitleInput.value = cleanName;
          }
          els.outputFilenameLabel.textContent = sanitizeFilename(state.songTitle, state.format);
        }
      }
    }

    els.audioMetaLabel.textContent = `${formatTime(decoded.duration)} • ${(
      decoded.sampleRate / 1000
    ).toFixed(1)} kHz`;
    els.waveformBox.classList.remove('hidden');

    els.trimStart.disabled = false;
    els.trimEnd.disabled = false;
    els.trimStart.max = decoded.duration.toFixed(1);
    els.trimEnd.max = decoded.duration.toFixed(1);
    els.btnTrim45.disabled = false;
    els.btnTrim60.disabled = false;
    els.btnTrimFull.disabled = false;
    els.btnPreview.disabled = false;
    els.btnExport.disabled = false;

    updateTrimUI();
    setPlaybackStatus('Audio listo — Pulsa "Vista Previa" o mueve la barra para probar', 'idle');
    showAlert('', 'info');
  }

  async function handleAudioFile(file) {
    if (!file) return;
    try {
      await loadAudioFromBlob(file, file.name, false);
      state.dirtyAudio = true;
    } catch (err) {
      console.error(err);
      showAlert(
        'No se pudo decodificar este archivo de audio. Prueba con un MP3, WAV u OGG estándar.',
        'error'
      );
      els.audioMetaLabel.textContent = 'Error al cargar audio';
    }
  }

  function loadImageFromBlob(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('No se pudo leer la imagen.'));
        img.src = reader.result;
      };
      reader.onerror = () => reject(new Error('Error leyendo el archivo de imagen.'));
      reader.readAsDataURL(blob);
    });
  }

  // =========================================================================
  // COMPOSICIÓN VISUAL EN TIEMPO REAL (HTML5 CANVAS)
  // =========================================================================
  function wrapCanvasText(context, text, maxWidth, maxLines) {
    const words = (text || '').trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return [''];
    const lines = [];
    let current = words[0];

    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (context.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
        if (lines.length === maxLines - 1) break;
      }
    }
    lines.push(current);
    return lines.slice(0, maxLines);
  }

  function drawRoundedRect(context, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + w, y, x + w, y + h, radius);
    context.arcTo(x + w, y + h, x, y + h, radius);
    context.arcTo(x, y + h, x, y, radius);
    context.arcTo(x, y, x + w, y, radius);
    context.closePath();
  }

  function renderFrame(elapsedSec, totalDurSec, isExporting) {
    const W = els.canvas.width;
    const H = els.canvas.height;
    const isVertical = state.format === '9:16';
    const accent = getActiveAccent();
    const barCount = isVertical
      ? window.DBVideoVisualizer.BAR_COUNT_9_16
      : window.DBVideoVisualizer.BAR_COUNT_16_9;
    const isActiveAudio = state.isPreviewing || state.isExporting;
    const animTime = isActiveAudio ? elapsedSec : idleTime;
    const progress = totalDurSec > 0 ? Math.max(0, Math.min(1, elapsedSec / totalDurSec)) : 0;

    // Análisis de frecuencias + forma de onda en tiempo real
    const energy = visualizerEngine.sampleAudio(
      barCount,
      isActiveAudio,
      activeAnalyser,
      activeFreqData,
      activeTimeData,
      animTime
    );

    // Calcular transformaciones de Intro y Outro
    let curtainAlpha = 0;
    let sceneScale = 1;
    let hudAlpha = 1;
    let hudOffsetY = 0;

    if ((isActiveAudio || state.previewOffsetSec > 0) && totalDurSec > 0) {
      const introDur =
        state.introEffect === 'none' ? 0 : Math.min(state.introDuration, totalDurSec * 0.5);
      const outroDur =
        state.outroEffect === 'none' ? 0 : Math.min(state.outroDuration, totalDurSec * 0.5);

      if (introDur > 0 && elapsedSec < introDur && isActiveAudio) {
        const p = easeOutCubic(elapsedSec / introDur);
        if (state.introEffect === 'fade') {
          curtainAlpha = Math.max(curtainAlpha, 1 - p);
        } else if (state.introEffect === 'zoom') {
          sceneScale *= 1.14 - 0.14 * p;
          curtainAlpha = Math.max(curtainAlpha, (1 - p) * 0.7);
        } else if (state.introEffect === 'slide') {
          hudOffsetY += (1 - p) * (H * 0.08);
          hudAlpha *= p;
          curtainAlpha = Math.max(curtainAlpha, (1 - p) * 0.55);
        }
      }

      const remaining = totalDurSec - elapsedSec;
      if (outroDur > 0 && remaining < outroDur && isActiveAudio) {
        const p = easeInOutQuad(1 - remaining / outroDur);
        if (state.outroEffect === 'fade') {
          curtainAlpha = Math.max(curtainAlpha, p);
        } else if (state.outroEffect === 'dissolve') {
          hudAlpha *= 1 - p;
          curtainAlpha = Math.max(curtainAlpha, p * 0.92);
        } else if (state.outroEffect === 'zoomOut') {
          sceneScale *= 1 - 0.08 * p;
          hudAlpha *= 1 - p * 0.8;
          curtainAlpha = Math.max(curtainAlpha, p * 0.95);
        }
      }
    }

    ctx.save();
    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, W, H);

    // =====================================================================
    // 1. FONDO + KEN BURNS + POSICIÓN X/Y + ZOOM
    // =====================================================================
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(sceneScale, sceneScale);
    ctx.translate(-W / 2, -H / 2);

    if (state.bgImage) {
      const img = state.bgImage;
      const coverScale = Math.max(W / img.width, H / img.height);
      const userZoom = state.bgZoom / 100;
      const kbZoom = state.kenBurns ? 1 + (totalDurSec > 0 ? progress * 0.075 : 0.025) : 1;
      const kbDriftX = state.kenBurns && totalDurSec > 0 ? (progress - 0.5) * W * 0.03 : 0;

      const finalScale = coverScale * userZoom * kbZoom;
      const drawW = img.width * finalScale;
      const drawH = img.height * finalScale;

      const maxPanX = Math.max(W * 0.25, (drawW - W) / 2);
      const maxPanY = Math.max(H * 0.25, (drawH - H) / 2);
      const panX = (state.bgPosX / 100) * maxPanX + kbDriftX;
      const panY = (state.bgPosY / 100) * maxPanY;

      const drawX = (W - drawW) / 2 + panX;
      const drawY = (H - drawH) / 2 + panY;

      ctx.drawImage(img, drawX, drawY, drawW, drawH);
    } else {
      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      bgGrad.addColorStop(0, '#16110e');
      bgGrad.addColorStop(0.5, '#0d0b0a');
      bgGrad.addColorStop(1, '#18120e');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      const glowRadius = Math.max(W, H) * (0.48 + energy.bassEnergy * 0.16);
      const halo = ctx.createRadialGradient(
        W * 0.5,
        isVertical ? H * 0.42 : H * 0.45,
        10,
        W * 0.5,
        isVertical ? H * 0.42 : H * 0.45,
        glowRadius
      );
      halo.addColorStop(0, accent.soft);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, W, H);
    }

    // Viñeteado oscuro cinematográfico
    const vignette = ctx.createRadialGradient(
      W * 0.5,
      H * 0.46,
      Math.min(W, H) * 0.22,
      W * 0.5,
      H * 0.5,
      Math.max(W, H) * 0.78
    );
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0.06)');
    vignette.addColorStop(0.65, 'rgba(0, 0, 0, 0.38)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.78)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);

    const bottomScrim = ctx.createLinearGradient(0, H * 0.45, 0, H);
    bottomScrim.addColorStop(0, 'rgba(0, 0, 0, 0)');
    bottomScrim.addColorStop(0.52, 'rgba(0, 0, 0, 0.52)');
    bottomScrim.addColorStop(1, 'rgba(0, 0, 0, 0.86)');
    ctx.fillStyle = bottomScrim;
    ctx.fillRect(0, H * 0.45, W, H * 0.55);

    ctx.restore();

    // =====================================================================
    // 2. HUD: VISUALIZADOR (7 ESTILOS + ESCALA 50%-200%) + TÍTULO + INSIGNIA
    // =====================================================================
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, hudAlpha));
    ctx.translate(0, hudOffsetY);

    const padX = isVertical ? W * 0.08 : W * 0.06;
    const vizWidth = isVertical ? W * 0.84 : W * 0.88;
    const vizX = (W - vizWidth) / 2;

    // Altura controlada por "Tamaño / Altura de las Ondas" (50%..200%)
    // y posición vertical independiente por formato "Posición Vertical (Eje Y)" (0% fondo .. 100% arriba)
    const waveFactor = (state.waveScale || 100) / 100;
    const baseVizH = isVertical ? H * 0.145 : H * 0.21;
    const vizMaxH = Math.min(isVertical ? H * 0.34 : H * 0.44, baseVizH * waveFactor);

    const posYPct = Math.max(0, Math.min(100, isVertical ? state.wavePosY9x16 : state.wavePosY16x9)) / 100;
    const maxBaselineY = H * 0.96; // 0% = borde inferior / fondo
    const minBaselineY = Math.min(maxBaselineY - 40, Math.max(vizMaxH + H * 0.05, H * 0.22)); // 100% = parte superior
    const vizBaselineY = maxBaselineY - posYPct * (maxBaselineY - minBaselineY);

    visualizerEngine.draw(ctx, {
      style: state.visualizerStyle,
      W,
      H,
      vizX,
      vizWidth,
      vizBaselineY,
      vizMaxH,
      barCount,
      accent,
      dualColors: {
        top: state.dualColorTop,
        bottom: state.dualColorBottom,
      },
      energy,
      timeSec: animTime,
    });

    // =====================================================================
    // 3. TÍTULO DE LA CANCIÓN (COLOR RELLENO/BORDE + RETRASO + ENTRADAS + COMETA + DESTELLO)
    // =====================================================================
    drawAnimatedSongTitle(ctx, {
      W,
      H,
      isVertical,
      vizX,
      vizWidth,
      vizBaselineY,
      vizMaxH,
      accent,
      elapsedSec,
      animTime,
      isActiveAudio,
      isExporting,
    });

    // =====================================================================
    // 4. INSIGNIA / CANAL + CALL-TO-ACTION EMERGIENDO DESDE DETRÁS
    // =====================================================================
    const channelText = (state.channelName || '').trim() || 'dB del Alma';
    const channelSubtitle = (state.channelSubtitle || '').trim() || 'Canal Oficial';

    const badgeLayout = computeBadgeLayout(ctx, {
      W,
      H,
      isVertical,
      vizX,
      vizWidth,
      vizBaselineY,
      vizMaxH,
      padX,
      channelText,
      channelSubtitle,
    });

    // Calcular si corresponde mostrar la animación Like y Suscribirse (00:20, casi al final, o prueba manual)
    let manualTestAgeSec = null;
    if (state.manualCtaTestStartSec !== null) {
      manualTestAgeSec = performance.now() / 1000 - state.manualCtaTestStartSec;
      if (manualTestAgeSec > window.DBVideoCTA.CTA_DURATION) {
        state.manualCtaTestStartSec = null;
        manualTestAgeSec = null;
      }
    }

    const ctaLocalT = window.DBVideoCTA.getActiveLocalTime({
      enabled: state.ctaEnabled,
      repeatEvery5Min: Boolean(state.likeSubEvery5Min),
      elapsedSec,
      totalDurSec,
      outroDuration: state.outroEffect === 'none' ? 0 : state.outroDuration,
      isActiveAudio,
      isExporting,
      manualTestAgeSec,
    });

    const ctaAbove = Boolean(state.likeSubAboveBadge);
    const ctaGapEst = Math.max(8, Math.round(badgeLayout.pillH * 0.16));
    const ctaHEst = Math.min(
      Math.round((isVertical ? W : H) * 0.105),
      Math.round(badgeLayout.pillH * (isVertical ? 0.72 : 0.74))
    );
    const minTopMargin = Math.max(8, Math.round(H * 0.012));
    // Si está arriba y la insignia está pegada al borde superior sin hueco suficiente,
    // dibujamos el CTA por delante para que nunca quede tapado ni cortado en el borde superior.
    const drawCtaOverBadge = ctaAbove && badgeLayout.pillY < ctaHEst + ctaGapEst + minTopMargin;

    const ctaDrawPayload =
      ctaLocalT !== null
        ? {
            localT: ctaLocalT,
            style: state.ctaStyle,
            lang: state.ctaLang,
            badgeRect: {
              pillX: badgeLayout.pillX,
              pillY: badgeLayout.pillY,
              pillW: badgeLayout.pillW,
              pillH: badgeLayout.pillH,
            },
            W,
            H,
            isVertical,
            accent,
            aboveBadge: ctaAbove,
          }
        : null;

    // Dibujar primero el Call-to-Action (detrás de la cápsula de la insignia) para que emerja suavemente
    if (ctaDrawPayload && !drawCtaOverBadge) {
      window.DBVideoCTA.drawAnimatedCTA(ctx, ctaDrawPayload);
    }

    // Dibujar la cápsula de la insignia
    drawChannelBadge(ctx, {
      ...badgeLayout,
      channelText,
      channelSubtitle,
      accent,
      bassEnergy: energy.bassEnergy,
      animTime,
    });

    if (ctaDrawPayload && drawCtaOverBadge) {
      window.DBVideoCTA.drawAnimatedCTA(ctx, ctaDrawPayload);
    }

    // =====================================================================
    // 4B. NOTA / TEXTO FLOTANTE LIBRE (URLs, CRÉDITOS, MENSAJES EN X/Y)
    // =====================================================================
    drawFloatingNote(ctx, {
      W,
      H,
      isVertical,
      accent,
      elapsedSec,
      animTime,
      isActiveAudio,
      isExporting,
    });

    ctx.restore(); // Fin HUD

    // =====================================================================
    // 5. TELÓN DE INTRO / OUTRO
    // =====================================================================
    if (curtainAlpha > 0.004) {
      ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, curtainAlpha)})`;
      ctx.fillRect(0, 0, W, H);
    }

    // =====================================================================
    // 6. GUÍA VISUAL DE ZONA SEGURA SHORTS (SOLO EN VISTA PREVIA)
    // =====================================================================
    if (isVertical && state.showSafeZoneGuide && !isExporting) {
      drawShortsSafeZoneOverlay(ctx, W, H);
    }

    ctx.restore();
  }

  // =========================================================================
  // MOTOR COMPARTIDO DE TEXTO 3D METÁLICO / CLÁSICO + ENTRADA/SALIDA + VFX
  // (Usado tanto por el Título principal como por Notas / Texto Flotante)
  // =========================================================================
  function wrapMultilineText(context, rawText, maxWidth, maxLines = 8) {
    const paragraphs = String(rawText || '').replace(/\r\n/g, '\n').split('\n');
    const out = [];
    for (const para of paragraphs) {
      if (out.length >= maxLines) break;
      const trimmed = para.trim();
      if (!trimmed) {
        if (out.length > 0 && out.length < maxLines) out.push('');
        continue;
      }
      const words = trimmed.split(/\s+/);
      let current = '';
      for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (context.measureText(candidate).width <= maxWidth || !current) {
          current = candidate;
        } else {
          out.push(current);
          current = word;
          if (out.length >= maxLines - 1) break;
        }
      }
      if (current && out.length < maxLines) {
        out.push(current);
      }
    }
    return out.length > 0 ? out.slice(0, maxLines) : [''];
  }

  function computeTextTimingAndMotion(opts) {
    const {
      delaySec,
      exitSec,
      introEffect,
      exitEffect,
      elapsedSec,
      animTime,
      isActiveAudio,
      isExporting,
      manualTestStartSec,
      clearManualTest,
      fontSize,
      totalChars,
      glowEnabled,
      glowIntervalSec,
    } = opts;

    let enterAgeSec = 999;
    let isTestingIntro = false;
    if (!isExporting && manualTestStartSec !== null) {
      const testAge = performance.now() / 1000 - manualTestStartSec;
      if (testAge <= 2.7) {
        enterAgeSec = Math.max(0, testAge);
        isTestingIntro = true;
      } else if (typeof clearManualTest === 'function') {
        clearManualTest();
      }
    }

    let exitOutRaw = 0;
    if (!isTestingIntro && (isActiveAudio || isExporting)) {
      if (elapsedSec < delaySec) {
        return { visible: false };
      }
      if (exitSec > 0 && elapsedSec >= exitSec) {
        return { visible: false };
      }
      enterAgeSec = Math.max(0, elapsedSec - delaySec);
      if (exitSec > 0 && exitEffect !== 'none') {
        const visibleSpan = Math.max(0.25, exitSec - delaySec);
        const exitDur = Math.min(0.95, Math.max(0.25, visibleSpan * 0.45));
        const exitStart = exitSec - exitDur;
        if (elapsedSec > exitStart) {
          exitOutRaw = Math.max(0, Math.min(1, (elapsedSec - exitStart) / exitDur));
        }
      }
    }

    let alphaMul = 1;
    let scaleMul = 1;
    let offsetY = 0;
    let magicStarPhase = -1;
    let charRevealLimit = Infinity;

    if (introEffect === 'fade' && enterAgeSec < 1.45) {
      const p = easeOutCubic(enterAgeSec / 1.45);
      alphaMul = p;
      offsetY = (1 - p) * (fontSize * 0.24);
    } else if (introEffect === 'zoom' && enterAgeSec < 1.35) {
      const p = enterAgeSec / 1.35;
      scaleMul = 0.52 + 0.48 * easeOutBack(p);
      alphaMul = easeOutCubic(Math.min(1, p * 1.45));
    } else if (introEffect === 'typewriter') {
      const revealDur = Math.max(0.75, Math.min(2.2, Math.max(1, totalChars) * 0.068));
      if (enterAgeSec < revealDur) {
        charRevealLimit = Math.max(1, Math.floor((enterAgeSec / revealDur) * totalChars) + 1);
      }
    } else if (introEffect === 'magicStars' && enterAgeSec < 2.35) {
      const textP = easeOutCubic(Math.min(1, enterAgeSec / 1.35));
      alphaMul = textP;
      scaleMul = 0.88 + 0.12 * textP;
      magicStarPhase = enterAgeSec / 2.35;
    }

    // Animación de salida independiente según el selector "Efecto de salida"
    if (exitOutRaw > 0 && exitEffect !== 'none') {
      const outEased = exitOutRaw * exitOutRaw * exitOutRaw;
      if (exitEffect === 'zoom') {
        scaleMul *= 1 - 0.36 * outEased;
        alphaMul *= 1 - outEased;
      } else if (exitEffect === 'typewriter') {
        const remainingOut = Math.max(0, Math.ceil((1 - exitOutRaw) * totalChars));
        charRevealLimit = Math.min(charRevealLimit, remainingOut);
        if (exitOutRaw > 0.72) {
          alphaMul *= Math.max(0, 1 - (exitOutRaw - 0.72) / 0.28);
        }
      } else if (exitEffect === 'magicStars') {
        alphaMul *= 1 - outEased;
        scaleMul *= 1 + 0.08 * outEased;
        magicStarPhase = Math.max(magicStarPhase, exitOutRaw);
      } else {
        // 'fade' (desvanecimiento suave)
        alphaMul *= 1 - outEased;
        offsetY -= outEased * (fontSize * 0.2);
      }
    }

    let glowPulse = 0;
    if (glowEnabled) {
      const interval = Math.max(2, Math.min(30, Number(glowIntervalSec) || 6));
      const glowClock = isActiveAudio || isExporting ? Math.max(0, elapsedSec - delaySec) : animTime;
      const pulseDur = Math.min(1.4, interval * 0.55);
      const phase = glowClock % interval;
      if (phase < pulseDur) {
        glowPulse = Math.sin((phase / pulseDur) * Math.PI);
      }
    }

    return {
      visible: true,
      alphaMul: Math.max(0, Math.min(1, alphaMul)),
      scaleMul,
      offsetY,
      magicStarPhase,
      charRevealLimit,
      glowPulse,
    };
  }

  function drawStyledMetallicOrClassicLine(context, opts) {
    const {
      text,
      tx,
      ty,
      fontSize,
      visualStyle,
      fillHex,
      strokeHex,
      strokeSetting,
      glowPulse,
      accent,
      animTime,
      boxLeft,
      maxLineW,
    } = opts;
    if (!text) return;

    const is3d = visualStyle === 'gold3d' || visualStyle === 'silver3d' || visualStyle === 'custom3d';
    const scaledStrokeW =
      strokeSetting > 0 ? Math.max(1.5, strokeSetting * (fontSize / 58) * 1.65) : 0;

    context.save();
    context.lineJoin = 'round';
    context.lineCap = 'round';
    context.miterLimit = 2;

    if (is3d) {
      // =====================================================================
      // ACABADOS 3D METÁLICOS CON EXTRUSIÓN PROFUNDA, DOBLE BISEL Y DESTELLOS
      // =====================================================================
      const depthPx = Math.max(7, Math.round(fontSize * 0.145));
      const steps = Math.max(10, Math.min(34, Math.round(depthPx * 1.15)));
      const stepDx = (depthPx * 0.82) / steps;
      const stepDy = (depthPx * 1.0) / steps;
      const sideStrokeW = Math.max(1.8, fontSize * 0.036);

      // Paleta de extrusión 3D según acabado elegido
      let deepShadowFill = '#261002';
      let glowShadowColor = 'rgba(251, 191, 36, 0.92)';
      let glowStrokeColor = '#fef08a';
      let sheenMidRgba = 'rgba(254, 240, 138, 0.36)';
      let rimColors = ['#ffffff', '#e2e8f0', '#cbd5e1', '#ffffff'];
      let outerBevelColor = '#94a3b8';

      if (visualStyle === 'silver3d') {
        deepShadowFill = '#0f172a';
        glowShadowColor = 'rgba(224, 242, 254, 0.95)';
        glowStrokeColor = '#e0f2fe';
        sheenMidRgba = 'rgba(224, 242, 254, 0.42)';
        rimColors = ['#ffffff', '#f1f5f9', '#bae6fd', '#ffffff'];
        outerBevelColor = '#64748b';
      } else if (visualStyle === 'custom3d') {
        deepShadowFill = mixHexColors(strokeHex, '#000000', 0.72);
        glowShadowColor = hexToRgba(mixHexColors(strokeHex, '#ffffff', 0.35), 0.92);
        glowStrokeColor = mixHexColors(strokeHex, '#ffffff', 0.6);
        sheenMidRgba = hexToRgba(mixHexColors(strokeHex, '#ffffff', 0.55), 0.42);
        rimColors = [
          '#ffffff',
          mixHexColors(strokeHex, '#ffffff', 0.7),
          mixHexColors(strokeHex, '#ffffff', 0.45),
          '#ffffff',
        ];
        outerBevelColor = mixHexColors(strokeHex, '#000000', 0.25);
      }

      // 1) Sombra profunda proyectada detrás de la extrusión 3D
      context.save();
      context.shadowColor = glowPulse > 0.01 ? glowShadowColor : 'rgba(0, 0, 0, 0.92)';
      context.shadowBlur =
        glowPulse > 0.01 ? 24 + glowPulse * 48 : Math.max(16, fontSize * 0.28);
      context.shadowOffsetX = depthPx * 0.35;
      context.shadowOffsetY = depthPx * 0.45;
      context.fillStyle = deepShadowFill;
      context.fillText(text, tx + steps * stepDx, ty + steps * stepDy);
      context.restore();

      // 2) Capas de extrusión 3D metálica (de atrás hacia adelante)
      const sheenWave = ((animTime * 0.42) % 1.8) - 0.4;
      const sheenCenterX = boxLeft + sheenWave * Math.max(120, maxLineW);
      const sheenBand = Math.max(55, maxLineW * 0.26);

      const buildExtrudeGrad = (layerFrac, ox, oy) => {
        const g = context.createLinearGradient(
          ox,
          oy - fontSize * 1.02,
          ox + fontSize * 0.45,
          oy + fontSize * 0.12
        );
        if (visualStyle === 'gold3d') {
          if (layerFrac > 0.68) {
            g.addColorStop(0, '#451a03');
            g.addColorStop(0.45, '#78350f');
            g.addColorStop(0.78, '#451a03');
            g.addColorStop(1, '#270e02');
          } else if (layerFrac > 0.28) {
            g.addColorStop(0, '#78350f');
            g.addColorStop(0.32, '#d97706');
            g.addColorStop(0.55, '#ffd700');
            g.addColorStop(0.78, '#b45309');
            g.addColorStop(1, '#581c04');
          } else {
            g.addColorStop(0, '#d97706');
            g.addColorStop(0.28, '#ffd700');
            g.addColorStop(0.52, '#fef9c3');
            g.addColorStop(0.75, '#f59e0b');
            g.addColorStop(1, '#92400e');
          }
        } else if (visualStyle === 'silver3d') {
          if (layerFrac > 0.68) {
            g.addColorStop(0, '#1e293b');
            g.addColorStop(0.45, '#475569');
            g.addColorStop(0.8, '#1e293b');
            g.addColorStop(1, '#0f172a');
          } else if (layerFrac > 0.28) {
            g.addColorStop(0, '#475569');
            g.addColorStop(0.32, '#cbd5e1');
            g.addColorStop(0.55, '#ffffff');
            g.addColorStop(0.78, '#94a3b8');
            g.addColorStop(1, '#334155');
          } else {
            g.addColorStop(0, '#94a3b8');
            g.addColorStop(0.3, '#e2e8f0');
            g.addColorStop(0.52, '#ffffff');
            g.addColorStop(0.76, '#cbd5e1');
            g.addColorStop(1, '#64748b');
          }
        } else {
          // custom3d: extrusión 3D brillante basada en strokeHex
          const dark1 = mixHexColors(strokeHex, '#000000', 0.62);
          const dark2 = mixHexColors(strokeHex, '#000000', 0.36);
          const bright1 = mixHexColors(strokeHex, '#ffffff', 0.48);
          const bright2 = mixHexColors(strokeHex, '#ffffff', 0.78);
          if (layerFrac > 0.68) {
            g.addColorStop(0, dark1);
            g.addColorStop(0.5, dark2);
            g.addColorStop(1, mixHexColors(strokeHex, '#000000', 0.78));
          } else if (layerFrac > 0.28) {
            g.addColorStop(0, dark2);
            g.addColorStop(0.35, strokeHex);
            g.addColorStop(0.55, bright1);
            g.addColorStop(0.8, dark2);
            g.addColorStop(1, dark1);
          } else {
            g.addColorStop(0, strokeHex);
            g.addColorStop(0.3, bright1);
            g.addColorStop(0.52, bright2);
            g.addColorStop(0.76, strokeHex);
            g.addColorStop(1, dark2);
          }
        }
        return g;
      };

      for (let i = steps; i >= 1; i--) {
        const frac = i / steps;
        const ox = tx + i * stepDx;
        const oy = ty + i * stepDy;
        const layerGrad = buildExtrudeGrad(frac, ox, oy);
        context.strokeStyle = layerGrad;
        context.lineWidth = sideStrokeW;
        context.strokeText(text, ox, oy);
        context.fillStyle = layerGrad;
        context.fillText(text, ox, oy);
      }

      // Barrido especular metálico recorriendo el relieve 3D
      const reliefSheenGrad = context.createLinearGradient(
        sheenCenterX - sheenBand,
        ty - fontSize,
        sheenCenterX + sheenBand,
        ty + depthPx
      );
      reliefSheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      reliefSheenGrad.addColorStop(0.42, sheenMidRgba);
      reliefSheenGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.78)');
      reliefSheenGrad.addColorStop(0.58, sheenMidRgba);
      reliefSheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

      context.save();
      context.globalCompositeOperation = 'lighter';
      context.fillStyle = reliefSheenGrad;
      context.fillText(text, tx + stepDx * 2.2, ty + stepDy * 2.2);
      context.restore();

      // 3) Doble bisel metálico plateado/brillante rodeando el frente de las letras
      const rimW =
        strokeSetting > 0
          ? Math.max(2, Math.min(fontSize * 0.14, strokeSetting * (fontSize / 62) * 0.88))
          : Math.max(1.8, fontSize * 0.028);

      // Bisel exterior fino oscuro/metálico para dar contraste de doble borde
      context.strokeStyle = outerBevelColor;
      context.lineWidth = rimW * 1.42;
      context.strokeText(text, tx, ty);

      // Bisel interior luminoso plateado-blanco
      const rimGrad = context.createLinearGradient(tx, ty - fontSize, tx, ty + 4);
      rimGrad.addColorStop(0, rimColors[0]);
      rimGrad.addColorStop(0.35, rimColors[1]);
      rimGrad.addColorStop(0.65, rimColors[2]);
      rimGrad.addColorStop(1, rimColors[3]);

      context.strokeStyle = rimGrad;
      context.lineWidth = rimW;
      context.strokeText(text, tx, ty);

      // 4) Cara frontal satinada (oscura o respetando cualquier Color de relleno elegido)
      const frontGrad = context.createLinearGradient(tx, ty - fontSize * 0.98, tx, ty + 4);
      frontGrad.addColorStop(0, mixHexColors(fillHex, '#ffffff', 0.24));
      frontGrad.addColorStop(0.42, fillHex);
      frontGrad.addColorStop(0.6, mixHexColors(fillHex, '#ffffff', 0.1));
      frontGrad.addColorStop(1, mixHexColors(fillHex, '#000000', 0.28));

      context.fillStyle = frontGrad;
      context.fillText(text, tx, ty);

      // Reflejo especular diagonal cruzando el frente de las letras
      const faceSheenGrad = context.createLinearGradient(
        sheenCenterX - sheenBand * 0.7,
        ty - fontSize,
        sheenCenterX + sheenBand * 0.7,
        ty
      );
      faceSheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      faceSheenGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.28)');
      faceSheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      context.save();
      context.fillStyle = faceSheenGrad;
      context.fillText(text, tx, ty);
      context.restore();

      if (glowPulse > 0.04) {
        context.save();
        context.globalCompositeOperation = 'lighter';
        context.globalAlpha *= glowPulse * 0.45;
        context.shadowColor = glowStrokeColor;
        context.shadowBlur = 28 * glowPulse;
        context.strokeStyle = glowStrokeColor;
        context.lineWidth = rimW * 1.25;
        context.strokeText(text, tx, ty);
        context.restore();
      }
    } else {
      // =====================================================================
      // ESTILO CLÁSICO PLANO / CONTORNO
      // =====================================================================
      if (glowPulse > 0.01) {
        context.shadowColor = accent.glow;
        context.shadowBlur = 18 + glowPulse * 46;
        context.shadowOffsetY = 0;
      } else {
        context.shadowColor = 'rgba(0, 0, 0, 0.85)';
        context.shadowBlur = 22;
        context.shadowOffsetY = 4;
      }

      if (scaledStrokeW > 0) {
        context.strokeStyle = strokeHex;
        context.lineWidth = scaledStrokeW;
        context.strokeText(text, tx, ty);
      }

      context.fillStyle = fillHex;
      context.fillText(text, tx, ty);

      if (glowPulse > 0.04) {
        context.save();
        context.globalCompositeOperation = 'lighter';
        context.globalAlpha *= glowPulse * 0.45;
        context.shadowColor = '#ffffff';
        context.shadowBlur = 26 * glowPulse;
        context.fillStyle = accent.bright;
        context.fillText(text, tx, ty);
        context.restore();
      }
    }

    context.restore();
  }

  function drawTextVfxOverlays(context, opts) {
    const {
      visualStyle,
      strokeHex,
      alphaMul,
      magicStarPhase,
      cometEnabled,
      boxLeft,
      boxRight,
      boxTop,
      boxBottom,
      boxCenterY,
      maxLineW,
      lines,
      safeBottomY,
      lineStep,
      fontSize,
      accent,
      elapsedSec,
      delaySec,
      animTime,
      isActiveAudio,
      isExporting,
    } = opts;

    const is3d = visualStyle === 'gold3d' || visualStyle === 'silver3d' || visualStyle === 'custom3d';

    // 1) Destellos especulares animados para acabados 3D metálicos
    if (is3d && alphaMul > 0.35) {
      const glintCount = 7;
      const glintAltColor =
        visualStyle === 'silver3d'
          ? '#e0f2fe'
          : visualStyle === 'custom3d'
            ? mixHexColors(strokeHex, '#ffffff', 0.6)
            : '#fef08a';
      const glintShadow =
        visualStyle === 'silver3d'
          ? 'rgba(224, 242, 254, 0.95)'
          : visualStyle === 'custom3d'
            ? hexToRgba(glintAltColor, 0.95)
            : 'rgba(254, 240, 138, 0.95)';

      context.save();
      context.globalCompositeOperation = 'lighter';
      for (let g = 0; g < glintCount; g++) {
        const seed = (g + 1) * 2.39996;
        const speed = 1.6 + (g % 3) * 0.55;
        const rawWave = Math.sin(animTime * speed + seed * 3.1);
        if (rawWave <= 0.25) continue;
        const intensity = Math.pow((rawWave - 0.25) / 0.75, 2.2);
        const gx = boxLeft + ((g + 0.45) / glintCount) * maxLineW;
        const lineIdx = g % Math.max(1, lines.length);
        const lineY = safeBottomY - (lines.length - 1 - lineIdx) * lineStep;
        const gy = lineY - fontSize * (0.28 + ((g * 37) % 52) / 100);
        const outerR = Math.max(6, fontSize * (0.11 + (g % 3) * 0.04)) * (0.65 + intensity * 0.65);

        context.shadowColor = glintShadow;
        context.shadowBlur = 16;
        drawFourPointStar(
          context,
          gx,
          gy,
          outerR,
          outerR * 0.22,
          animTime * 0.45 + seed,
          g % 2 === 0 ? '#ffffff' : glintAltColor,
          intensity * 0.92
        );
      }
      context.restore();
    }

    // 2) Estrellas mágicas (entrada o salida)
    if (magicStarPhase >= 0 && magicStarPhase <= 1) {
      const starCount = 18;
      context.save();
      context.globalCompositeOperation = 'lighter';
      for (let s = 0; s < starCount; s++) {
        const seed = (s + 1) * 1.6180339;
        const fracX = (s + 0.5) / starCount;
        const jitterY = Math.sin(seed * 7.3) * 0.52;
        const lifeStart = (s % 6) * 0.08;
        const localP = (magicStarPhase - lifeStart) / 0.62;
        if (localP <= 0 || localP >= 1) continue;

        const env = Math.sin(localP * Math.PI);
        const sx = boxLeft - 14 + fracX * (maxLineW + 28) + Math.cos(seed * 4) * localP * 18;
        const sy = boxCenterY + jitterY * (boxBottom - boxTop + 26) - localP * 24;
        const outerR = Math.max(6, fontSize * (0.14 + (s % 3) * 0.06)) * (0.65 + env * 0.55);
        const starColor = s % 3 === 0 ? '#ffffff' : s % 3 === 1 ? accent.bright : accent.primary;

        context.shadowColor = accent.glow;
        context.shadowBlur = 14;
        drawFourPointStar(
          context,
          sx,
          sy,
          outerR,
          outerR * 0.28,
          seed + localP * 2.2,
          starColor,
          env * 0.95
        );
      }
      context.restore();
    }

    // 3) Cometa brillante cruzando periódicamente por delante del texto
    if (cometEnabled && alphaMul > 0.5) {
      const cometCycle = 4.2;
      const cometSweepDur = 1.35;
      const cometClock = isActiveAudio || isExporting ? Math.max(0, elapsedSec - delaySec) : animTime;
      const cPhase = cometClock % cometCycle;

      if (cPhase < cometSweepDur) {
        const p = easeInOutQuad(cPhase / cometSweepDur);
        const fadeEnv = Math.sin((cPhase / cometSweepDur) * Math.PI);
        const startX = boxLeft - fontSize * 0.9;
        const endX = boxRight + fontSize * 0.9;
        const headX = startX + (endX - startX) * p;
        const headY =
          boxCenterY -
          Math.sin(p * Math.PI) * (fontSize * 0.28) +
          (0.5 - p) * (fontSize * 0.16);
        const tailLen = Math.max(70, Math.min(260, maxLineW * 0.42));
        const tailX = headX - tailLen;
        const tailY = headY + fontSize * 0.08;

        context.save();
        context.globalCompositeOperation = 'lighter';
        context.globalAlpha *= fadeEnv;

        const cometGrad = context.createLinearGradient(tailX, tailY, headX, headY);
        cometGrad.addColorStop(0, 'rgba(255,255,255,0)');
        cometGrad.addColorStop(0.55, accent.primary);
        cometGrad.addColorStop(0.86, accent.bright);
        cometGrad.addColorStop(1, '#ffffff');

        context.strokeStyle = cometGrad;
        context.lineWidth = Math.max(3, fontSize * 0.085);
        context.lineCap = 'round';
        context.shadowColor = accent.glow;
        context.shadowBlur = 22;
        context.beginPath();
        context.moveTo(tailX, tailY);
        context.quadraticCurveTo((tailX + headX) * 0.5, (tailY + headY) * 0.5 - 6, headX, headY);
        context.stroke();

        const headR = Math.max(8, fontSize * 0.22);
        drawFourPointStar(context, headX, headY, headR, headR * 0.25, p * 4.5, '#ffffff', 0.98);
        context.fillStyle = '#ffffff';
        context.beginPath();
        context.arc(headX, headY, Math.max(2.4, fontSize * 0.055), 0, Math.PI * 2);
        context.fill();

        for (let k = 1; k <= 12; k++) {
          const frac = k / 13;
          const jitter = Math.sin(k * 9.7 + cometClock * 14) * (fontSize * 0.16 * frac);
          const px = headX - tailLen * frac;
          const py = headY + (tailY - headY) * frac + jitter;
          const pr = Math.max(1.4, (1 - frac) * fontSize * 0.048);
          context.save();
          context.globalAlpha *= (1 - frac) * 0.92;
          context.fillStyle = k % 2 === 0 ? '#ffffff' : accent.bright;
          context.beginPath();
          context.arc(px, py, pr, 0, Math.PI * 2);
          context.fill();
          context.restore();
        }
        context.restore();
      }
    }
  }

  function drawAnimatedSongTitle(context, cfg) {
    const {
      W,
      H,
      isVertical,
      vizX,
      vizWidth,
      vizBaselineY,
      vizMaxH,
      accent,
      elapsedSec,
      animTime,
      isActiveAudio,
      isExporting,
    } = cfg;

    const delaySec = Math.max(0, Math.min(30, Number(state.titleDelaySec) || 0));
    const exitSec = Math.max(0, Number(state.titleExitSec) || 0);
    const visualStyle = VALID_TEXT_STYLES.includes(state.titleVisualStyle)
      ? state.titleVisualStyle
      : 'classic';

    const titleText = (state.songTitle || '').trim() || 'Sin título';
    const titleFontStack = window.DBFontPicker.buildFontStack(state.titleFont);
    const isScriptTitle = SCRIPT_FONTS.has(state.titleFont);
    const titleScale = Math.max(0.4, Math.min(4.0, (state.titleSize || 100) / 100));
    const baseTitlePx = isVertical ? W * 0.058 : H * 0.056;
    const titleFontSize = Math.round(baseTitlePx * titleScale * (isScriptTitle ? 1.22 : 1));
    const titleWeight = isScriptTitle ? 700 : 800;

    context.save();
    context.font = `${titleWeight} ${titleFontSize}px ${titleFontStack}`;
    context.textAlign = isVertical ? 'center' : 'left';
    context.textBaseline = 'bottom';

    const maxTitleW = isVertical
      ? Math.max(vizWidth, W * 0.9)
      : titleScale > 1.8
        ? vizWidth * 0.85
        : vizWidth * 0.62;
    const maxTitleLines = titleScale > 1.8 ? 3 : 2;
    const lines = wrapCanvasText(context, titleText, maxTitleW, maxTitleLines);
    const totalChars = lines.reduce((sum, l) => sum + l.length, 0);

    const motion = computeTextTimingAndMotion({
      delaySec,
      exitSec,
      introEffect: state.titleIntroEffect || 'none',
      exitEffect: state.titleExitEffect || 'fade',
      elapsedSec,
      animTime,
      isActiveAudio,
      isExporting,
      manualTestStartSec: state.manualTitleTestStartSec,
      clearManualTest: () => {
        state.manualTitleTestStartSec = null;
      },
      fontSize: titleFontSize,
      totalChars,
      glowEnabled: state.titleGlowEnabled,
      glowIntervalSec: state.titleGlowIntervalSec,
    });

    if (!motion.visible) {
      context.restore();
      return;
    }

    const { alphaMul, scaleMul, offsetY, magicStarPhase, charRevealLimit, glowPulse } = motion;

    const lineStep = titleFontSize * 1.14;
    const defaultAnchorX = isVertical ? W / 2 : vizX;
    const desiredTitleBottomY = vizBaselineY - vizMaxH - (isVertical ? H * 0.032 : H * 0.025);
    const titleBlockH = (lines.length - 1) * lineStep + titleFontSize;
    const baseMinBottomY = isVertical ? H * 0.28 : H * 0.24;
    const dynamicTopSafeY = Math.min(H * 0.62, titleBlockH + H * 0.08);
    const minTitleBottomY = Math.max(baseMinBottomY, dynamicTopSafeY);
    const defaultBottomY = Math.max(minTitleBottomY, desiredTitleBottomY);

    const lineWidths = lines.map((ln) => context.measureText(ln).width);
    const maxLineW = Math.max(60, ...lineWidths);

    // Posicionamiento cartesiano libre X (-100%..100%) e Y (-100%..100%)
    // manteniendo 0% / 0% en la posición base exacta del título
    const marginX = Math.round(W * 0.03);
    const defaultBoxLeft = isVertical ? defaultAnchorX - maxLineW / 2 : defaultAnchorX;
    const minBoxLeft = Math.min(defaultBoxLeft, marginX);
    const maxBoxLeft = Math.max(defaultBoxLeft, W - marginX - maxLineW);
    const posXNorm = Math.max(-100, Math.min(100, Number(state.titlePosX) || 0)) / 100;
    const boxLeft =
      posXNorm === 0
        ? defaultBoxLeft
        : posXNorm < 0
          ? defaultBoxLeft + posXNorm * (defaultBoxLeft - minBoxLeft)
          : defaultBoxLeft + posXNorm * (maxBoxLeft - defaultBoxLeft);
    const anchorX = isVertical ? boxLeft + maxLineW / 2 : boxLeft;

    const eyebrowText = (state.titleEyebrow || '').trim();
    const topTagExtra = eyebrowText ? Math.round(isVertical ? W * 0.034 : H * 0.026) : 0;
    const bottomRuleExtra = isVertical ? 18 : 0;
    const marginTopY = Math.round(H * 0.03) + titleBlockH + topTagExtra;
    const marginBottomY = Math.round(H * 0.03) + bottomRuleExtra;
    const minPosBottomY = Math.min(defaultBottomY, marginTopY);
    const maxPosBottomY = Math.max(defaultBottomY, H - marginBottomY);
    const posYNorm = Math.max(-100, Math.min(100, Number(state.titlePosY) || 0)) / 100;
    const safeTitleBottomY =
      posYNorm === 0
        ? defaultBottomY
        : posYNorm < 0
          ? defaultBottomY + posYNorm * (defaultBottomY - minPosBottomY)
          : defaultBottomY + posYNorm * (maxPosBottomY - defaultBottomY);

    const boxRight = boxLeft + maxLineW;
    const boxBottom = safeTitleBottomY;
    const boxTop = safeTitleBottomY - (lines.length - 1) * lineStep - titleFontSize;
    const boxCenterX = (boxLeft + boxRight) * 0.5;
    const boxCenterY = (boxTop + boxBottom) * 0.5;

    const fillHex = normalizeHexColor(
      state.titleFillColor,
      visualStyle === 'gold3d' ? '#111114' : '#ffffff'
    );
    const strokeHex = normalizeHexColor(state.titleStrokeColor, '#000000');
    const strokeSetting = Math.max(0, Math.min(30, Number(state.titleStrokeWidth) || 0));

    context.globalAlpha *= alphaMul;
    context.translate(boxCenterX, boxCenterY + offsetY);
    context.scale(scaleMul, scaleMul);
    context.translate(-boxCenterX, -boxCenterY);

    // Etiqueta superior editable del título ("• [Texto]") — se oculta completamente si está vacía
    // Se aplica igual en 16:9 y 9:16 y se desplaza junto con el título en X e Y
    if (eyebrowText) {
      const tagSize = isVertical ? Math.round(W * 0.024) : Math.round(H * 0.017);
      context.save();
      context.font = `700 ${tagSize}px "Montserrat", sans-serif`;
      context.textAlign = isVertical ? 'center' : 'left';
      context.textBaseline = 'bottom';
      context.fillStyle = accent.primary;
      context.shadowColor = accent.glow;
      context.shadowBlur = 10 + glowPulse * 12;
      context.fillText(
        `•  ${eyebrowText}`,
        isVertical ? boxCenterX : boxLeft,
        safeTitleBottomY - lines.length * lineStep - (isVertical ? 8 : 4)
      );
      context.restore();
    }

    if (isVertical) {
      const ruleW = Math.min(vizWidth * 0.35, 180);
      context.save();
      context.fillStyle = accent.primary;
      context.shadowColor = accent.glow;
      context.shadowBlur = 12 + glowPulse * 14;
      drawRoundedRect(context, boxCenterX - ruleW / 2, safeTitleBottomY + 10, ruleW, 4, 2);
      context.fill();
      context.restore();
    }

    // Dibujar las líneas del título
    context.font = `${titleWeight} ${titleFontSize}px ${titleFontStack}`;
    context.textAlign = isVertical ? 'center' : 'left';
    context.textBaseline = 'bottom';

    const drawLine = (text, tx, ty) =>
      drawStyledMetallicOrClassicLine(context, {
        text,
        tx,
        ty,
        fontSize: titleFontSize,
        visualStyle,
        fillHex,
        strokeHex,
        strokeSetting,
        glowPulse,
        accent,
        animTime,
        boxLeft,
        maxLineW,
      });

    let consumedChars = 0;
    lines.forEach((line, idx) => {
      const yPos = safeTitleBottomY - (lines.length - 1 - idx) * lineStep;
      if (charRevealLimit === Infinity) {
        drawLine(line, anchorX, yPos);
      } else {
        const remaining = charRevealLimit - consumedChars;
        consumedChars += line.length;
        if (remaining <= 0) return;
        const partial = line.slice(0, remaining);
        if (isVertical) {
          const fullW = lineWidths[idx] || 0;
          const lineStartX = anchorX - fullW / 2;
          context.save();
          context.textAlign = 'left';
          drawLine(partial, lineStartX, yPos);
          if (remaining < line.length) {
            const curX = lineStartX + context.measureText(partial).width + 4;
            context.fillStyle = accent.bright;
            context.shadowColor = accent.glow;
            context.shadowBlur = 12;
            context.fillRect(
              curX,
              yPos - titleFontSize * 0.86,
              Math.max(3, titleFontSize * 0.055),
              titleFontSize * 0.82
            );
          }
          context.restore();
        } else {
          drawLine(partial, anchorX, yPos);
          if (remaining < line.length) {
            const curX = anchorX + context.measureText(partial).width + 4;
            context.save();
            context.fillStyle = accent.bright;
            context.shadowColor = accent.glow;
            context.shadowBlur = 12;
            context.fillRect(
              curX,
              yPos - titleFontSize * 0.86,
              Math.max(3, titleFontSize * 0.055),
              titleFontSize * 0.82
            );
            context.restore();
          }
        }
      }
    });

    drawTextVfxOverlays(context, {
      visualStyle,
      strokeHex,
      alphaMul,
      magicStarPhase,
      cometEnabled: state.titleCometEnabled,
      boxLeft,
      boxRight,
      boxTop,
      boxBottom,
      boxCenterY,
      maxLineW,
      lines,
      safeBottomY: safeTitleBottomY,
      lineStep,
      fontSize: titleFontSize,
      accent,
      elapsedSec,
      delaySec,
      animTime,
      isActiveAudio,
      isExporting,
    });

    context.restore();
  }

  function drawFloatingNote(context, cfg) {
    const rawNote = (state.noteText || '').trim();
    if (!rawNote) return;

    const { W, H, isVertical, accent, elapsedSec, animTime, isActiveAudio, isExporting } = cfg;

    const delaySec = Math.max(0, Number(state.noteDelaySec) || 0);
    const exitSec = Math.max(0, Number(state.noteExitSec) || 0);
    const visualStyle = VALID_TEXT_STYLES.includes(state.noteVisualStyle)
      ? state.noteVisualStyle
      : 'classic';

    const noteFontStack = window.DBFontPicker.buildFontStack(state.noteFont);
    const isScriptNote = SCRIPT_FONTS.has(state.noteFont);
    const noteScale = Math.max(0.3, Math.min(4.0, (state.noteSize || 100) / 100));
    const baseNotePx = isVertical ? W * 0.036 : H * 0.034;
    const noteFontSize = Math.max(12, Math.round(baseNotePx * noteScale * (isScriptNote ? 1.18 : 1)));
    const noteWeight = isScriptNote ? 700 : 700;

    context.save();
    context.font = `${noteWeight} ${noteFontSize}px ${noteFontStack}`;
    context.textAlign = 'center';
    context.textBaseline = 'bottom';

    const maxNoteW = W * 0.88;
    const lines = wrapMultilineText(context, rawNote, maxNoteW, 6);
    const totalChars = lines.reduce((sum, l) => sum + l.length, 0);

    const motion = computeTextTimingAndMotion({
      delaySec,
      exitSec,
      introEffect: state.noteIntroEffect || 'none',
      exitEffect: state.noteExitEffect || 'fade',
      elapsedSec,
      animTime,
      isActiveAudio,
      isExporting,
      manualTestStartSec: state.manualNoteTestStartSec,
      clearManualTest: () => {
        state.manualNoteTestStartSec = null;
      },
      fontSize: noteFontSize,
      totalChars,
      glowEnabled: state.noteGlowEnabled,
      glowIntervalSec: state.noteGlowIntervalSec,
    });

    if (!motion.visible) {
      context.restore();
      return;
    }

    const { alphaMul, scaleMul, offsetY, magicStarPhase, charRevealLimit, glowPulse } = motion;

    const lineStep = noteFontSize * 1.24;
    const lineWidths = lines.map((ln) => context.measureText(ln).width);
    const maxLineW = Math.max(40, ...lineWidths);
    const blockH = (lines.length - 1) * lineStep + noteFontSize;

    const bgPadX = state.noteBgEnabled ? Math.max(16, Math.round(noteFontSize * 0.62)) : 0;
    const bgPadY = state.noteBgEnabled ? Math.max(10, Math.round(noteFontSize * 0.36)) : 0;
    const totalBoxW = maxLineW + bgPadX * 2;
    const totalBoxH = blockH + bgPadY * 2;

    // Posicionamiento cartesiano libre X (-100%..100%) e Y (-100%..100%)
    const marginX = Math.round(W * 0.03);
    const marginY = Math.round(H * 0.03);
    const minCenterX = Math.min(W * 0.5, marginX + totalBoxW * 0.5);
    const maxCenterX = Math.max(W * 0.5, W - marginX - totalBoxW * 0.5);
    const minCenterY = Math.min(H * 0.5, marginY + totalBoxH * 0.5);
    const maxCenterY = Math.max(H * 0.5, H - marginY - totalBoxH * 0.5);

    const posXNorm = Math.max(-100, Math.min(100, Number(state.notePosX) || 0)) / 100;
    const posYNorm = Math.max(-100, Math.min(100, Number(state.notePosY) || 0)) / 100;

    const boxCenterX =
      posXNorm === 0
        ? W * 0.5
        : posXNorm < 0
          ? W * 0.5 + posXNorm * (W * 0.5 - minCenterX)
          : W * 0.5 + posXNorm * (maxCenterX - W * 0.5);

    const boxCenterY =
      posYNorm === 0
        ? H * 0.5
        : posYNorm < 0
          ? H * 0.5 + posYNorm * (H * 0.5 - minCenterY)
          : H * 0.5 + posYNorm * (maxCenterY - H * 0.5);

    const boxLeft = boxCenterX - maxLineW * 0.5;
    const boxRight = boxCenterX + maxLineW * 0.5;
    const boxBottom = boxCenterY + blockH * 0.5;
    const boxTop = boxBottom - blockH;

    const fillHex = normalizeHexColor(
      state.noteFillColor,
      visualStyle === 'gold3d' ? '#111114' : '#ffffff'
    );
    const strokeHex = normalizeHexColor(state.noteStrokeColor, '#000000');
    const strokeSetting = Math.max(0, Math.min(24, Number(state.noteStrokeWidth) || 0));

    context.globalAlpha *= alphaMul;
    context.translate(boxCenterX, boxCenterY + offsetY);
    context.scale(scaleMul, scaleMul);
    context.translate(-boxCenterX, -boxCenterY);

    // Etiqueta / píldora translúcida opcional detrás de la nota o URL
    if (state.noteBgEnabled) {
      const bgHex = normalizeHexColor(state.noteBgColor, '#0f172a');
      const pillX = boxLeft - bgPadX;
      const pillY = boxTop - bgPadY - noteFontSize * 0.08;
      const pillW = totalBoxW;
      const pillH = totalBoxH + noteFontSize * 0.16;
      const pillRadius = Math.min(pillH * 0.5, Math.max(12, noteFontSize * 0.42));

      context.save();
      context.fillStyle = hexToRgba(bgHex, 0.74);
      context.strokeStyle = hexToRgba(mixHexColors(bgHex, '#ffffff', 0.45), 0.58);
      context.lineWidth = Math.max(1.5, noteFontSize * 0.045);
      context.shadowColor = glowPulse > 0.01 ? accent.glow : 'rgba(0, 0, 0, 0.55)';
      context.shadowBlur = glowPulse > 0.01 ? 18 + glowPulse * 24 : 18;
      context.shadowOffsetY = 4;
      drawRoundedRect(context, pillX, pillY, pillW, pillH, pillRadius);
      context.fill();
      context.stroke();
      context.restore();
    }

    context.font = `${noteWeight} ${noteFontSize}px ${noteFontStack}`;
    context.textAlign = 'center';
    context.textBaseline = 'bottom';

    const drawLine = (text, tx, ty) =>
      drawStyledMetallicOrClassicLine(context, {
        text,
        tx,
        ty,
        fontSize: noteFontSize,
        visualStyle,
        fillHex,
        strokeHex,
        strokeSetting,
        glowPulse,
        accent,
        animTime,
        boxLeft,
        maxLineW,
      });

    let consumedChars = 0;
    lines.forEach((line, idx) => {
      const yPos = boxBottom - (lines.length - 1 - idx) * lineStep;
      if (charRevealLimit === Infinity) {
        drawLine(line, boxCenterX, yPos);
      } else {
        const remaining = charRevealLimit - consumedChars;
        consumedChars += line.length;
        if (remaining <= 0) return;
        const partial = line.slice(0, remaining);
        const fullW = lineWidths[idx] || 0;
        const lineStartX = boxCenterX - fullW / 2;
        context.save();
        context.textAlign = 'left';
        drawLine(partial, lineStartX, yPos);
        if (remaining < line.length) {
          const curX = lineStartX + context.measureText(partial).width + 3;
          context.fillStyle = accent.bright;
          context.shadowColor = accent.glow;
          context.shadowBlur = 10;
          context.fillRect(
            curX,
            yPos - noteFontSize * 0.86,
            Math.max(2.5, noteFontSize * 0.055),
            noteFontSize * 0.82
          );
        }
        context.restore();
      }
    });

    drawTextVfxOverlays(context, {
      visualStyle,
      strokeHex,
      alphaMul,
      magicStarPhase,
      cometEnabled: state.noteCometEnabled,
      boxLeft,
      boxRight,
      boxTop,
      boxBottom,
      boxCenterY,
      maxLineW,
      lines,
      safeBottomY: boxBottom,
      lineStep,
      fontSize: noteFontSize,
      accent,
      elapsedSec,
      delaySec,
      animTime,
      isActiveAudio,
      isExporting,
    });

    context.restore();
  }

  function computeBadgeLayout(context, cfg) {
    const {
      W,
      H,
      isVertical,
      vizX,
      vizWidth,
      vizBaselineY,
      vizMaxH,
      padX,
      channelText,
      channelSubtitle,
    } = cfg;

    const channelFontStack = window.DBFontPicker.buildFontStack(state.channelFont);
    const isScriptChannel = SCRIPT_FONTS.has(state.channelFont);
    const sizeScale = (state.channelSize || 100) / 100;
    const basePx = isVertical ? W * 0.032 : H * 0.028;
    const fontSize = Math.round(basePx * sizeScale * (isScriptChannel ? 1.24 : 1));
    const subSize = Math.max(10, Math.round(basePx * sizeScale * 0.56));
    const hasLogo = Boolean(state.logoImage);
    const avatarSize = Math.round(basePx * sizeScale * 1.95);
    const padInnerX = Math.round(basePx * sizeScale * 0.8);
    const padInnerY = Math.round(basePx * sizeScale * 0.48);

    context.save();
    context.font = `700 ${fontSize}px ${channelFontStack}`;
    const mainTextW = context.measureText(channelText).width;
    context.font = `600 ${subSize}px "Montserrat", "Plus Jakarta Sans", sans-serif`;
    const subTextW = context.measureText(channelSubtitle).width;
    context.restore();

    const contentTextW = Math.max(mainTextW, subTextW);
    const pillH = Math.max(avatarSize + padInnerY * 1.2, fontSize + subSize + padInnerY * 2.15);
    const circleDiameter = hasLogo ? avatarSize : Math.round(basePx * sizeScale * 1.45);
    const gapAfterCircle = Math.round(basePx * sizeScale * 0.55);
    const pillW = padInnerX * 2 + circleDiameter + gapAfterCircle + contentTextW;

    const minX = Math.round(W * 0.02);
    const maxX = Math.max(minX, W - pillW - minX);
    const rawDefaultPillX = isVertical ? W - padX - pillW : vizX + vizWidth - pillW;
    const defaultPillX =
      pillW > W - minX * 2
        ? Math.round((W - pillW) / 2)
        : Math.max(minX, Math.min(maxX, rawDefaultPillX));
    // En 16:9 reservamos espacio limpio justo debajo de la insignia y encima de las ondas
    // cuando el CTA sale debajo, para que baje sin tapar ni la insignia ni el visualizador
    const ctaClearance =
      !isVertical && state.ctaEnabled && !state.likeSubAboveBadge
        ? Math.round(Math.min(pillH, H * 0.14) * 0.96)
        : 0;
    const desiredPillY = isVertical
      ? H * 0.065
      : vizBaselineY - vizMaxH - pillH - H * 0.025 - ctaClearance;
    const minY = Math.round(H * 0.02);
    const maxY = Math.max(minY, H - pillH - minY);
    const defaultPillY = Math.max(
      minY,
      Math.min(maxY, isVertical ? desiredPillY : Math.max(H * 0.06, desiredPillY))
    );

    // Posicionamiento cartesiano X/Y (-100%..100%) manteniendo 0%/0% en la posición base exacta
    const posX = Math.max(-100, Math.min(100, Number(state.badgePosX) || 0));
    const pillX =
      posX === 0
        ? defaultPillX
        : posX < 0
          ? defaultPillX + (posX / 100) * (defaultPillX - minX)
          : defaultPillX + (posX / 100) * (maxX - defaultPillX);

    const posY = Math.max(-100, Math.min(100, Number(state.badgePosY) || 0));
    const pillY =
      posY === 0
        ? defaultPillY
        : posY < 0
          ? defaultPillY + (posY / 100) * (defaultPillY - minY)
          : defaultPillY + (posY / 100) * (maxY - defaultPillY);

    return {
      channelFontStack,
      basePx,
      sizeScale,
      fontSize,
      subSize,
      subTextW,
      hasLogo,
      padInnerX,
      pillH,
      pillW,
      pillX,
      pillY,
      circleDiameter,
      gapAfterCircle,
    };
  }

  function drawChannelBadge(context, cfg) {
    const {
      channelFontStack,
      basePx,
      sizeScale = 1,
      fontSize,
      subSize,
      subTextW,
      hasLogo,
      padInnerX,
      pillH,
      pillW,
      pillX,
      pillY,
      circleDiameter,
      gapAfterCircle,
      channelText,
      channelSubtitle,
      accent,
      bassEnergy,
      animTime,
    } = cfg;

    context.save();

    // Cápsula glassmorphic oscura + borde de acento reactivo
    context.save();
    context.fillStyle = 'rgba(12, 10, 9, 0.74)';
    context.strokeStyle = accent.border;
    context.lineWidth = Math.max(1.5, basePx * 0.065 * Math.min(sizeScale, 2.5));
    context.shadowColor = accent.glow;
    context.shadowBlur = 10 + bassEnergy * 16;
    drawRoundedRect(context, pillX, pillY, pillW, pillH, pillH / 2);
    context.fill();
    context.stroke();
    context.restore();

    const centerY = pillY + pillH / 2;
    const circleRadius = circleDiameter / 2;
    const cx = pillX + padInnerX + circleRadius;
    const textStartX = pillX + padInnerX + circleDiameter + gapAfterCircle;

    // 1) Interior del círculo (Logotipo cargado o emblema musical ♪)
    if (hasLogo && state.logoImage) {
      context.save();
      context.beginPath();
      context.arc(cx, centerY, circleRadius, 0, Math.PI * 2);
      context.closePath();
      context.clip();
      const img = state.logoImage;
      const scale = Math.max(circleDiameter / img.width, circleDiameter / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      context.drawImage(img, cx - dw / 2, centerY - dh / 2, dw, dh);
      context.restore();
    } else {
      context.save();
      const emblemGrad = context.createLinearGradient(
        cx - circleRadius,
        centerY - circleRadius,
        cx + circleRadius,
        centerY + circleRadius
      );
      emblemGrad.addColorStop(0, accent.bright);
      emblemGrad.addColorStop(1, accent.deep);
      context.fillStyle = emblemGrad;
      context.beginPath();
      context.arc(cx, centerY, circleRadius, 0, Math.PI * 2);
      context.fill();

      context.fillStyle = '#0c0a09';
      context.font = `800 ${Math.round(circleRadius * 1.15)}px "Montserrat", sans-serif`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText('♪', cx, centerY + 1);
      context.restore();
    }

    // 2) Borde circular base + ANIMACIÓN DE HAZ DE LUZ GIRATORIO (Border Beam / Light Sweep)
    context.save();
    context.strokeStyle = accent.border;
    context.lineWidth = Math.max(1.8, circleRadius * 0.08);
    context.beginPath();
    context.arc(cx, centerY, circleRadius + 1, 0, Math.PI * 2);
    context.stroke();

    // Ciclo periódico de 3.2 segundos: el haz de luz recorre los 360° suavemente con brillo intenso
    const beamCycle = 3.2;
    const beamPhase = (animTime % beamCycle) / beamCycle; // 0..1
    const beamActiveWindow = 0.72; // 72% del ciclo recorriendo, 28% pausa suave
    if (beamPhase < beamActiveWindow) {
      const p = easeInOutQuad(beamPhase / beamActiveWindow);
      const headAngle = -Math.PI / 2 + p * Math.PI * 2;
      const arcSpan = Math.PI * 0.58;
      const beamAlpha = Math.sin((beamPhase / beamActiveWindow) * Math.PI); // Entrada y salida suave

      // Estela brillante dividida en segmentos para degradado perfecto a lo largo del arco
      const segments = 12;
      for (let s = 0; s < segments; s++) {
        const segT0 = s / segments;
        const segT1 = (s + 1) / segments;
        const a0 = headAngle - arcSpan * (1 - segT0);
        const a1 = headAngle - arcSpan * (1 - segT1);

        context.save();
        context.strokeStyle = segT1 > 0.78 ? '#ffffff' : accent.bright;
        context.globalAlpha *= beamAlpha * Math.pow(segT1, 1.7);
        context.lineWidth = Math.max(2.6, circleRadius * 0.13) * (0.55 + segT1 * 0.65);
        context.lineCap = 'round';
        context.shadowColor = segT1 > 0.75 ? '#ffffff' : accent.glow;
        context.shadowBlur = 12 + segT1 * 14;
        context.beginPath();
        context.arc(cx, centerY, circleRadius + 1.2, a0, a1);
        context.stroke();
        context.restore();
      }

      // Punto luminoso líder (spark)
      const tipX = cx + Math.cos(headAngle) * (circleRadius + 1.2);
      const tipY = centerY + Math.sin(headAngle) * (circleRadius + 1.2);
      context.save();
      context.globalAlpha *= beamAlpha;
      context.fillStyle = '#ffffff';
      context.shadowColor = accent.glow;
      context.shadowBlur = 16;
      context.beginPath();
      context.arc(tipX, tipY, Math.max(2.2, circleRadius * 0.11), 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    context.restore();

    // 3) Nombre del canal (RESPETA EXACTAMENTE MAYÚSCULAS Y MINÚSCULAS, ej. "dB del Alma")
    context.textAlign = 'left';
    context.textBaseline = 'middle';
    context.fillStyle = '#ffffff';
    context.font = `700 ${fontSize}px ${channelFontStack}`;
    context.shadowColor = 'rgba(0, 0, 0, 0.7)';
    context.shadowBlur = 10;
    context.fillText(channelText, textStartX, centerY - subSize * 0.42);

    // 4) Subtítulo ("Canal Oficial") con DESTELLO / SHIMMER LUMINOSO PERIÓDICO
    const subY = centerY + Math.max(fontSize * 0.5, subSize * 0.92);
    context.save();
    context.font = `600 ${subSize}px "Montserrat", "Plus Jakarta Sans", sans-serif`;

    // Ciclo de destello cada 3.6 segundos
    const shimmerCycle = 3.6;
    const shimmerPhase = (animTime % shimmerCycle) / shimmerCycle;
    const shimmerWindow = 0.42;

    if (shimmerPhase < shimmerWindow && subTextW > 4) {
      const sp = shimmerPhase / shimmerWindow; // 0..1
      const sweepX = textStartX - subTextW * 0.35 + sp * (subTextW * 1.7);
      const bandHalf = Math.max(24, subTextW * 0.28);

      const shimmerGrad = context.createLinearGradient(
        sweepX - bandHalf,
        subY,
        sweepX + bandHalf,
        subY
      );
      shimmerGrad.addColorStop(0, accent.primary);
      shimmerGrad.addColorStop(0.35, accent.bright);
      shimmerGrad.addColorStop(0.5, '#ffffff');
      shimmerGrad.addColorStop(0.65, accent.bright);
      shimmerGrad.addColorStop(1, accent.primary);

      context.fillStyle = shimmerGrad;
      context.shadowColor = '#ffffff';
      context.shadowBlur = 8 + Math.sin(sp * Math.PI) * 14;
      context.fillText(channelSubtitle, textStartX, subY);
    } else {
      context.fillStyle = accent.primary;
      context.shadowColor = accent.glow;
      context.shadowBlur = 6;
      context.fillText(channelSubtitle, textStartX, subY);
    }
    context.restore();

    context.restore();
  }

  function drawShortsSafeZoneOverlay(context, W, H) {
    context.save();
    const bottomSafeY = H * 0.78;
    const rightSafeX = W * 0.86;

    context.fillStyle = 'rgba(239, 68, 68, 0.14)';
    context.fillRect(0, bottomSafeY, W, H - bottomSafeY);
    context.fillRect(rightSafeX, H * 0.45, W - rightSafeX, bottomSafeY - H * 0.45);

    context.setLineDash([12, 8]);
    context.strokeStyle = 'rgba(252, 165, 165, 0.75)';
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(0, bottomSafeY);
    context.lineTo(W, bottomSafeY);
    context.stroke();

    context.fillStyle = 'rgba(254, 226, 226, 0.9)';
    context.font = `700 ${Math.round(W * 0.026)}px "Montserrat", sans-serif`;
    context.textAlign = 'center';
    context.fillText(
      'Zona de botones YouTube Shorts / TikTok (esta guía NO sale en el video)',
      W / 2,
      bottomSafeY + H * 0.045
    );
    context.restore();
  }

  // =========================================================================
  // BUCLE DE RENDERIZADO EN REPOSO / VISTA PREVIA
  // =========================================================================
  function startRenderLoop() {
    let lastTs = performance.now();
    let lastWaveformTick = 0;

    function tick(now) {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      idleTime += dt;

      if (!state.isExporting) {
        const selectedDur = getSelectedDuration();
        if (state.isPreviewing && audioCtx) {
          const elapsed = Math.max(0, playbackStartOffset + (audioCtx.currentTime - playbackStartedAt));
          state.previewOffsetSec = Math.min(elapsed, activeTrimDuration);
          updateScrubberUI(state.previewOffsetSec, activeTrimDuration);
          renderFrame(state.previewOffsetSec, activeTrimDuration, false);

          if (now - lastWaveformTick > 140) {
            drawWaveformPreview();
            lastWaveformTick = now;
          }

          if (elapsed >= activeTrimDuration) {
            if (state.loopPreview && !state.isExporting) {
              startPreview(0);
            } else {
              stopPlayback(true);
            }
          }
        } else {
          renderFrame(state.previewOffsetSec, selectedDur, false);
        }
      }

      rafId = requestAnimationFrame(tick);
    }

    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(tick);
  }

  // =========================================================================
  // VISTA PREVIA EN VIVO + SEEK INTERACTIVO (SCRUBBER / -5s / +5s)
  // =========================================================================
  function setPlaybackStatus(text, mode) {
    els.playbackStatusText.textContent = text;
    els.liveDot.className = 'live-dot';
    if (mode === 'playing') els.liveDot.classList.add('playing');
    if (mode === 'recording') els.liveDot.classList.add('recording');
  }

  async function startPreview(fromOffsetSec) {
    if (!state.audioBuffer || state.isExporting) return;

    const totalDur = getSelectedDuration();
    let startOffset =
      typeof fromOffsetSec === 'number' ? fromOffsetSec : state.previewOffsetSec;
    if (startOffset >= totalDur - 0.15 || startOffset < 0) {
      startOffset = 0;
    }

    stopPlayback(false);

    const ac = await ensureAudioContext();
    activeTrimDuration = totalDur;
    const remaining = Math.max(0.1, totalDur - startOffset);

    const source = ac.createBufferSource();
    source.buffer = state.audioBuffer;

    const analyser = createReactiveAnalyser(ac);
    const gainNode = ac.createGain();
    const now = ac.currentTime;
    const introDur =
      state.introEffect === 'none' ? 0 : Math.min(state.introDuration, totalDur * 0.5);
    const outroDur =
      state.outroEffect === 'none' ? 0 : Math.min(state.outroDuration, totalDur * 0.5);

    // Calcular ganancia inicial respetando si estamos en medio del Intro o del Outro
    const initialGain =
      introDur > 0 && startOffset < introDur * 0.65
        ? Math.max(0.01, startOffset / (introDur * 0.65))
        : 1;
    gainNode.gain.setValueAtTime(initialGain, now);
    if (introDur > 0 && startOffset < introDur * 0.65) {
      gainNode.gain.linearRampToValueAtTime(1, now + (introDur * 0.65 - startOffset));
    }
    const timeToOutro = totalDur - outroDur - startOffset;
    if (outroDur > 0) {
      if (timeToOutro > 0) {
        gainNode.gain.setValueAtTime(1, now + timeToOutro);
        gainNode.gain.linearRampToValueAtTime(0.001, now + remaining);
      } else {
        gainNode.gain.linearRampToValueAtTime(0.001, now + remaining);
      }
    }

    source.connect(analyser);
    analyser.connect(gainNode);
    gainNode.connect(ac.destination);

    activeSource = source;
    activeAnalyser = analyser;
    activeFreqData = new Uint8Array(analyser.frequencyBinCount);
    activeTimeData = new Uint8Array(analyser.fftSize);
    playbackStartedAt = now;
    playbackStartOffset = startOffset;
    state.previewOffsetSec = startOffset;
    state.isPreviewing = true;

    source.start(now, state.trimStart + startOffset, remaining);
    source.onended = () => {
      if (state.isPreviewing && !state.isExporting && activeSource === source) {
        if (state.loopPreview) {
          startPreview(0);
        } else {
          stopPlayback(true);
        }
      }
    };

    els.previewBtnIcon.textContent = '⏹';
    els.previewBtnText.textContent = 'Detener Vista Previa';
    setPlaybackStatus('Reproduciendo vista previa en vivo...', 'playing');
  }

  function stopPlayback(resetOffsetToZero = false) {
    if (activeSource) {
      try {
        activeSource.onended = null;
        activeSource.stop();
        activeSource.disconnect();
      } catch {
        // Ya detenido
      }
      activeSource = null;
    }
    activeAnalyser = null;
    activeFreqData = null;
    activeTimeData = null;
    state.isPreviewing = false;

    if (resetOffsetToZero) {
      state.previewOffsetSec = 0;
    }

    els.previewBtnIcon.textContent = '▶';
    els.previewBtnText.textContent = 'Vista Previa';
    updateScrubberUI(state.previewOffsetSec, getSelectedDuration());
    drawWaveformPreview();

    if (!state.isExporting) {
      setPlaybackStatus(
        state.audioBuffer
          ? 'Listo — Pulsa "Vista Previa" o mueve la barra para probar'
          : 'Listo — Carga un audio para reproducir o exportar',
        'idle'
      );
    }
  }

  function seekPreviewTo(targetOffsetSec) {
    if (!state.audioBuffer || state.isExporting) return;
    const totalDur = getSelectedDuration();
    const clamped = Math.max(0, Math.min(totalDur, targetOffsetSec));
    state.previewOffsetSec = clamped;
    updateScrubberUI(clamped, totalDur);
    drawWaveformPreview();

    if (state.isPreviewing) {
      startPreview(clamped);
    }
  }

  // =========================================================================
  // PERSISTENCIA DE PROYECTOS (FIREBASE NUBE + INDEXEDDB CACHÉ + .JSON)
  // =========================================================================
  function setCloudSyncProgress(percent, message) {
    if (!els.cloudSyncPanel) return;
    if (percent === null) {
      els.cloudSyncPanel.classList.add('hidden');
      return;
    }
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    els.cloudSyncPanel.classList.remove('hidden');
    els.cloudSyncFill.style.width = `${clamped}%`;
    els.cloudSyncPercent.textContent = `${clamped}%`;
    els.cloudSyncStatus.textContent = message;
  }

  function renderCloudAuthUI(authState) {
    const user = authState && authState.user ? authState.user : null;
    const unauthorized = authState && authState.unauthorizedEmail ? authState.unauthorizedEmail : null;
    state.cloudUser = user;

    if (els.btnCloudSignIn && els.cloudUserChip) {
      if (user) {
        els.btnCloudSignIn.classList.add('hidden');
        els.cloudUserChip.classList.remove('hidden');
        const label = user.displayName || (user.email ? user.email.split('@')[0] : 'Nube activa');
        els.cloudUserLabel.textContent = label;
        els.cloudUserChip.title = `Sesión en la nube: ${user.email || label}`;
        if (user.photoURL && els.cloudUserAvatar) {
          els.cloudUserAvatar.src = user.photoURL;
          els.cloudUserAvatar.classList.remove('hidden');
        } else if (els.cloudUserAvatar) {
          els.cloudUserAvatar.classList.add('hidden');
        }
      } else {
        els.btnCloudSignIn.classList.remove('hidden');
        els.cloudUserChip.classList.add('hidden');
      }
    }

    if (els.projectsModalSub) {
      els.projectsModalSub.textContent = user
        ? `Sincronizados en la nube (${user.email}) + caché local sin conexión (IndexedDB)`
        : 'Guardados localmente en este navegador (inicia sesión con ☁️ Google arriba para sincronizarlos en la nube)';
    }

    if (els.songListModalSub) {
      els.songListModalSub.textContent = user
        ? `Repertorio sincronizado en Firebase (${user.email}) + caché local sin conexión`
        : 'Repertorio guardado localmente en este navegador (inicia sesión con ☁️ Google para sincronizar en la nube)';
    }

    if (unauthorized) {
      showAlert(
        `La cuenta "${unauthorized}" no está autorizada para la nube de dB del Alma. Usa una cuenta familiar autorizada.`,
        'error'
      );
    }

    // Suscripción en tiempo real a Firestore para reflejar cambios al instante desde cualquier equipo
    if (unsubscribeCloudProjects) {
      unsubscribeCloudProjects();
      unsubscribeCloudProjects = null;
    }
    if (unsubscribeCloudSongList) {
      unsubscribeCloudSongList();
      unsubscribeCloudSongList = null;
    }

    if (user && window.DBVideoCloud && typeof window.DBVideoCloud.subscribeToProjects === 'function') {
      unsubscribeCloudProjects = window.DBVideoCloud.subscribeToProjects(
        async (cloudRows) => {
          cachedCloudProjectsLive = cloudRows;
          await syncProjectsViewFromLiveCache();
        },
        (err) => {
          console.warn('Error en suscripción en tiempo real de Firestore:', err);
          if (String(err?.message || '').toLowerCase().includes('permission')) {
            showAlert(
              'Firestore bloqueó el acceso a "video_projects" (Missing or insufficient permissions). Publica las reglas actualizadas de firestore.rules en Firebase Console → db-mcloud → Firestore Database → Reglas.',
              'error'
            );
          }
          refreshProjectsCount();
        }
      );

      if (typeof window.DBVideoCloud.subscribeToSongList === 'function') {
        unsubscribeCloudSongList = window.DBVideoCloud.subscribeToSongList(
          async (cloudSongRows) => {
            if (cloudSongRows === null) {
              // Primer uso en la nube: si hay canciones locales previas, subirlas automáticamente
              if (songListItems.length > 0) {
                window.DBVideoCloud.saveSongList(songListItems).catch((syncErr) => {
                  console.warn('No se pudo subir la lista local inicial a Firebase:', syncErr);
                });
              }
              return;
            }
            songListItems = cloudSongRows;
            await window.DBVideoProjects.saveSongListCache(songListItems).catch(() => {});
            updateSongListPendingBadge();
            if (els.songListModal && !els.songListModal.classList.contains('hidden')) {
              renderSongListModal();
            }
          },
          (err) => {
            console.warn('Error en suscripción de Lista de Canciones en Firestore:', err);
          }
        );
      }
    } else {
      cachedCloudProjectsLive = [];
      refreshProjectsCount();
    }
  }

  async function syncProjectsViewFromLiveCache() {
    const localRows = await window.DBVideoProjects.listProjects().catch(() => []);
    const byId = new Map();
    cachedCloudProjectsLive.forEach((row) => {
      byId.set(row.id, { ...row, source: 'cloud' });
    });
    localRows.forEach((row) => {
      if (!byId.has(row.id)) {
        byId.set(row.id, { ...row, source: 'local' });
      }
    });
    const merged = Array.from(byId.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    els.projectsCountBadge.textContent = String(merged.length);
    cachedProjectsForModal = merged;
    if (els.projectsModal && !els.projectsModal.classList.contains('hidden')) {
      renderProjectsModalList();
    }
  }

  function initCloudIntegration() {
    const attach = () => {
      const cloud = window.DBVideoCloud;
      if (!cloud) return;
      cloud.onAuthChange((authState) => {
        renderCloudAuthUI(authState);
      });
    };

    if (window.DBVideoCloud) {
      attach();
    } else {
      window.addEventListener('db-video-cloud-ready', attach, { once: true });
    }
  }

  function captureCanvasThumbnail(maxWidth = 320, quality = 0.72) {
    try {
      const thumbCanvas = document.createElement('canvas');
      const ratio = els.canvas.width / Math.max(1, els.canvas.height);
      thumbCanvas.width = maxWidth;
      thumbCanvas.height = Math.max(1, Math.round(maxWidth / ratio));
      const tCtx = thumbCanvas.getContext('2d');
      tCtx.drawImage(els.canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
      return thumbCanvas.toDataURL('image/jpeg', quality);
    } catch {
      return '';
    }
  }

  function captureCloudThumbnail() {
    // Miniatura ligera en Base64 para lista rápida en Firestore (~8-18 KB)
    return captureCanvasThumbnail(220, 0.55);
  }

  function collectSettingsSnapshot() {
    return {
      format: state.format,
      quality: state.quality,
      showSafeZoneGuide: state.showSafeZoneGuide,
      trimStart: state.trimStart,
      trimEnd: state.trimEnd,
      bgPosX: state.bgPosX,
      bgPosY: state.bgPosY,
      bgZoom: state.bgZoom,
      kenBurns: state.kenBurns,
      visualizerStyle: state.visualizerStyle,
      waveScale: state.waveScale,
      wavePosY16x9: state.wavePosY16x9,
      wavePosY9x16: state.wavePosY9x16,
      accentKey: state.accentKey,
      customAccentHex: state.customAccentHex,
      dualColorTop: state.dualColorTop,
      dualColorBottom: state.dualColorBottom,
      songTitle: state.songTitle,
      titleEyebrow: state.titleEyebrow,
      titleFont: state.titleFont,
      titleSize: state.titleSize,
      titlePosX: state.titlePosX,
      titlePosY: state.titlePosY,
      titleVisualStyle: state.titleVisualStyle,
      titleFillColor: state.titleFillColor,
      titleStrokeColor: state.titleStrokeColor,
      titleStrokeWidth: state.titleStrokeWidth,
      titleDelaySec: state.titleDelaySec,
      titleExitSec: state.titleExitSec,
      titleIntroEffect: state.titleIntroEffect,
      titleExitEffect: state.titleExitEffect,
      titleCometEnabled: state.titleCometEnabled,
      titleGlowEnabled: state.titleGlowEnabled,
      titleGlowIntervalSec: state.titleGlowIntervalSec,
      noteText: state.noteText,
      noteFont: state.noteFont,
      noteSize: state.noteSize,
      notePosX: state.notePosX,
      notePosY: state.notePosY,
      noteVisualStyle: state.noteVisualStyle,
      noteFillColor: state.noteFillColor,
      noteStrokeColor: state.noteStrokeColor,
      noteStrokeWidth: state.noteStrokeWidth,
      noteBgEnabled: state.noteBgEnabled,
      noteBgColor: state.noteBgColor,
      noteDelaySec: state.noteDelaySec,
      noteExitSec: state.noteExitSec,
      noteIntroEffect: state.noteIntroEffect,
      noteExitEffect: state.noteExitEffect,
      noteCometEnabled: state.noteCometEnabled,
      noteGlowEnabled: state.noteGlowEnabled,
      noteGlowIntervalSec: state.noteGlowIntervalSec,
      loopPreview: state.loopPreview,
      channelName: state.channelName,
      channelSubtitle: state.channelSubtitle,
      channelFont: state.channelFont,
      channelSize: state.channelSize,
      badgePosX: state.badgePosX,
      badgePosY: state.badgePosY,
      introEffect: state.introEffect,
      introDuration: state.introDuration,
      outroEffect: state.outroEffect,
      outroDuration: state.outroDuration,
      ctaEnabled: state.ctaEnabled,
      likeSubAboveBadge: state.likeSubAboveBadge,
      likeSubEvery5Min: state.likeSubEvery5Min,
      ctaStyle: state.ctaStyle,
      ctaLang: state.ctaLang,
      attrTitle: state.attrTitle,
      attrTitleCustom: state.attrTitleCustom,
      attrArtist: state.attrArtist,
      attrWriters: state.attrWriters,
      attrAlbum: state.attrAlbum,
      attrComment: state.attrComment,
    };
  }

  async function fetchMergedProjectsList() {
    const localRows = await window.DBVideoProjects.listProjects().catch(() => []);
    let cloudRows = [];
    let cloudError = null;

    if (window.DBVideoCloud && state.cloudUser) {
      try {
        cloudRows = await window.DBVideoCloud.listProjects();
      } catch (err) {
        console.warn('No se pudieron listar proyectos de Firestore, usando caché local:', err);
        cloudError = err;
      }
    }

    const byId = new Map();
    cloudRows.forEach((row) => {
      byId.set(row.id, { ...row, source: 'cloud' });
    });

    localRows.forEach((row) => {
      if (!byId.has(row.id)) {
        byId.set(row.id, { ...row, source: 'local' });
      }
    });

    const merged = Array.from(byId.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    return { projects: merged, cloudError };
  }

  async function refreshProjectsCount() {
    try {
      const { projects } = await fetchMergedProjectsList();
      els.projectsCountBadge.textContent = String(projects.length);
    } catch {
      els.projectsCountBadge.textContent = '0';
    }
  }

  function syncCtaSubControls() {
    const disabled = !state.ctaEnabled;
    if (els.ctaAboveBadgeToggle) {
      els.ctaAboveBadgeToggle.disabled = disabled;
    }
    if (els.ctaAboveBadgeRow) {
      els.ctaAboveBadgeRow.classList.toggle('is-disabled', disabled);
    }
    if (els.ctaRepeat5MinToggle) {
      els.ctaRepeat5MinToggle.disabled = disabled;
    }
    if (els.ctaRepeat5MinRow) {
      els.ctaRepeat5MinRow.classList.toggle('is-disabled', disabled);
    }
  }

  function estimateProjectTotalBytes() {
    const audioBytes = state.audioBlob ? state.audioBlob.size : 0;
    const bgBytes = state.bgImageBlob ? state.bgImageBlob.size : 0;
    const logoBytes = state.logoImageBlob ? state.logoImageBlob.size : 0;
    return audioBytes + bgBytes + logoBytes;
  }

  async function pickLocalFileHandle(suggestedName, description, mimeType, extension) {
    if (typeof window.showSaveFilePicker !== 'function') return null;
    try {
      return await window.showSaveFilePicker({
        suggestedName,
        types: [
          {
            description,
            accept: { [mimeType]: [extension] },
          },
        ],
      });
    } catch (err) {
      if (err && err.name !== 'AbortError') {
        console.warn('File System Access API no disponible en este instante, usando descarga directa:', err);
      }
      return null;
    }
  }

  async function saveBlobLocallyToPC(blob, filename, preselectedHandle = null, pickerMeta = null) {
    let handle = preselectedHandle;
    if (!handle && pickerMeta && typeof window.showSaveFilePicker === 'function') {
      handle = await pickLocalFileHandle(
        filename,
        pickerMeta.description,
        pickerMeta.mimeType,
        pickerMeta.extension
      );
    }

    if (handle) {
      let writable = null;
      try {
        writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        writable = null;
        return { method: 'fsa', fileName: handle.name || filename };
      } catch (writeErr) {
        if (writable) {
          await writable.abort().catch(() => {});
        }
        console.warn('No se pudo escribir con File System Access API, usando descarga directa:', writeErr);
      }
    }

    triggerBlobDownload(blob, filename);
    return { method: 'download', fileName: filename };
  }

  async function createTempOpfsStream(tempName) {
    if (!navigator.storage || typeof navigator.storage.getDirectory !== 'function') {
      return null;
    }
    try {
      const root = await navigator.storage.getDirectory();
      const fileHandle = await root.getFileHandle(tempName, { create: true });
      const writable = await fileHandle.createWritable();
      return {
        root,
        tempName,
        fileHandle,
        writable,
        async cleanup() {
          try {
            await root.removeEntry(tempName);
          } catch {
            // Ya eliminado
          }
        },
      };
    } catch (err) {
      console.warn('OPFS no disponible para búfer en disco, usando memoria estándar:', err);
      return null;
    }
  }

  async function buildProjectJsonBlob(cleanName, localThumb, settingsSnapshot) {
    const [audioDataUrl, bgImageDataUrl, logoImageDataUrl] = await Promise.all([
      window.DBVideoProjects.blobToDataUrl(state.audioBlob),
      window.DBVideoProjects.blobToDataUrl(state.bgImageBlob),
      window.DBVideoProjects.blobToDataUrl(state.logoImageBlob),
    ]);

    const jsonParts = [
      '{"app":"dBdelAlma-VideoStudio","version":2,"exportedAt":',
      JSON.stringify(new Date().toISOString()),
      ',"name":',
      JSON.stringify(cleanName || 'Proyecto dB del Alma'),
      ',"thumbnailDataUrl":',
      JSON.stringify(localThumb || ''),
      ',"settings":',
      JSON.stringify(settingsSnapshot || collectSettingsSnapshot()),
      ',"media":{"audioFileName":',
      JSON.stringify(state.audioFileName || ''),
      ',"audioDataUrl":',
      JSON.stringify(audioDataUrl || ''),
      ',"bgImageName":',
      JSON.stringify(state.bgImageName || ''),
      ',"bgImageDataUrl":',
      JSON.stringify(bgImageDataUrl || ''),
      ',"logoImageName":',
      JSON.stringify(state.logoImageName || ''),
      ',"logoImageDataUrl":',
      JSON.stringify(logoImageDataUrl || ''),
      '}}',
    ];

    const jsonBlob = new Blob(jsonParts, { type: 'application/json' });
    const filename = `${sanitizeBaseName(cleanName || state.songTitle)}_proyecto.json`;
    return { jsonBlob, filename };
  }

  function normalizeProjectName(name) {
    return (name || '').trim().replace(/\s+/g, ' ').toLowerCase();
  }

  async function handleSaveProject(forceNew = false) {
    if (state.isCloudSyncing) return;

    state.isCloudSyncing = true;
    els.btnSaveProject.disabled = true;
    els.btnSaveAsNewProject.disabled = true;

    try {
      const now = Date.now();
      const cleanName =
        (state.songTitle || '').trim().replace(/\s+/g, ' ') || 'Proyecto sin título';
      const normalizedTarget = normalizeProjectName(cleanName);
      const settingsSnapshot = collectSettingsSnapshot();
      const localThumb = captureCanvasThumbnail(320, 0.72);
      const cloudThumb = captureCloudThumbnail();
      const projectTotalBytes = estimateProjectTotalBytes();
      const isHeavyProject = projectTotalBytes > LOCAL_SAVE_THRESHOLD_BYTES;
      const heavyMB = (projectTotalBytes / (1024 * 1024)).toFixed(1);

      // Si el proyecto supera 30 MB, solicitar ubicación local en PC mientras el gesto del clic está activo
      let preselectedBackupHandle = null;
      const expectedBackupName = `${sanitizeBaseName(cleanName)}_proyecto.json`;
      if (isHeavyProject) {
        showAlert(
          `El proyecto pesa ${heavyMB} MB (> 30 MB). Elige dónde guardar la copia completa local en tu PC (o cancela para descarga automática)...`,
          'info'
        );
        preselectedBackupHandle = await pickLocalFileHandle(
          expectedBackupName,
          'Respaldo completo de proyecto dB del Alma (.json)',
          'application/json',
          '.json'
        );
      }

      // Priorizar siempre el guardado en Firebase: si no hay sesión iniciada y hay internet,
      // abrir inicio de sesión con Google automáticamente para que se refleje en cualquier equipo.
      if (window.DBVideoCloud && !state.cloudUser && navigator.onLine !== false) {
        showAlert('Inicia sesión con Google para guardar el proyecto en Firebase...', 'info');
        try {
          const signedUser = await window.DBVideoCloud.signInWithGoogle();
          if (signedUser) {
            state.cloudUser = signedUser;
          }
        } catch (authErr) {
          showAlert(
            authErr instanceof Error ? authErr.message : 'No se pudo iniciar sesión con Google.',
            'error'
          );
          return;
        }
      }

      const isCloudSignedIn = Boolean(window.DBVideoCloud && state.cloudUser);

      if (isCloudSignedIn) {
        // ===================================================================
        // GUARDADO EN LA NUBE (FIRESTORE) + CACHÉ LOCAL (Y RESGUARDO LOCAL SI > 30 MB)
        // ===================================================================
        setCloudSyncProgress(2, 'Consultando tus proyectos en la nube...');
        const cloudProjects = await window.DBVideoCloud.listProjects();

        let targetId = null;
        let matchedCloudDoc = null;
        let isUpdate = false;

        if (!forceNew) {
          matchedCloudDoc = cloudProjects.find(
            (p) => normalizeProjectName(p.songTitle || p.name) === normalizedTarget
          );
          if (matchedCloudDoc) {
            targetId = matchedCloudDoc.projectId || matchedCloudDoc.id;
            isUpdate = true;
          }
        }

        if (!targetId) {
          targetId = `proj_${now}_${Math.random().toString(36).slice(2, 7)}`;
        }

        const sameLoadedProject = isUpdate && state.currentProjectId === targetId;
        const effectiveDirty = forceNew
          ? { audio: true, bgImage: true, logoImage: true }
          : {
              audio: state.dirtyAudio || !sameLoadedProject || !matchedCloudDoc?.audioUrl,
              bgImage: state.dirtyBgImage || !sameLoadedProject || !matchedCloudDoc?.backgroundUrl,
              logoImage: state.dirtyLogoImage || !sameLoadedProject || !matchedCloudDoc?.logoUrl,
            };

        const cloudRes = await window.DBVideoCloud.saveProject({
          projectId: targetId,
          isUpdate,
          existingDoc: matchedCloudDoc,
          songTitle: cleanName,
          badgeTitle: state.channelName || '',
          badgeSubtitle: state.channelSubtitle || '',
          thumbnailBase64: cloudThumb,
          settings: settingsSnapshot,
          audioBlob: isHeavyProject ? null : state.audioBlob || null,
          audioFileName: state.audioFileName || '',
          bgImageBlob: isHeavyProject ? null : state.bgImageBlob || null,
          bgImageName: state.bgImageName || '',
          logoImageBlob: isHeavyProject ? null : state.logoImageBlob || null,
          logoImageName: state.logoImageName || '',
          dirtyMedia: effectiveDirty,
          skipMediaUploads: isHeavyProject,
          onProgress: (pct, msg) => setCloudSyncProgress(pct, msg),
        });

        // Guardar también en IndexedDB (si supera 30 MB, guardar solo metadatos ligeros)
        const localRecord = {
          id: targetId,
          name: cleanName,
          updatedAt: now,
          thumbnailDataUrl: localThumb,
          settings: settingsSnapshot,
          audioBlob: isHeavyProject ? null : state.audioBlob || null,
          audioFileName: state.audioFileName || '',
          bgImageBlob: isHeavyProject ? null : state.bgImageBlob || null,
          bgImageName: state.bgImageName || '',
          logoImageBlob: isHeavyProject ? null : state.logoImageBlob || null,
          logoImageName: state.logoImageName || '',
          audioUrl: cloudRes.audioUrl || '',
          backgroundUrl: cloudRes.backgroundUrl || '',
          logoUrl: cloudRes.logoUrl || '',
          localBackupOnly: isHeavyProject,
          source: 'cloud',
        };
        await window.DBVideoProjects.saveProject(localRecord).catch(() => {});

        state.currentProjectId = targetId;
        state.cloudAudioUrl = cloudRes.audioUrl || '';
        state.cloudBackgroundUrl = cloudRes.backgroundUrl || '';
        state.cloudLogoUrl = cloudRes.logoUrl || '';
        state.dirtyAudio = false;
        state.dirtyBgImage = false;
        state.dirtyLogoImage = false;

        if (isHeavyProject) {
          setCloudSyncProgress(96, 'Empaquetando copia completa local en tu PC...');
          const { jsonBlob, filename } = await buildProjectJsonBlob(
            cleanName,
            localThumb,
            settingsSnapshot
          );
          const savedLocal = await saveBlobLocallyToPC(
            jsonBlob,
            filename,
            preselectedBackupHandle,
            null
          );
          await refreshProjectsCount();
          setTimeout(() => setCloudSyncProgress(null, ''), 1200);
          showAlert(
            `💾 El proyecto supera los 30 MB (${heavyMB} MB): se guardó una copia completa en local en tu PC ("${savedLocal.fileName}") y se guardaron los metadatos ligeros en Firebase e IndexedDB.`,
            'success'
          );
          return;
        }

        await refreshProjectsCount();
        setTimeout(() => setCloudSyncProgress(null, ''), 1200);

        const reusedNote =
          isUpdate && cloudRes.uploadedCount === 0
            ? ' (archivos multimedia reutilizados sin re-subir)'
            : '';
        if (forceNew) {
          showAlert(
            `☁️ ¡Copia independiente "${cleanName}" guardada en la nube y en caché local!`,
            'success'
          );
        } else if (isUpdate) {
          showAlert(
            `☁️ ¡Proyecto "${cleanName}" actualizado en la nube${reusedNote}!`,
            'success'
          );
        } else {
          showAlert(
            `☁️ ¡Nuevo proyecto "${cleanName}" guardado en la nube (Firebase) y disponible desde cualquier computadora!`,
            'success'
          );
        }
        return;
      }

      // ===================================================================
      // MODO SIN SESIÓN: GUARDADO LOCAL EN INDEXEDDB (Y COPIA EN PC SI > 30 MB)
      // ===================================================================
      showAlert(
        isHeavyProject
          ? 'Guardando metadatos en IndexedDB y copia completa local en tu PC...'
          : 'Guardando proyecto completo en tu navegador...',
        'info'
      );
      const existingProjects = await window.DBVideoProjects.listProjects();
      let targetId = null;
      let wasUpdated = false;

      if (!forceNew) {
        const matched = existingProjects.find(
          (p) => normalizeProjectName(p.name) === normalizedTarget
        );
        if (matched) {
          targetId = matched.id;
          wasUpdated = true;
        }
      }

      if (!targetId) {
        targetId = `proj_${now}_${Math.random().toString(36).slice(2, 7)}`;
      }

      const record = {
        id: targetId,
        name: cleanName,
        updatedAt: now,
        thumbnailDataUrl: localThumb,
        settings: settingsSnapshot,
        audioBlob: isHeavyProject ? null : state.audioBlob || null,
        audioFileName: state.audioFileName || '',
        bgImageBlob: isHeavyProject ? null : state.bgImageBlob || null,
        bgImageName: state.bgImageName || '',
        logoImageBlob: isHeavyProject ? null : state.logoImageBlob || null,
        logoImageName: state.logoImageName || '',
        localBackupOnly: isHeavyProject,
        source: 'local',
      };

      await window.DBVideoProjects.saveProject(record);
      state.currentProjectId = targetId;
      await refreshProjectsCount();

      if (isHeavyProject) {
        const { jsonBlob, filename } = await buildProjectJsonBlob(
          cleanName,
          localThumb,
          settingsSnapshot
        );
        const savedLocal = await saveBlobLocallyToPC(
          jsonBlob,
          filename,
          preselectedBackupHandle,
          null
        );
        showAlert(
          `💾 El proyecto supera los 30 MB (${heavyMB} MB): se guardó una copia completa en local en tu PC ("${savedLocal.fileName}") y los metadatos ligeros en IndexedDB.`,
          'success'
        );
        return;
      }

      const cloudHint = ' Inicia sesión arriba (☁️) si deseas sincronizarlo en la nube.';
      if (forceNew) {
        showAlert(
          `💾 Copia "${cleanName}" guardada localmente en este navegador.${cloudHint}`,
          'success'
        );
      } else if (wasUpdated) {
        showAlert(
          `💾 Proyecto "${cleanName}" actualizado localmente en este navegador.${cloudHint}`,
          'success'
        );
      } else {
        showAlert(
          `💾 Proyecto "${cleanName}" guardado localmente en este navegador.${cloudHint}`,
          'success'
        );
      }
    } catch (err) {
      console.error('Error guardando proyecto:', err);
      setCloudSyncProgress(null, '');
      const rawMsg = err instanceof Error ? err.message : String(err);
      if (rawMsg.toLowerCase().includes('permission') || rawMsg.toLowerCase().includes('unauthorized')) {
        showAlert(
          `Firebase rechazó el guardado (${rawMsg}). Verifica que publicaste las reglas actualizadas de firestore.rules en Firebase Console (db-mcloud → Firestore Database → Reglas).`,
          'error'
        );
      } else {
        showAlert(`No se pudo guardar el proyecto: ${rawMsg}`, 'error');
      }
    } finally {
      state.isCloudSyncing = false;
      els.btnSaveProject.disabled = false;
      els.btnSaveAsNewProject.disabled = false;
    }
  }

  async function applyLoadedProjectRecord(record) {
    stopPlayback(true);
    const s = record.settings || {};

    state.currentProjectId = record.id || null;
    state.cloudAudioUrl = record.audioUrl || '';
    state.cloudBackgroundUrl = record.backgroundUrl || '';
    state.cloudLogoUrl = record.logoUrl || '';
    const fromCloud = record.source === 'cloud';
    state.dirtyAudio = !fromCloud && Boolean(record.audioBlob) && !state.cloudAudioUrl;
    state.dirtyBgImage = !fromCloud && Boolean(record.bgImageBlob) && !state.cloudBackgroundUrl;
    state.dirtyLogoImage = !fromCloud && Boolean(record.logoImageBlob) && !state.cloudLogoUrl;

    state.format = s.format === '9:16' ? '9:16' : '16:9';
    state.quality = s.quality === '720' ? '720' : '1080';
    state.showSafeZoneGuide = s.showSafeZoneGuide !== false;

    state.bgPosX = Number(s.bgPosX) || 0;
    state.bgPosY = Number(s.bgPosY) || 0;
    state.bgZoom = Number(s.bgZoom) || 100;
    state.kenBurns = s.kenBurns !== false;

    state.visualizerStyle = VISUALIZER_LABELS[s.visualizerStyle] ? s.visualizerStyle : 'classic';
    state.waveScale = Number(s.waveScale) || 100;
    state.wavePosY16x9 = typeof s.wavePosY16x9 === 'number' ? Math.max(0, Math.min(100, s.wavePosY16x9)) : 10;
    state.wavePosY9x16 = typeof s.wavePosY9x16 === 'number' ? Math.max(0, Math.min(100, s.wavePosY9x16)) : 30;
    state.accentKey = s.accentKey === 'custom' || ACCENTS[s.accentKey] ? s.accentKey : 'gold';
    state.customAccentHex = normalizeHexColor(s.customAccentHex, '#f43f5e');
    state.dualColorTop = normalizeHexColor(s.dualColorTop, '#ff0000');
    state.dualColorBottom = normalizeHexColor(s.dualColorBottom, '#0066ff');

    state.songTitle = typeof s.songTitle === 'string' ? s.songTitle : 'Mi Canción del Alma';
    state.titleEyebrow = typeof s.titleEyebrow === 'string' ? s.titleEyebrow : 'Audio Oficial';
    state.titleFont = typeof s.titleFont === 'string' && s.titleFont.trim() ? s.titleFont.trim() : 'Montserrat';
    state.titleSize = Math.max(40, Math.min(400, Number(s.titleSize) || 100));
    state.titlePosX =
      typeof s.titlePosX === 'number' && Number.isFinite(s.titlePosX)
        ? Math.max(-100, Math.min(100, s.titlePosX))
        : 0;
    state.titlePosY =
      typeof s.titlePosY === 'number' && Number.isFinite(s.titlePosY)
        ? Math.max(-100, Math.min(100, s.titlePosY))
        : 0;
    state.titleVisualStyle = VALID_TEXT_STYLES.includes(s.titleVisualStyle)
      ? s.titleVisualStyle
      : 'classic';
    state.titleFillColor = normalizeHexColor(
      s.titleFillColor,
      state.titleVisualStyle === 'gold3d' ? '#111114' : '#ffffff'
    );
    state.titleStrokeColor = normalizeHexColor(s.titleStrokeColor, '#000000');
    state.titleStrokeWidth =
      typeof s.titleStrokeWidth === 'number' && Number.isFinite(s.titleStrokeWidth)
        ? Math.max(0, Math.min(24, s.titleStrokeWidth))
        : 4;
    state.titleDelaySec =
      typeof s.titleDelaySec === 'number' && Number.isFinite(s.titleDelaySec)
        ? Math.max(0, Math.min(30, s.titleDelaySec))
        : 0;
    state.titleExitSec =
      typeof s.titleExitSec === 'number' && Number.isFinite(s.titleExitSec)
        ? Math.max(0, Math.min(86400, s.titleExitSec))
        : 0;
    state.titleIntroEffect = VALID_TEXT_EFFECTS.includes(s.titleIntroEffect)
      ? s.titleIntroEffect
      : 'none';
    state.titleExitEffect = VALID_TEXT_EFFECTS.includes(s.titleExitEffect)
      ? s.titleExitEffect
      : 'fade';
    state.titleCometEnabled = Boolean(s.titleCometEnabled);
    state.titleGlowEnabled = Boolean(s.titleGlowEnabled);
    state.titleGlowIntervalSec =
      typeof s.titleGlowIntervalSec === 'number' && Number.isFinite(s.titleGlowIntervalSec)
        ? Math.max(2, Math.min(30, s.titleGlowIntervalSec))
        : 6;

    // Restaurar Notas / Texto Flotante
    state.noteText = typeof s.noteText === 'string' ? s.noteText.slice(0, 300) : '';
    state.noteFont =
      typeof s.noteFont === 'string' && s.noteFont.trim() ? s.noteFont.trim() : 'Montserrat';
    state.noteSize = Math.max(30, Math.min(400, Number(s.noteSize) || 100));
    state.notePosX =
      typeof s.notePosX === 'number' && Number.isFinite(s.notePosX)
        ? Math.max(-100, Math.min(100, s.notePosX))
        : 0;
    state.notePosY =
      typeof s.notePosY === 'number' && Number.isFinite(s.notePosY)
        ? Math.max(-100, Math.min(100, s.notePosY))
        : 0;
    state.noteVisualStyle = VALID_TEXT_STYLES.includes(s.noteVisualStyle)
      ? s.noteVisualStyle
      : 'classic';
    state.noteFillColor = normalizeHexColor(
      s.noteFillColor,
      state.noteVisualStyle === 'gold3d' ? '#111114' : '#ffffff'
    );
    state.noteStrokeColor = normalizeHexColor(s.noteStrokeColor, '#000000');
    state.noteStrokeWidth =
      typeof s.noteStrokeWidth === 'number' && Number.isFinite(s.noteStrokeWidth)
        ? Math.max(0, Math.min(12, s.noteStrokeWidth))
        : 2;
    state.noteBgEnabled = Boolean(s.noteBgEnabled);
    state.noteBgColor = normalizeHexColor(s.noteBgColor, '#0f172a');
    state.noteDelaySec =
      typeof s.noteDelaySec === 'number' && Number.isFinite(s.noteDelaySec)
        ? Math.max(0, Math.min(86400, s.noteDelaySec))
        : 0;
    state.noteExitSec =
      typeof s.noteExitSec === 'number' && Number.isFinite(s.noteExitSec)
        ? Math.max(0, Math.min(86400, s.noteExitSec))
        : 0;
    state.noteIntroEffect = VALID_TEXT_EFFECTS.includes(s.noteIntroEffect)
      ? s.noteIntroEffect
      : 'none';
    state.noteExitEffect = VALID_TEXT_EFFECTS.includes(s.noteExitEffect)
      ? s.noteExitEffect
      : 'fade';
    state.noteCometEnabled = Boolean(s.noteCometEnabled);
    state.noteGlowEnabled = Boolean(s.noteGlowEnabled);
    state.noteGlowIntervalSec =
      typeof s.noteGlowIntervalSec === 'number' && Number.isFinite(s.noteGlowIntervalSec)
        ? Math.max(2, Math.min(30, s.noteGlowIntervalSec))
        : 6;

    state.loopPreview = Boolean(s.loopPreview);

    state.channelName = typeof s.channelName === 'string' ? s.channelName : 'dB del Alma';
    state.channelSubtitle =
      typeof s.channelSubtitle === 'string' ? s.channelSubtitle : 'Canal Oficial';
    state.channelFont = typeof s.channelFont === 'string' && s.channelFont.trim() ? s.channelFont.trim() : 'Montserrat';
    state.channelSize = Math.max(40, Math.min(400, Number(s.channelSize) || 100));
    state.badgePosX = typeof s.badgePosX === 'number' ? Math.max(-100, Math.min(100, s.badgePosX)) : 0;
    state.badgePosY = typeof s.badgePosY === 'number' ? Math.max(-100, Math.min(100, s.badgePosY)) : 0;

    state.introEffect = s.introEffect || 'fade';
    state.introDuration = parseDurationSec(s.introDuration, 2);
    state.outroEffect = s.outroEffect || 'fade';
    state.outroDuration = parseDurationSec(s.outroDuration, 3);

    state.ctaEnabled = s.ctaEnabled !== false;
    state.likeSubAboveBadge = Boolean(s.likeSubAboveBadge);
    state.likeSubEvery5Min = s.likeSubEvery5Min !== false;
    state.ctaStyle = s.ctaStyle || 'classicCard';
    state.ctaLang = s.ctaLang === 'en' ? 'en' : 'es';

    state.attrTitleCustom = Boolean(s.attrTitleCustom);
    state.attrTitle =
      typeof s.attrTitle === 'string' && s.attrTitle.trim() ? s.attrTitle : state.songTitle;
    if (typeof s.attrArtist === 'string') state.attrArtist = s.attrArtist;
    if (typeof s.attrWriters === 'string') state.attrWriters = s.attrWriters;
    if (typeof s.attrAlbum === 'string') state.attrAlbum = s.attrAlbum;
    if (typeof s.attrComment === 'string') state.attrComment = s.attrComment;

    // Sincronizar todos los controles del DOM
    els.btnFormat16x9.classList.toggle('active', state.format === '16:9');
    els.btnFormat9x16.classList.toggle('active', state.format === '9:16');
    els.qualitySelect.value = state.quality;
    els.showSafeZoneGuide.checked = state.showSafeZoneGuide;

    els.bgPosX.value = String(state.bgPosX);
    els.bgPosY.value = String(state.bgPosY);
    els.bgZoom.value = String(state.bgZoom);
    els.bgPosXVal.textContent = `${state.bgPosX}%`;
    els.bgPosYVal.textContent = `${state.bgPosY}%`;
    els.bgZoomVal.textContent = `${state.bgZoom}%`;
    els.kenBurnsToggle.checked = state.kenBurns;

    if (visualizerPickerApi) visualizerPickerApi.setValue(state.visualizerStyle);
    els.waveScaleSlider.value = String(state.waveScale);
    els.waveScaleVal.textContent = `${state.waveScale}%`;

    syncAccentPickerUI();
    syncDualColorControlsUI();

    els.songTitleInput.value = state.songTitle;
    if (els.titleEyebrowInput) {
      els.titleEyebrowInput.value = state.titleEyebrow;
    }
    if (titleFontPickerApi) titleFontPickerApi.setValue(state.titleFont);
    els.titleSizeSlider.value = String(state.titleSize);
    els.titleSizeVal.textContent = `${state.titleSize}%`;
    syncTitleStyleControlsUI();
    if (noteFontPickerApi) noteFontPickerApi.setValue(state.noteFont);
    syncNoteControlsUI();

    els.channelNameInput.value = state.channelName;
    els.channelSubtitleInput.value = state.channelSubtitle;
    if (channelFontPickerApi) channelFontPickerApi.setValue(state.channelFont);
    els.channelSizeSlider.value = String(state.channelSize);
    els.channelSizeVal.textContent = `${state.channelSize}%`;
    if (els.badgePosXSlider) {
      els.badgePosXSlider.value = String(state.badgePosX);
      els.badgePosXVal.textContent = `${state.badgePosX}%`;
    }
    if (els.badgePosYSlider) {
      els.badgePosYSlider.value = String(state.badgePosY);
      els.badgePosYVal.textContent = `${state.badgePosY}%`;
    }

    els.introEffect.value = state.introEffect;
    els.introDuration.value = String(state.introDuration);
    els.outroEffect.value = state.outroEffect;
    els.outroDuration.value = String(state.outroDuration);
    syncEffectDurationAvailability();

    els.ctaEnabledToggle.checked = state.ctaEnabled;
    if (els.ctaAboveBadgeToggle) {
      els.ctaAboveBadgeToggle.checked = state.likeSubAboveBadge;
    }
    if (els.ctaRepeat5MinToggle) {
      els.ctaRepeat5MinToggle.checked = state.likeSubEvery5Min;
    }
    syncCtaSubControls();
    els.ctaStyleSelect.value = state.ctaStyle;
    els.ctaLangSelect.value = state.ctaLang;

    syncAttributesInputsFromState();

    preloadFont(state.titleFont);
    preloadFont(state.noteFont);
    preloadFont(state.channelFont);
    updateCanvasResolutionAndUI();

    // Restaurar imagen de fondo
    if (record.bgImageBlob) {
      state.bgImageBlob = record.bgImageBlob;
      state.bgImageName = record.bgImageName || 'fondo.png';
      els.bgImageLabel.textContent = state.bgImageName;
      state.bgImage = await loadImageFromBlob(record.bgImageBlob).catch(() => null);
    } else {
      state.bgImageBlob = null;
      state.bgImage = null;
      state.bgImageName = '';
      els.bgImageLabel.textContent = 'Cargar imagen de fondo (JPG, PNG, WEBP)';
    }

    // Restaurar logotipo de insignia
    if (record.logoImageBlob) {
      state.logoImageBlob = record.logoImageBlob;
      state.logoImageName = record.logoImageName || 'logo.png';
      els.logoFileLabel.textContent = state.logoImageName;
      els.btnClearLogo.classList.remove('hidden');
      state.logoImage = await loadImageFromBlob(record.logoImageBlob).catch(() => null);
    } else {
      state.logoImageBlob = null;
      state.logoImage = null;
      state.logoImageName = '';
      els.logoFileLabel.textContent = 'Logotipo de insignia (Opcional)';
      els.btnClearLogo.classList.add('hidden');
    }

    // Restaurar audio y recortes
    if (record.audioBlob) {
      state.trimStart = Number(s.trimStart) || 0;
      state.trimEnd = Number(s.trimEnd) || 0;
      await loadAudioFromBlob(record.audioBlob, record.audioFileName || 'audio.mp3', true);
      if (state.trimEnd <= state.trimStart) {
        state.trimEnd = state.audioBuffer ? state.audioBuffer.duration : 0;
      }
      state.previewOffsetSec = 0;
      updateTrimUI();
    } else {
      state.audioBuffer = null;
      state.audioBlob = null;
      state.audioFileName = '';
      state.trimStart = 0;
      state.trimEnd = 0;
      state.previewOffsetSec = 0;
      els.audioFileLabel.textContent = 'Cargar canción (MP3, WAV, OGG)';
      els.audioMetaLabel.textContent = 'Haz clic o arrastra tu archivo de audio de Suno';
      els.waveformBox.classList.add('hidden');
      els.trimStart.disabled = true;
      els.trimEnd.disabled = true;
      els.btnTrim45.disabled = true;
      els.btnTrim60.disabled = true;
      els.btnTrimFull.disabled = true;
      els.btnPreview.disabled = true;
      els.btnExport.disabled = true;
      updateTrimUI();
    }

    // Verificar si las tipografías del proyecto existen en esta computadora
    const missingLocalFonts = [];
    if (window.DBFontPicker && typeof window.DBFontPicker.isFontAvailable === 'function') {
      if (state.titleFont && !window.DBFontPicker.isFontAvailable(state.titleFont)) {
        missingLocalFonts.push(state.titleFont);
      }
      if (
        state.channelFont &&
        state.channelFont !== state.titleFont &&
        !window.DBFontPicker.isFontAvailable(state.channelFont)
      ) {
        missingLocalFonts.push(state.channelFont);
      }
      if (
        state.noteText.trim() &&
        state.noteFont &&
        !missingLocalFonts.includes(state.noteFont) &&
        !window.DBFontPicker.isFontAvailable(state.noteFont)
      ) {
        missingLocalFonts.push(state.noteFont);
      }
    }

    const isLightweightOnly = !record.audioBlob && Boolean(record.localBackupOnly || record.audioFileName);
    if (isLightweightOnly) {
      const audioHint = record.audioFileName ? ` ("${record.audioFileName}")` : '';
      showAlert(
        `Proyecto "${record.name || state.songTitle}" cargado (solo metadatos, ya que superaba los 30 MB). Importa el respaldo local .json desde tu PC o vuelve a cargar el audio${audioHint}.`,
        'info'
      );
    } else if (missingLocalFonts.length > 0) {
      const lista = missingLocalFonts.map((f) => `"${f}"`).join(', ');
      showAlert(
        `Proyecto "${record.name || state.songTitle}" cargado. Aviso: la fuente local ${lista} no está instalada en esta PC; se aplicó respaldo automático elegante (Montserrat / Playfair Display).`,
        'info'
      );
    } else {
      showAlert(`Proyecto "${record.name || state.songTitle}" cargado correctamente.`, 'success');
    }
  }

  const UNCATEGORIZED_KEY = '__uncategorized__';
  const UNCATEGORIZED_LABEL = 'Sin categoría';

  function getProjectCategoryInfo(proj) {
    const raw = (
      proj?.settings?.channelName ||
      proj?.badgeTitle ||
      proj?.badgeText ||
      ''
    )
      .trim()
      .replace(/\s+/g, ' ');
    if (!raw) {
      return { key: UNCATEGORIZED_KEY, label: UNCATEGORIZED_LABEL };
    }
    const key = raw
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return { key, label: raw };
  }

  function sortCategoryEntries(entries) {
    return entries.sort((a, b) => {
      if (a.key === UNCATEGORIZED_KEY) return 1;
      if (b.key === UNCATEGORIZED_KEY) return -1;
      return a.label.localeCompare(b.label, 'es', { sensitivity: 'base' });
    });
  }

  function buildProjectCardElement(proj) {
    let isOpening = false;
    const openProject = async () => {
      if (isOpening) return;
      isOpening = true;
      els.projectsModal.classList.add('hidden');
      try {
        if (proj.source === 'cloud') {
          await loadCloudProjectRecord(proj);
        } else {
          const fullRecord = await window.DBVideoProjects.getProject(proj.id);
          if (fullRecord) {
            await applyLoadedProjectRecord({ ...fullRecord, source: 'local' });
          }
        }
      } finally {
        isOpening = false;
      }
    };

    const card = document.createElement('div');
    card.className = 'project-item';
    card.setAttribute('role', 'button');
    card.tabIndex = 0;
    card.title = `Abrir proyecto "${proj.name || 'Sin título'}"`;
    card.addEventListener('click', () => {
      openProject();
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openProject();
      }
    });

    // Miniatura 16:9 completa sin recortes + overlay discreto en hover
    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'project-thumb-wrap';

    const img = document.createElement('img');
    img.className = 'project-thumb';
    img.alt = proj.name || 'Vista previa';
    img.src =
      proj.thumbnailDataUrl ||
      'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="320" height="180"%3E%3Crect width="320" height="180" fill="%23141210"/%3E%3C/svg%3E';
    thumbWrap.appendChild(img);

    const thumbOverlay = document.createElement('div');
    thumbOverlay.className = 'project-thumb-overlay';
    thumbOverlay.setAttribute('aria-hidden', 'true');
    const thumbBadge = document.createElement('span');
    thumbBadge.className = 'project-thumb-badge';
    thumbBadge.textContent = 'Abrir proyecto';
    thumbOverlay.appendChild(thumbBadge);
    thumbWrap.appendChild(thumbOverlay);

    card.appendChild(thumbWrap);

    // Una sola fila compacta debajo de la imagen: Nombre | Nube/Local | Formato | Borrar
    const footerRow = document.createElement('div');
    footerRow.className = 'project-footer-row';

    const title = document.createElement('h3');
    title.className = 'project-title';
    title.textContent = proj.name || 'Sin título';
    title.title = proj.name || 'Sin título';
    footerRow.appendChild(title);

    const inlineBadges = document.createElement('div');
    inlineBadges.className = 'project-inline-badges';

    const srcBadge = document.createElement('span');
    srcBadge.className = `project-source-badge ${proj.source === 'cloud' ? 'cloud' : 'local'}`;
    srcBadge.textContent = proj.source === 'cloud' ? 'Nube' : 'Local';
    inlineBadges.appendChild(srcBadge);

    const fmtTag = document.createElement('span');
    fmtTag.className = 'project-tag';
    fmtTag.textContent = proj.settings?.format || '16:9';
    inlineBadges.appendChild(fmtTag);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn-del-proj-icon';
    delBtn.textContent = '🗑️';
    delBtn.title = 'Eliminar proyecto';
    delBtn.setAttribute('aria-label', `Eliminar proyecto ${proj.name || ''}`);
    delBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const targetLabel =
        proj.source === 'cloud'
          ? `¿Eliminar el proyecto "${proj.name}" de la nube (Firebase) y de la caché local?`
          : `¿Eliminar el proyecto local "${proj.name}"?`;
      if (!window.confirm(targetLabel)) return;
      try {
        if (proj.source === 'cloud' && window.DBVideoCloud && state.cloudUser) {
          await window.DBVideoCloud.deleteProject(proj);
        }
        await window.DBVideoProjects.deleteProject(proj.id).catch(() => {});
        if (state.currentProjectId === proj.id) {
          state.currentProjectId = null;
        }
        await openProjectsModal(true);
        showAlert(`Proyecto "${proj.name}" eliminado.`, 'info');
      } catch (err) {
        showAlert(
          `No se pudo eliminar el proyecto: ${err instanceof Error ? err.message : String(err)}`,
          'error'
        );
      }
    });
    inlineBadges.appendChild(delBtn);

    footerRow.appendChild(inlineBadges);
    card.appendChild(footerRow);
    return card;
  }

  function renderProjectsCategoryTabs(allCategories, totalCount) {
    if (!els.projectsCategoryTabs) return;
    els.projectsCategoryTabs.innerHTML = '';

    if (totalCount === 0) return;

    // Si la categoría activa ya no existe (p. ej. tras borrar su último proyecto), volver a "Todas"
    if (
      activeProjectsCategoryKey !== '__all__' &&
      !allCategories.some((c) => c.key === activeProjectsCategoryKey)
    ) {
      activeProjectsCategoryKey = '__all__';
    }

    const tabsData = [
      { key: '__all__', label: 'Todas', count: totalCount },
      ...allCategories.map((c) => ({ key: c.key, label: c.label, count: c.count })),
    ];

    tabsData.forEach((tab) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.role = 'tab';
      const isActive = activeProjectsCategoryKey === tab.key;
      btn.className = `projects-cat-pill${isActive ? ' active' : ''}`;
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');

      const labelSpan = document.createElement('span');
      labelSpan.textContent = tab.label;
      btn.appendChild(labelSpan);

      const countSpan = document.createElement('span');
      countSpan.className = 'projects-cat-count';
      countSpan.textContent = String(tab.count);
      btn.appendChild(countSpan);

      btn.addEventListener('click', () => {
        activeProjectsCategoryKey = tab.key;
        renderProjectsModalList();
      });

      els.projectsCategoryTabs.appendChild(btn);
    });
  }

  function renderProjectsModalList() {
    const rawQuery = (els.projectsSearchInput ? els.projectsSearchInput.value : '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();

    if (cachedProjectsForModal.length === 0) {
      if (els.projectsCategoryTabs) els.projectsCategoryTabs.innerHTML = '';
      els.projectsList.innerHTML =
        '<div class="projects-empty">Aún no tienes proyectos guardados. Configura tu canción y pulsa <strong>"💾 Guardar Proyecto"</strong> arriba.</div>';
      return;
    }

    // 1) Calcular categorías dinámicas a partir de todas las insignias existentes
    const categorySummaryMap = new Map();
    cachedProjectsForModal.forEach((proj) => {
      const cat = getProjectCategoryInfo(proj);
      const existing = categorySummaryMap.get(cat.key);
      if (existing) {
        existing.count += 1;
      } else {
        categorySummaryMap.set(cat.key, { key: cat.key, label: cat.label, count: 1 });
      }
    });
    const sortedCategories = sortCategoryEntries(Array.from(categorySummaryMap.values()));
    renderProjectsCategoryTabs(sortedCategories, cachedProjectsForModal.length);

    // 2) Filtrar por categoría activa + texto del buscador
    const filtered = cachedProjectsForModal.filter((proj) => {
      const cat = getProjectCategoryInfo(proj);
      if (activeProjectsCategoryKey !== '__all__' && cat.key !== activeProjectsCategoryKey) {
        return false;
      }
      if (!rawQuery) return true;
      const dateStr = proj.updatedAt
        ? new Date(proj.updatedAt).toLocaleDateString('es-DO', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })
        : '';
      const haystack = [
        proj.name || '',
        proj.settings?.songTitle || '',
        cat.label,
        proj.settings?.format || '',
        proj.source === 'cloud' ? 'nube' : 'local',
        VISUALIZER_LABELS[proj.settings?.visualizerStyle] || '',
        dateStr,
      ]
        .join(' ')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      return haystack.includes(rawQuery);
    });

    if (filtered.length === 0) {
      els.projectsList.innerHTML = '';
      const empty = document.createElement('div');
      empty.className = 'projects-empty';
      empty.textContent = rawQuery
        ? `No se encontraron proyectos que coincidan con "${els.projectsSearchInput.value}".`
        : 'No hay proyectos en esta categoría.';
      els.projectsList.appendChild(empty);
      return;
    }

    // 3) Agrupar resultados filtrados bajo su encabezado de categoría / insignia
    const groupedMap = new Map();
    filtered.forEach((proj) => {
      const cat = getProjectCategoryInfo(proj);
      const bucket = groupedMap.get(cat.key);
      if (bucket) {
        bucket.items.push(proj);
      } else {
        groupedMap.set(cat.key, { key: cat.key, label: cat.label, items: [proj] });
      }
    });
    const orderedGroups = sortCategoryEntries(Array.from(groupedMap.values()));

    els.projectsList.innerHTML = '';
    orderedGroups.forEach((group) => {
      const section = document.createElement('section');
      section.className = 'projects-group';

      const header = document.createElement('div');
      header.className = 'projects-group-header';

      const dot = document.createElement('span');
      dot.className = 'projects-group-dot';
      header.appendChild(dot);

      const h3 = document.createElement('h3');
      h3.className = 'projects-group-title';
      h3.textContent = group.label;
      header.appendChild(h3);

      const countBadge = document.createElement('span');
      countBadge.className = 'projects-group-count';
      countBadge.textContent = String(group.items.length);
      header.appendChild(countBadge);

      section.appendChild(header);

      const grid = document.createElement('div');
      grid.className = 'projects-group-grid';
      group.items.forEach((proj) => {
        grid.appendChild(buildProjectCardElement(proj));
      });
      section.appendChild(grid);

      els.projectsList.appendChild(section);
    });
  }

  async function loadCloudProjectRecord(proj) {
    try {
      setCloudSyncProgress(10, `Cargando "${proj.name}" desde la nube...`);

      // 1) Revisar si ya tenemos los Blobs en caché local de IndexedDB con las mismas URLs
      const cached = await window.DBVideoProjects.getProject(proj.id).catch(() => null);
      const reuseAudio =
        cached && cached.audioBlob && cached.audioUrl && cached.audioUrl === proj.audioUrl;
      const reuseBg =
        cached &&
        cached.bgImageBlob &&
        cached.backgroundUrl &&
        cached.backgroundUrl === proj.backgroundUrl;
      const reuseLogo =
        cached && cached.logoImageBlob && cached.logoUrl && cached.logoUrl === proj.logoUrl;

      let audioBlob = reuseAudio ? cached.audioBlob : null;
      let bgImageBlob = reuseBg ? cached.bgImageBlob : null;
      let logoImageBlob = reuseLogo ? cached.logoImageBlob : null;

      // 2) Descargar desde Firebase Storage como Blob local (0 bloqueos CORS / Canvas sin contaminación)
      const tasks = [];
      if (proj.audioUrl && !audioBlob) tasks.push('audio');
      if (proj.backgroundUrl && !bgImageBlob) tasks.push('background');
      if (proj.logoUrl && !logoImageBlob) tasks.push('logo');

      let completed = 0;
      const step = (label) => {
        completed += 1;
        const pct = Math.min(92, Math.round(15 + (completed / Math.max(1, tasks.length)) * 75));
        setCloudSyncProgress(pct, label);
      };

      if (proj.backgroundUrl && !bgImageBlob) {
        setCloudSyncProgress(25, 'Descargando imagen de fondo desde Firebase...');
        bgImageBlob = await window.DBVideoCloud.downloadMediaAsBlob(proj.backgroundUrl);
        step('Imagen de fondo lista...');
      }

      if (proj.logoUrl && !logoImageBlob) {
        setCloudSyncProgress(45, 'Descargando logotipo desde Firebase...');
        logoImageBlob = await window.DBVideoCloud.downloadMediaAsBlob(proj.logoUrl);
        step('Logotipo listo...');
      }

      if (proj.audioUrl && !audioBlob) {
        setCloudSyncProgress(65, 'Descargando archivo de audio desde Firebase...');
        audioBlob = await window.DBVideoCloud.downloadMediaAsBlob(proj.audioUrl);
        step('Audio descargado...');
      }

      const fullRecord = {
        id: proj.id,
        name: proj.name,
        updatedAt: proj.updatedAt || Date.now(),
        thumbnailDataUrl: proj.thumbnailDataUrl || proj.thumbnailBase64 || '',
        settings: proj.settings || {},
        audioBlob,
        audioFileName: proj.audioFileName || '',
        audioUrl: proj.audioUrl || '',
        bgImageBlob,
        bgImageName: proj.bgImageName || '',
        backgroundUrl: proj.backgroundUrl || '',
        logoImageBlob,
        logoImageName: proj.logoImageName || '',
        logoUrl: proj.logoUrl || '',
        source: 'cloud',
      };

      // Actualizar caché local en IndexedDB para futuras cargas instantáneas sin conexión
      await window.DBVideoProjects.saveProject(fullRecord).catch(() => {});

      setCloudSyncProgress(96, 'Restaurando lienzo y audio en el editor...');
      await applyLoadedProjectRecord(fullRecord);
      setCloudSyncProgress(100, '¡Proyecto cargado desde la nube!');
      setTimeout(() => setCloudSyncProgress(null, ''), 900);
    } catch (err) {
      console.error('Error cargando proyecto desde la nube:', err);
      setCloudSyncProgress(null, '');
      showAlert(
        `No se pudo cargar "${proj.name}" desde Firebase: ${
          err instanceof Error ? err.message : String(err)
        }`,
        'error'
      );
    }
  }

  async function openProjectsModal(preserveFilters = false) {
    els.projectsModal.classList.remove('hidden');
    if (preserveFilters !== true) {
      activeProjectsCategoryKey = '__all__';
      if (els.projectsSearchInput) {
        els.projectsSearchInput.value = '';
      }
    }
    els.projectsList.innerHTML =
      '<div class="projects-empty">Cargando proyectos de la nube y caché local...</div>';

    try {
      const { projects, cloudError } = await fetchMergedProjectsList();
      cachedProjectsForModal = projects;
      els.projectsCountBadge.textContent = String(projects.length);
      renderProjectsModalList();
      if (cloudError) {
        showAlert(
          `No se pudo consultar la nube (${cloudError.message}). Mostrando caché local de IndexedDB.`,
          'info'
        );
      }
    } catch (err) {
      els.projectsList.innerHTML = `<div class="projects-empty">Error cargando proyectos: ${
        err instanceof Error ? err.message : String(err)
      }</div>`;
    }
  }

  // =========================================================================
  // LISTADO DE CANCIONES (REPERTORIO / IMPORTAR .TXT / FIREBASE + INDEXEDDB)
  // =========================================================================
  function normalizeSongTitleKey(title) {
    return (title || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function showSongListFeedback(message, type = 'info') {
    if (!els.songListFeedback) return;
    if (songListFeedbackTimer) {
      clearTimeout(songListFeedbackTimer);
      songListFeedbackTimer = null;
    }
    if (!message) {
      els.songListFeedback.textContent = '';
      els.songListFeedback.className = 'songlist-feedback hidden';
      return;
    }
    els.songListFeedback.textContent = message;
    els.songListFeedback.className = `songlist-feedback ${type}`;
    songListFeedbackTimer = setTimeout(() => {
      if (els.songListFeedback) {
        els.songListFeedback.classList.add('hidden');
      }
    }, 7000);
  }

  function updateSongListPendingBadge() {
    if (!els.songListPendingBadge) return;
    const pendingCount = songListItems.filter((item) => !item.done).length;
    els.songListPendingBadge.textContent = String(pendingCount);
  }

  function parseSongListText(rawText) {
    if (!rawText || typeof rawText !== 'string') return [];
    const cleanedText = rawText.replace(/^\uFEFF/, '');
    const lines = cleanedText.split(/\r?\n/);
    const parsed = [];

    for (let i = 0; i < lines.length; i += 1) {
      let line = lines[i].trim();
      if (!line) continue;

      // Ignorar líneas decorativas, divisores o encabezados Markdown
      if (/^[-=*_~•·─═—–#+|/\\]{2,}$/.test(line)) continue;
      if (/^#{1,6}\s+/.test(line)) continue;
      if (/^(?:={2,}|-{3,}|\*{2,}).*(?:={2,}|-{3,}|\*{2,})$/.test(line)) continue;

      // Limpiar numeraciones iniciales (1. , 01 - , 01) ) y viñetas (- , * , • , [ ] )
      for (let pass = 0; pass < 2; pass += 1) {
        line = line
          .replace(/^\s*(?:\d{1,4}\s*[.):\-–—]\s*|\[\s*[xX✓✔ ]?\s*\]\s*|[-*•·►▸▪◦]+\s+)/, '')
          .trim();
      }
      if (!line) continue;

      let title = line;
      let note = '';
      const pipeIdx = line.indexOf('|');
      if (pipeIdx !== -1) {
        title = line.slice(0, pipeIdx).trim();
        note = line.slice(pipeIdx + 1).trim();
      }

      title = title.replace(/\s+/g, ' ').slice(0, 160).trim();
      note = note.replace(/\s+/g, ' ').slice(0, 300).trim();
      if (!title) continue;

      parsed.push({ title, note });
    }

    return parsed;
  }

  async function persistSongList(nextItems) {
    songListItems = Array.isArray(nextItems) ? nextItems : [];
    updateSongListPendingBadge();
    if (els.songListModal && !els.songListModal.classList.contains('hidden')) {
      renderSongListModal();
    }

    await window.DBVideoProjects.saveSongListCache(songListItems).catch((err) => {
      console.warn('No se pudo guardar la lista de canciones en caché local:', err);
    });

    if (
      state.cloudUser &&
      window.DBVideoCloud &&
      typeof window.DBVideoCloud.saveSongList === 'function'
    ) {
      try {
        await window.DBVideoCloud.saveSongList(songListItems);
      } catch (cloudErr) {
        console.warn('No se pudo sincronizar la lista de canciones en Firebase:', cloudErr);
        const msg = cloudErr instanceof Error ? cloudErr.message : String(cloudErr);
        if (msg.toLowerCase().includes('permission')) {
          showSongListFeedback(
            'Guardado localmente. Firebase rechazó la sincronización: recuerda publicar las nuevas reglas de firestore.rules en db-mcloud.',
            'error'
          );
        }
      }
    }
  }

  async function initSongListFromLocalCache() {
    try {
      const cached = await window.DBVideoProjects.loadSongListCache();
      if (Array.isArray(cached) && cached.length > 0 && songListItems.length === 0) {
        songListItems = cached;
      }
    } catch {
      // Continuar con lista vacía
    }
    updateSongListPendingBadge();
  }

  async function importSongsFromRawText(rawText) {
    const entries = parseSongListText(rawText);
    if (entries.length === 0) {
      showSongListFeedback('No se encontraron títulos válidos para importar.', 'error');
      return { added: 0, skipped: 0 };
    }

    const existingKeys = new Set(songListItems.map((it) => normalizeSongTitleKey(it.title)));
    const now = Date.now();
    const toAdd = [];
    let skipped = 0;

    entries.forEach((entry, idx) => {
      const key = normalizeSongTitleKey(entry.title);
      if (!key) return;
      if (existingKeys.has(key)) {
        skipped += 1;
        return;
      }
      existingKeys.add(key);
      toAdd.push({
        id: `song_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        title: entry.title,
        note: entry.note || '',
        done: false,
        createdAt: now + idx,
        updatedAt: now + idx,
      });
    });

    if (toAdd.length > 0) {
      await persistSongList([...toAdd, ...songListItems]);
    }

    const addedWord = toAdd.length === 1 ? 'canción nueva' : 'canciones nuevas';
    const dupeWord = skipped === 1 ? 'duplicada omitida' : 'duplicadas omitidas';
    showSongListFeedback(
      `Se importaron ${toAdd.length} ${addedWord} (${skipped} ${dupeWord}).`,
      toAdd.length > 0 ? 'success' : 'info'
    );
    return { added: toAdd.length, skipped };
  }

  function applySongToCurrentProject(item) {
    if (!item || !item.title) return;
    state.songTitle = item.title;
    if (els.songTitleInput) {
      els.songTitleInput.value = item.title;
    }
    state.attrTitleCustom = false;
    state.attrTitle = item.title;
    syncAttributesInputsFromState();
    if (els.outputFilenameLabel) {
      els.outputFilenameLabel.textContent = sanitizeFilename(state.songTitle, state.format);
    }
    if (els.songListModal) {
      els.songListModal.classList.add('hidden');
    }
    showAlert(
      `🎵 Título "${item.title}" cargado en el editor y en los atributos del MP4.`,
      'success'
    );
  }

  function exportSongListToTxt() {
    if (songListItems.length === 0) {
      showSongListFeedback('Tu lista de canciones está vacía; no hay nada para exportar.', 'info');
      return;
    }
    const lines = songListItems.map((item) =>
      item.note ? `${item.title} | ${item.note}` : item.title
    );
    const content = lines.join('\r\n');
    const txtBlob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    triggerBlobDownload(txtBlob, 'lista_de_canciones_dBdelAlma.txt');
    showSongListFeedback(
      `Se exportaron ${songListItems.length} canciones a "lista_de_canciones_dBdelAlma.txt".`,
      'success'
    );
  }

  function renderSongListModal() {
    if (!els.songListContainer) return;

    const totalCount = songListItems.length;
    const doneCount = songListItems.filter((it) => it.done).length;
    const pendingCount = totalCount - doneCount;

    if (els.songFilterCountAll) els.songFilterCountAll.textContent = String(totalCount);
    if (els.songFilterCountPending) els.songFilterCountPending.textContent = String(pendingCount);
    if (els.songFilterCountDone) els.songFilterCountDone.textContent = String(doneCount);

    if (els.songListFilterTabs) {
      els.songListFilterTabs.querySelectorAll('[data-song-filter]').forEach((btn) => {
        const isActive = btn.dataset.songFilter === activeSongListFilter;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      });
    }

    const rawQuery = (els.songListSearchInput ? els.songListSearchInput.value : '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();

    if (totalCount === 0) {
      els.songListContainer.innerHTML =
        '<div class="projects-empty">Tu listado de canciones está vacío. Agrega una canción arriba o importa tu archivo <strong>.TXT</strong>.</div>';
      return;
    }

    const filtered = songListItems
      .filter((item) => {
        if (activeSongListFilter === 'pending' && item.done) return false;
        if (activeSongListFilter === 'done' && !item.done) return false;
        if (!rawQuery) return true;
        const hay = `${item.title || ''} ${item.note || ''}`
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        return hay.includes(rawQuery);
      })
      .sort((a, b) => {
        if (activeSongListFilter === 'all' && Boolean(a.done) !== Boolean(b.done)) {
          return a.done ? 1 : -1;
        }
        return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
      });

    els.songListContainer.innerHTML = '';
    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'projects-empty';
      empty.textContent = rawQuery
        ? `No se encontraron canciones que coincidan con "${els.songListSearchInput.value}".`
        : activeSongListFilter === 'pending'
          ? '¡Excelente! No tienes canciones pendientes en tu lista.'
          : 'Aún no has marcado ninguna canción como hecha o publicada.';
      els.songListContainer.appendChild(empty);
      return;
    }

    filtered.forEach((item) => {
      const row = document.createElement('div');
      row.className = `songlist-row${item.done ? ' is-done' : ''}`;

      const check = document.createElement('input');
      check.type = 'checkbox';
      check.className = 'songlist-check';
      check.checked = Boolean(item.done);
      check.title = item.done ? 'Marcar como pendiente' : 'Marcar como hecha / publicada';
      check.addEventListener('change', async () => {
        const next = songListItems.map((s) =>
          s.id === item.id ? { ...s, done: check.checked, updatedAt: Date.now() } : s
        );
        await persistSongList(next);
      });
      row.appendChild(check);

      if (editingSongItemId === item.id) {
        const editWrap = document.createElement('div');
        editWrap.className = 'songlist-edit-fields';

        const titleInput = document.createElement('input');
        titleInput.type = 'text';
        titleInput.value = item.title;
        titleInput.maxLength = 160;
        titleInput.placeholder = 'Título de la canción...';

        const noteInput = document.createElement('input');
        noteInput.type = 'text';
        noteInput.value = item.note || '';
        noteInput.maxLength = 300;
        noteInput.placeholder = 'Género o nota opcional...';

        const commitEdit = async () => {
          const nextTitle = titleInput.value.replace(/\s+/g, ' ').trim();
          const nextNote = noteInput.value.replace(/\s+/g, ' ').trim();
          if (!nextTitle) {
            showSongListFeedback('El título de la canción no puede quedar vacío.', 'error');
            titleInput.focus();
            return;
          }
          const nextKey = normalizeSongTitleKey(nextTitle);
          const duplicate = songListItems.some(
            (s) => s.id !== item.id && normalizeSongTitleKey(s.title) === nextKey
          );
          if (duplicate) {
            showSongListFeedback(`Ya existe otra canción llamada "${nextTitle}".`, 'error');
            return;
          }
          editingSongItemId = null;
          const next = songListItems.map((s) =>
            s.id === item.id
              ? { ...s, title: nextTitle, note: nextNote, updatedAt: Date.now() }
              : s
          );
          await persistSongList(next);
        };

        const cancelEdit = () => {
          editingSongItemId = null;
          renderSongListModal();
        };

        [titleInput, noteInput].forEach((inp) => {
          inp.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commitEdit();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              cancelEdit();
            }
          });
        });

        editWrap.appendChild(titleInput);
        editWrap.appendChild(noteInput);
        row.appendChild(editWrap);

        const editActions = document.createElement('div');
        editActions.className = 'songlist-row-actions';

        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'btn-save-song-inline';
        saveBtn.textContent = 'Guardar';
        saveBtn.addEventListener('click', commitEdit);

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'btn-cancel-song-inline';
        cancelBtn.textContent = 'Cancelar';
        cancelBtn.addEventListener('click', cancelEdit);

        editActions.appendChild(saveBtn);
        editActions.appendChild(cancelBtn);
        row.appendChild(editActions);

        setTimeout(() => titleInput.focus(), 0);
      } else {
        const mainInfo = document.createElement('div');
        mainInfo.className = 'songlist-main';
        mainInfo.title = 'Haz clic para editar título o nota';
        mainInfo.addEventListener('click', () => {
          editingSongItemId = item.id;
          renderSongListModal();
        });

        const titleEl = document.createElement('div');
        titleEl.className = 'songlist-title';
        titleEl.textContent = item.title;
        mainInfo.appendChild(titleEl);

        if (item.note) {
          const noteEl = document.createElement('div');
          noteEl.className = 'songlist-note';
          noteEl.textContent = item.note;
          mainInfo.appendChild(noteEl);
        }
        row.appendChild(mainInfo);

        const actions = document.createElement('div');
        actions.className = 'songlist-row-actions';

        const useBtn = document.createElement('button');
        useBtn.type = 'button';
        useBtn.className = 'btn-use-song';
        useBtn.textContent = 'Usar en proyecto';
        useBtn.title = 'Usar este título en el editor actual y en los atributos del MP4';
        useBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          applySongToCurrentProject(item);
        });
        actions.appendChild(useBtn);

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'btn-edit-song-icon';
        editBtn.textContent = '✏️';
        editBtn.title = 'Editar título o nota';
        editBtn.setAttribute('aria-label', `Editar ${item.title}`);
        editBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          editingSongItemId = item.id;
          renderSongListModal();
        });
        actions.appendChild(editBtn);

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn-del-proj-icon';
        delBtn.textContent = '🗑️';
        delBtn.title = 'Eliminar canción de la lista';
        delBtn.setAttribute('aria-label', `Eliminar ${item.title}`);
        delBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const next = songListItems.filter((s) => s.id !== item.id);
          await persistSongList(next);
        });
        actions.appendChild(delBtn);

        row.appendChild(actions);
      }

      els.songListContainer.appendChild(row);
    });
  }

  async function openSongListModal() {
    if (!els.songListModal) return;
    editingSongItemId = null;
    showSongListFeedback('', 'info');
    els.songListModal.classList.remove('hidden');

    if (songListItems.length === 0) {
      await initSongListFromLocalCache();
    }
    if (
      state.cloudUser &&
      window.DBVideoCloud &&
      typeof window.DBVideoCloud.loadSongList === 'function'
    ) {
      try {
        const cloudItems = await window.DBVideoCloud.loadSongList();
        if (Array.isArray(cloudItems)) {
          songListItems = cloudItems;
          await window.DBVideoProjects.saveSongListCache(songListItems).catch(() => {});
          updateSongListPendingBadge();
        }
      } catch (err) {
        console.warn('Error cargando Lista de Canciones desde Firebase:', err);
      }
    }
    renderSongListModal();
  }

  async function handleExportProjectJson() {
    try {
      const cleanName = (state.songTitle || '').trim() || 'Proyecto dB del Alma';
      const expectedFilename = `${sanitizeBaseName(cleanName)}_proyecto.json`;
      const isHeavyExport = estimateProjectTotalBytes() > LOCAL_SAVE_THRESHOLD_BYTES;
      let preselectedHandle = null;

      if (isHeavyExport && typeof window.showSaveFilePicker === 'function') {
        preselectedHandle = await pickLocalFileHandle(
          expectedFilename,
          'Respaldo completo de proyecto dB del Alma (.json)',
          'application/json',
          '.json'
        );
      }

      showAlert('Empaquetando proyecto completo (.json) con archivos multimedia...', 'info');
      const { jsonBlob, filename } = await buildProjectJsonBlob(
        cleanName,
        captureCanvasThumbnail(),
        collectSettingsSnapshot()
      );
      const saved = await saveBlobLocallyToPC(jsonBlob, filename, preselectedHandle, null);
      showAlert(
        `💾 Respaldo exportado en tu PC: "${saved.fileName}" (${(jsonBlob.size / (1024 * 1024)).toFixed(2)} MB).`,
        'success'
      );
    } catch (err) {
      console.error('Error exportando JSON:', err);
      showAlert(
        `No se pudo exportar el archivo .json: ${err instanceof Error ? err.message : String(err)}`,
        'error'
      );
    }
  }

  async function handleImportProjectJson(file) {
    if (!file) return;
    try {
      showAlert('Importando archivo de proyecto (.json)...', 'info');
      const text = await file.text();
      const parsed = JSON.parse(text);

      if (!parsed || parsed.app !== 'dBdelAlma-VideoStudio' || !parsed.settings) {
        throw new Error('Este archivo .json no corresponde a un proyecto de dB del Alma.');
      }

      const media = parsed.media || {};
      const [audioBlob, bgImageBlob, logoImageBlob] = await Promise.all([
        window.DBVideoProjects.dataUrlToBlob(media.audioDataUrl),
        window.DBVideoProjects.dataUrlToBlob(media.bgImageDataUrl),
        window.DBVideoProjects.dataUrlToBlob(media.logoImageDataUrl),
      ]);

      await applyLoadedProjectRecord({
        id: null,
        name: parsed.name || parsed.settings.songTitle || 'Proyecto importado',
        settings: parsed.settings,
        audioBlob,
        audioFileName: media.audioFileName || '',
        bgImageBlob,
        bgImageName: media.bgImageName || '',
        logoImageBlob,
        logoImageName: media.logoImageName || '',
      });
    } catch (err) {
      console.error('Error importando JSON:', err);
      showAlert(
        `No se pudo importar el proyecto: ${err instanceof Error ? err.message : String(err)}`,
        'error'
      );
    } finally {
      els.importProjectInput.value = '';
    }
  }

  // =========================================================================
  // MOTOR FFMPEG.WASM (ESCRITURA DE METADATOS MP4 PARA WINDOWS + FALLBACK WEBM->MP4)
  // =========================================================================
  let cachedFFmpeg = null;
  let currentFfmpegProgressHandler = null;

  function syncAttributesInputsFromState() {
    if (els.attrTitleInput) els.attrTitleInput.value = state.attrTitle;
    if (els.attrArtistInput) els.attrArtistInput.value = state.attrArtist;
    if (els.attrWritersInput) els.attrWritersInput.value = state.attrWriters;
    if (els.attrAlbumInput) els.attrAlbumInput.value = state.attrAlbum;
    if (els.attrYearInput) els.attrYearInput.value = new Date().getFullYear().toString();
    if (els.attrCommentInput) els.attrCommentInput.value = state.attrComment;
  }

  function buildFfmpegMetadataArgs() {
    const renderYear = new Date().getFullYear().toString();
    if (els.attrYearInput) els.attrYearInput.value = renderYear;

    const titleVal = (state.attrTitle || state.songTitle || '').trim();
    const artistVal = (state.attrArtist || '').trim();
    const writersVal = (state.attrWriters || '').trim();
    const albumVal = (state.attrAlbum || '').trim();
    const commentVal = (state.attrComment || '').trim();

    const args = [];
    if (titleVal) args.push('-metadata', `title=${titleVal}`);
    if (artistVal) args.push('-metadata', `artist=${artistVal}`);
    if (writersVal) {
      args.push('-metadata', `composer=${writersVal}`);
      args.push('-metadata', `writer=${writersVal}`);
    }
    args.push('-metadata', `date=${renderYear}`);
    if (commentVal) args.push('-metadata', `comment=${commentVal}`);
    // Solo incluir album si no está vacío para que quede limpio en Windows Explorer
    if (albumVal) {
      args.push('-metadata', `album=${albumVal}`);
    }
    return args;
  }

  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) {
        if (existing.dataset.loaded === 'true') {
          resolve();
          return;
        }
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', () => reject(new Error(`No se pudo cargar ${src}`)), {
          once: true,
        });
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.crossOrigin = 'anonymous';
      s.onload = () => {
        s.dataset.loaded = 'true';
        resolve();
      };
      s.onerror = () => {
        s.remove();
        reject(new Error(`No se pudo cargar ${src}`));
      };
      document.head.appendChild(s);
    });
  }

  async function loadScriptFromCdns(urls) {
    let lastErr = null;
    for (const url of urls) {
      try {
        await loadScriptOnce(url);
        return;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error('No se pudo cargar el script de FFmpeg desde ningún CDN.');
  }

  async function fetchToSameOriginBlobUrl(urls, mimeType) {
    const candidates = Array.isArray(urls) ? urls : [urls];
    let lastErr = null;
    for (const url of candidates) {
      try {
        const res = await fetch(url, { mode: 'cors' });
        if (!res.ok) throw new Error(`HTTP ${res.status} al descargar ${url}`);
        const buf = await res.arrayBuffer();
        return URL.createObjectURL(new Blob([buf], { type: mimeType }));
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error(`No se pudo descargar recurso (${mimeType}) desde ningún CDN.`);
  }

  async function getReadyFFmpeg(onProgress, basePct, spanPct) {
    // 100% compatible con GitHub Pages y hosting estático SIN SharedArrayBuffer ni cabeceras COOP/COEP:
    // Usa @ffmpeg/core@0.12.6 single-thread (dist/esm) + worker 814.ffmpeg.js como Blob URLs del mismo origen.
    await loadScriptFromCdns([
      'https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/umd/ffmpeg.js',
      'https://unpkg.com/@ffmpeg/ffmpeg@0.12.10/dist/umd/ffmpeg.js',
    ]);

    const FFmpegNS = window.FFmpegWASM;
    if (!FFmpegNS || !FFmpegNS.FFmpeg) {
      throw new Error('FFmpeg.wasm no se inicializó correctamente.');
    }

    if (!cachedFFmpeg) {
      const ffmpeg = new FFmpegNS.FFmpeg();
      let classWorkerURL = null;
      let coreURL = null;
      let wasmURL = null;

      try {
        // Worker UMD autocontenido + núcleo single-thread ESM (requerido porque classWorkerURL usa Worker { type: 'module' })
        [classWorkerURL, coreURL, wasmURL] = await Promise.all([
          fetchToSameOriginBlobUrl(
            [
              'https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/umd/814.ffmpeg.js',
              'https://unpkg.com/@ffmpeg/ffmpeg@0.12.10/dist/umd/814.ffmpeg.js',
            ],
            'text/javascript'
          ),
          fetchToSameOriginBlobUrl(
            [
              'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.js',
              'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.js',
            ],
            'text/javascript'
          ),
          fetchToSameOriginBlobUrl(
            [
              'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.wasm',
              'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.wasm',
            ],
            'application/wasm'
          ),
        ]);

        await ffmpeg.load({ classWorkerURL, coreURL, wasmURL });
      } catch (err) {
        if (classWorkerURL) URL.revokeObjectURL(classWorkerURL);
        if (coreURL) URL.revokeObjectURL(coreURL);
        if (wasmURL) URL.revokeObjectURL(wasmURL);
        throw err;
      }

      ffmpeg.on('progress', (ev) => {
        if (typeof currentFfmpegProgressHandler === 'function') {
          currentFfmpegProgressHandler(ev);
        }
      });
      cachedFFmpeg = ffmpeg;
    }

    currentFfmpegProgressHandler = ({ progress }) => {
      const pct = Math.min(99, Math.round(basePct + (progress || 0) * spanPct));
      onProgress(pct, `Escribiendo metadatos y finalizando .MP4... ${pct}%`);
    };

    return cachedFFmpeg;
  }

  /**
   * Inyecta los metadatos MP4/QuickTime (Título, Artista, Writers, Año, Comentarios y Álbum opcional)
   * usando stream copy (-c copy, sin pérdida de calidad y en ~1 segundo).
   */
  async function applyMp4MetadataWithFFmpeg(mp4Blob, onProgress) {
    onProgress(90, 'Cargando FFmpeg.wasm para grabar Atributos MP4...');
    const ffmpeg = await getReadyFFmpeg(onProgress, 92, 7);

    onProgress(94, 'Incrustando atributos (Título, Artista, Writers, Año, Contacto)...');
    const inputBytes = new Uint8Array(await mp4Blob.arrayBuffer());
    const metaArgs = buildFfmpegMetadataArgs();

    await ffmpeg.writeFile('input.mp4', inputBytes);
    await ffmpeg.exec([
      '-i',
      'input.mp4',
      '-map',
      '0',
      '-c',
      'copy',
      '-movflags',
      '+faststart+use_metadata_tags',
      ...metaArgs,
      'output.mp4',
    ]);
    const outData = await ffmpeg.readFile('output.mp4');
    await ffmpeg.deleteFile('input.mp4').catch(() => {});
    await ffmpeg.deleteFile('output.mp4').catch(() => {});

    return new Blob([outData], { type: 'video/mp4' });
  }

  async function transcodeWebmToMp4WithFFmpeg(webmBlob, onProgress) {
    onProgress(76, 'Cargando motor FFmpeg.wasm para convertir a MP4 y grabar Atributos...');
    const ffmpeg = await getReadyFFmpeg(onProgress, 78, 21);

    onProgress(80, 'Transcodificando video, audio y atributos a .MP4...');
    const inputBytes = new Uint8Array(await webmBlob.arrayBuffer());
    const metaArgs = buildFfmpegMetadataArgs();

    await ffmpeg.writeFile('input.webm', inputBytes);
    await ffmpeg.exec([
      '-i',
      'input.webm',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-movflags',
      '+faststart+use_metadata_tags',
      ...metaArgs,
      'output.mp4',
    ]);
    const outData = await ffmpeg.readFile('output.mp4');
    await ffmpeg.deleteFile('input.webm').catch(() => {});
    await ffmpeg.deleteFile('output.mp4').catch(() => {});

    return new Blob([outData], { type: 'video/mp4' });
  }

  // =========================================================================
  // RENDERIZADO Y DESCARGA DE VIDEO (.MP4) CON AUDIO SINCRONIZADO
  // =========================================================================
  function setExportProgress(percent, message) {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    els.progressPanel.classList.remove('hidden');
    els.progressFill.style.width = `${clamped}%`;
    els.progressPercent.textContent = `${clamped}%`;
    els.progressStatus.textContent = message;
  }

  function setControlsDisabled(disabled) {
    const inputs = document.querySelectorAll(
      '.controls-panel input, .controls-panel select, .controls-panel textarea, .controls-panel button'
    );
    inputs.forEach((el) => {
      // Permitir siempre minimizar/expandir la columna y el dock de iconos incluso durante exportación
      if (
        el.classList.contains('controls-collapse-all-btn') ||
        el.classList.contains('rail-dock-btn')
      ) {
        return;
      }
      if (
        !disabled &&
        (el === els.btnTrim45 ||
          el === els.btnTrim60 ||
          el === els.btnTrimFull ||
          el === els.trimStart ||
          el === els.trimEnd)
      ) {
        el.disabled = !state.audioBuffer;
      } else {
        el.disabled = disabled;
      }
    });
    els.btnPreview.disabled = disabled || !state.audioBuffer;
    els.btnExport.disabled = disabled || !state.audioBuffer;
    els.btnCancelExport.classList.toggle('hidden', !disabled);
    els.previewScrubber.disabled = disabled || !state.audioBuffer;
    els.btnSkipBack.disabled = disabled || !state.audioBuffer;
    els.btnSkipForward.disabled = disabled || !state.audioBuffer;
    syncEffectDurationAvailability();
    if (!disabled) {
      syncTitleStyleControlsUI();
      syncNoteControlsUI();
      syncCtaSubControls();
    }
  }

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    const revokeDelayMs = blob && blob.size > LOCAL_SAVE_THRESHOLD_BYTES ? 15000 : 2500;
    setTimeout(() => {
      if (a.parentNode) document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, revokeDelayMs);
  }

  async function startExportMp4() {
    if (!state.audioBuffer || state.isExporting) return;

    const duration = Math.max(1, state.trimEnd - state.trimStart);
    const filename = sanitizeFilename(state.songTitle, state.format);
    const videoBitrate = state.quality === '1080' ? 8_500_000 : 4_800_000;
    // 128 kbps es el bitrate AAC universalmente soportado por Windows Media Foundation a 48 kHz
    const audioBitrate = 128_000;
    const exportProfiles = await buildSupportedExportProfiles(
      els.canvas.width,
      els.canvas.height,
      videoBitrate,
      audioBitrate
    );

    if (exportProfiles.length === 0) {
      showAlert(
        'Tu navegador no soporta MediaRecorder para exportar video. Usa Google Chrome o Microsoft Edge actualizado.',
        'error'
      );
      return;
    }

    stopPlayback(true);
    showAlert('', 'info');

    const estimatedMp4Bytes = ((videoBitrate + audioBitrate) / 8) * duration;
    const isExpectedHeavyMp4 = estimatedMp4Bytes > LOCAL_SAVE_THRESHOLD_BYTES;

    // Si el video estimado supera 30 MB y Chrome/Edge soporta File System Access API,
    // pedir la carpeta/archivo destino ahora (con gesto de clic activo) para guardar directo en disco.
    let directDiskHandle = null;
    if (isExpectedHeavyMp4 && typeof window.showSaveFilePicker === 'function') {
      showAlert(
        `El video estimado supera los 30 MB (~${(estimatedMp4Bytes / (1024 * 1024)).toFixed(0)} MB). Elige dónde guardarlo directamente en tu PC (o cancela para descarga automática).`,
        'info'
      );
      directDiskHandle = await pickLocalFileHandle(filename, 'Video MP4', 'video/mp4', '.mp4');
    }

    state.isExporting = true;
    state.exportCancelled = false;
    activeTrimDuration = duration;
    setControlsDisabled(true);
    setPlaybackStatus(`Renderizando ${filename}...`, 'recording');
    setExportProgress(0, 'Iniciando captura de video y audio sincronizado...');

    let exportStream = null;
    let exportAudioCtx = null;
    let opfsTemp = null;
    let opfsWriteFailed = false;

    const cleanupAttemptResources = async () => {
      if (exportSafetyTimer) {
        clearInterval(exportSafetyTimer);
        exportSafetyTimer = null;
      }
      if (activeSource) {
        try {
          activeSource.stop();
        } catch {
          // Ya detenido
        }
        activeSource = null;
      }
      if (activeRecorder && activeRecorder.state !== 'inactive') {
        try {
          activeRecorder.stop();
        } catch {
          // Ya inactivo
        }
      }
      activeRecorder = null;
      if (exportStream) {
        exportStream.getTracks().forEach((t) => t.stop());
        exportStream = null;
      }
      if (exportAudioCtx) {
        await exportAudioCtx.close().catch(() => {});
        exportAudioCtx = null;
      }
      if (opfsTemp) {
        await opfsTemp.writable.abort().catch(() => {});
        await opfsTemp.cleanup();
        opfsTemp = null;
      }
    };

    try {
      let chosenMime = exportProfiles[0].mimeType;
      let isNativeMp4 = exportProfiles[0].isNativeMp4;
      let chunks = [];
      let streamedBytes = 0;
      let streamWriteChain = Promise.resolve();
      let recordedSuccessfully = false;
      let lastEncoderError = null;

      for (let pIdx = 0; pIdx < exportProfiles.length; pIdx += 1) {
        if (state.exportCancelled) break;
        const profile = exportProfiles[pIdx];
        chosenMime = profile.mimeType;
        isNativeMp4 = profile.isNativeMp4;
        chunks = [];
        streamedBytes = 0;
        streamWriteChain = Promise.resolve();
        opfsWriteFailed = false;

        const useOpfsDiskBuffer = Boolean(
          isNativeMp4 && estimatedMp4Bytes > STREAM_TO_DISK_THRESHOLD_BYTES
        );

        try {
          setExportProgress(
            0,
            pIdx > 0
              ? `Ajustando codificador compatible (${profile.label})...`
              : useOpfsDiskBuffer
                ? 'Iniciando grabación con búfer en disco local (sin saturar RAM)...'
                : 'Iniciando captura de video y audio sincronizado...'
          );

          if (useOpfsDiskBuffer) {
            opfsTemp = await createTempOpfsStream(`db_export_${Date.now()}.mp4`);
          }

          const AC = window.AudioContext || window.webkitAudioContext;
          try {
            // Forzar 48 kHz estándar para evitar EncodingError de AAC en PCs con audio a 96/192 kHz
            exportAudioCtx = new AC({ sampleRate: 48000 });
          } catch {
            exportAudioCtx = new AC();
          }
          if (exportAudioCtx.state === 'suspended') {
            await exportAudioCtx.resume();
          }

          const source = exportAudioCtx.createBufferSource();
          source.buffer = state.audioBuffer;

          const analyser = createReactiveAnalyser(exportAudioCtx);
          const gainNode = exportAudioCtx.createGain();
          const dest = exportAudioCtx.createMediaStreamDestination();

          source.connect(analyser);
          analyser.connect(gainNode);
          gainNode.connect(dest);

          if (els.monitorAudioExport.checked) {
            gainNode.connect(exportAudioCtx.destination);
          }

          const videoStream = els.canvas.captureStream(30);
          exportStream = new MediaStream([
            ...videoStream.getVideoTracks(),
            ...dest.stream.getAudioTracks(),
          ]);

          const recorderOpts = { mimeType: chosenMime };
          if (profile.videoBitsPerSecond) {
            recorderOpts.videoBitsPerSecond = profile.videoBitsPerSecond;
          }
          if (profile.audioBitsPerSecond) {
            recorderOpts.audioBitsPerSecond = profile.audioBitsPerSecond;
          }
          const recorder = new MediaRecorder(exportStream, recorderOpts);
          activeRecorder = recorder;

          recorder.ondataavailable = (e) => {
            if (!e.data || e.data.size <= 0) return;
            if (opfsTemp && !opfsWriteFailed) {
              const piece = e.data;
              streamedBytes += piece.size;
              streamWriteChain = streamWriteChain
                .then(() => opfsTemp.writable.write(piece))
                .catch((writeErr) => {
                  console.warn('Error escribiendo fragmento en OPFS, cambiando a memoria:', writeErr);
                  opfsWriteFailed = true;
                  chunks.push(piece);
                });
            } else {
              chunks.push(e.data);
            }
          };

          let recorderFailedErr = null;
          let abortLoopEarly = null;
          const recordingFinished = new Promise((resolve, reject) => {
            recorder.onstop = () => {
              if (recorderFailedErr) reject(recorderFailedErr);
              else resolve();
            };
            recorder.onerror = (e) => {
              recorderFailedErr = e.error || new Error('Error grabando el video.');
              if (abortLoopEarly) abortLoopEarly();
              reject(recorderFailedErr);
            };
          });

          activeSource = source;
          activeAnalyser = analyser;
          activeFreqData = new Uint8Array(analyser.frequencyBinCount);
          activeTimeData = new Uint8Array(analyser.fftSize);

          renderFrame(0, duration, true);

          const startAt = exportAudioCtx.currentTime + 0.05;
          const introDur =
            state.introEffect === 'none' ? 0 : Math.min(state.introDuration, duration * 0.5);
          const outroDur =
            state.outroEffect === 'none' ? 0 : Math.min(state.outroDuration, duration * 0.5);

          if (introDur > 0) {
            gainNode.gain.setValueAtTime(0.001, startAt);
            gainNode.gain.linearRampToValueAtTime(1, startAt + Math.max(0.05, introDur * 0.65));
          } else {
            gainNode.gain.setValueAtTime(1, startAt);
          }

          if (outroDur > 0) {
            gainNode.gain.setValueAtTime(1, startAt + Math.max(0.1, duration - outroDur));
            gainNode.gain.linearRampToValueAtTime(0.001, startAt + duration);
          }

          recorder.start(250);
          source.start(startAt, state.trimStart, duration);

          await new Promise((resolveLoop) => {
            let stopped = false;

            const finishCapture = () => {
              if (stopped) return;
              stopped = true;
              if (exportSafetyTimer) {
                clearInterval(exportSafetyTimer);
                exportSafetyTimer = null;
              }
              try {
                source.stop();
              } catch {
                // Ya finalizado
              }
              if (recorder.state !== 'inactive') {
                try {
                  recorder.stop();
                } catch {
                  // Ya detenido por error
                }
              }
              resolveLoop();
            };

            abortLoopEarly = finishCapture;

            const stepFrame = () => {
              if (stopped) return;
              if (state.exportCancelled || recorderFailedErr) {
                finishCapture();
                return;
              }

              const elapsed = Math.max(0, exportAudioCtx.currentTime - startAt);
              const clampedElapsed = Math.min(elapsed, duration);
              renderFrame(clampedElapsed, duration, true);

              updateScrubberUI(clampedElapsed, duration);
              const ratio = Math.min(1, clampedElapsed / duration);
              const maxCapturePct = isNativeMp4 ? 88 : 74;
              const pct = Math.round(ratio * maxCapturePct);
              setExportProgress(
                pct,
                `Renderizando video y audio... (${formatTime(clampedElapsed)} / ${formatTime(duration)})`
              );

              if (elapsed >= duration + 0.08) {
                finishCapture();
              }
            };

            exportSafetyTimer = setInterval(stepFrame, 33);
            source.onended = () => {
              renderFrame(duration, duration, true);
              setTimeout(finishCapture, 120);
            };
          });

          await recordingFinished;
          recordedSuccessfully = true;
          break;
        } catch (attemptErr) {
          lastEncoderError = attemptErr;
          const errName = attemptErr && attemptErr.name ? attemptErr.name : '';
          const errMsg = attemptErr && attemptErr.message ? attemptErr.message : String(attemptErr);
          const isEncoderConfigErr =
            errName === 'EncodingError' ||
            errName === 'NotSupportedError' ||
            errMsg.toLowerCase().includes('encoder configuration') ||
            errMsg.toLowerCase().includes('not supported');

          await cleanupAttemptResources();

          if (isEncoderConfigErr && pIdx < exportProfiles.length - 1 && !state.exportCancelled) {
            console.warn(
              `[Export] Codificador "${profile.label}" no soportado para ${els.canvas.width}x${els.canvas.height}, probando siguiente respaldo...`,
              attemptErr
            );
            continue;
          }
          throw attemptErr;
        }
      }

      if (!recordedSuccessfully && !state.exportCancelled) {
        throw lastEncoderError || new Error('Ningún codificador de video compatible pudo iniciar.');
      }

      if (opfsTemp) {
        await streamWriteChain;
        if (state.exportCancelled) {
          await opfsTemp.writable.abort().catch(() => {});
          await opfsTemp.cleanup();
          opfsTemp = null;
          showAlert('Renderizado cancelado.', 'info');
          els.progressPanel.classList.add('hidden');
          return;
        }
        if (!opfsWriteFailed) {
          await opfsTemp.writable.close();
          const diskBackedFile = await opfsTemp.fileHandle.getFile();
          const tempCleanupRef = opfsTemp;
          opfsTemp = null;
          setExportProgress(96, `Guardando ${filename} en tu PC...`);
          const saveRes = await saveBlobLocallyToPC(
            diskBackedFile,
            filename,
            directDiskHandle,
            null
          );
          if (saveRes.method === 'fsa') {
            await tempCleanupRef.cleanup();
          } else {
            // Dar margen al navegador para completar la descarga desde el archivo en disco
            setTimeout(() => {
              tempCleanupRef.cleanup();
            }, 60000);
          }
          const finalSizeMB = ((diskBackedFile.size || streamedBytes) / (1024 * 1024)).toFixed(1);
          setExportProgress(100, `¡Listo! Guardado en tu PC: ${saveRes.fileName}`);
          showAlert(
            `💾 Video mayor a 30 MB guardado directamente en tu PC: "${saveRes.fileName}" (${finalSizeMB} MB) mediante búfer en disco (sin saturar la RAM).`,
            'success'
          );
          return;
        } else {
          await opfsTemp.writable.abort().catch(() => {});
          await opfsTemp.cleanup();
          opfsTemp = null;
        }
      }

      if (state.exportCancelled) {
        showAlert('Renderizado cancelado.', 'info');
        els.progressPanel.classList.add('hidden');
        return;
      }

      const rawBlob = new Blob(chunks, { type: chosenMime });
      let finalMp4Blob = rawBlob;
      let metadataEmbedded = false;

      if (isNativeMp4) {
        try {
          finalMp4Blob = await applyMp4MetadataWithFFmpeg(rawBlob, (pct, msg) => {
            setExportProgress(pct, msg);
          });
          metadataEmbedded = true;
        } catch (metaErr) {
          console.warn('No se pudieron incrustar metadatos con FFmpeg.wasm, se descarga MP4 nativo:', metaErr);
          finalMp4Blob = rawBlob;
        }
      } else {
        try {
          finalMp4Blob = await transcodeWebmToMp4WithFFmpeg(rawBlob, (pct, msg) => {
            setExportProgress(pct, msg);
          });
          metadataEmbedded = true;
        } catch (ffErr) {
          console.error('Error FFmpeg.wasm:', ffErr);
          const fallbackName = filename.replace(/\.mp4$/i, '.webm');
          triggerBlobDownload(rawBlob, fallbackName);
          showAlert(
            `No se pudo cargar FFmpeg.wasm para convertir a MP4 (${ffErr.message}). Se descargó en formato ${fallbackName}.`,
            'error'
          );
          return;
        }
      }

      const finalSizeMB = (finalMp4Blob.size / (1024 * 1024)).toFixed(1);
      const isFinalHeavyMp4 = finalMp4Blob.size > LOCAL_SAVE_THRESHOLD_BYTES;

      if (directDiskHandle || isFinalHeavyMp4) {
        setExportProgress(100, `¡Listo! Guardando ${filename} en tu PC...`);
        const saveRes = await saveBlobLocallyToPC(finalMp4Blob, filename, directDiskHandle, null);
        const metaNote = metadataEmbedded
          ? ' con atributos MP4 incrustados'
          : ' (sin metadatos FFmpeg.wasm)';
        showAlert(
          isFinalHeavyMp4
            ? `💾 Video mayor a 30 MB guardado directamente en tu PC: "${saveRes.fileName}" (${finalSizeMB} MB)${metaNote}.`
            : `💾 Video guardado directamente en tu PC: "${saveRes.fileName}" (${finalSizeMB} MB)${metaNote}.`,
          'success'
        );
      } else {
        setExportProgress(100, `¡Listo! Descargando ${filename}...`);
        triggerBlobDownload(finalMp4Blob, filename);
        showAlert(
          metadataEmbedded
            ? `¡Video exportado con atributos MP4 incrustados! Se descargó "${filename}" (${finalSizeMB} MB) listo para YouTube y Windows.`
            : `¡Video exportado! Se descargó "${filename}" (${finalSizeMB} MB). (No hubo conexión para incrustar metadatos con FFmpeg.wasm).`,
          'success'
        );
      }
    } catch (err) {
      if (opfsTemp) {
        await opfsTemp.writable.abort().catch(() => {});
        await opfsTemp.cleanup();
        opfsTemp = null;
      }
      console.error('Error en exportación:', err);
      showAlert(
        `Ocurrió un error al renderizar el video: ${err instanceof Error ? err.message : String(err)}`,
        'error'
      );
    } finally {
      if (exportSafetyTimer) {
        clearInterval(exportSafetyTimer);
        exportSafetyTimer = null;
      }
      if (exportStream) {
        exportStream.getTracks().forEach((t) => t.stop());
      }
      if (exportAudioCtx) {
        exportAudioCtx.close().catch(() => {});
      }
      activeRecorder = null;
      activeSource = null;
      activeAnalyser = null;
      activeFreqData = null;
      activeTimeData = null;
      state.isExporting = false;
      state.exportCancelled = false;
      state.previewOffsetSec = 0;
      setControlsDisabled(false);
      updateScrubberUI(0, getSelectedDuration());
      setPlaybackStatus('Listo — Puedes volver a previsualizar o exportar otro formato', 'idle');
    }
  }

  // =========================================================================
  // CONEXIÓN DE EVENTOS DE LA INTERFAZ
  // =========================================================================
  function bindEvents() {
    // Autenticación con Google para sincronización en la nube (Firebase)
    if (els.btnCloudSignIn) {
      els.btnCloudSignIn.addEventListener('click', async () => {
        if (!window.DBVideoCloud) {
          showAlert('Conectando con Firebase, inténtalo de nuevo en un segundo...', 'info');
          return;
        }
        els.btnCloudSignIn.disabled = true;
        try {
          const user = await window.DBVideoCloud.signInWithGoogle();
          if (user) {
            showAlert(
              `☁️ Sesión iniciada como ${user.displayName || user.email}. Tus proyectos se guardarán en la nube.`,
              'success'
            );
          }
        } catch (err) {
          showAlert(
            err instanceof Error ? err.message : 'No se pudo iniciar sesión con Google.',
            'error'
          );
        } finally {
          els.btnCloudSignIn.disabled = false;
        }
      });
    }

    if (els.btnCloudSignOut) {
      els.btnCloudSignOut.addEventListener('click', async () => {
        if (!window.DBVideoCloud) return;
        await window.DBVideoCloud.signOutUser().catch(() => {});
        showAlert(
          'Sesión cerrada. Tus proyectos guardados localmente en IndexedDB siguen disponibles.',
          'info'
        );
      });
    }

    // Proyectos Guardados (Firebase Nube + IndexedDB caché + Guardar como Nuevo + JSON)
    els.btnSaveProject.addEventListener('click', () => handleSaveProject(false));
    els.btnSaveAsNewProject.addEventListener('click', () => handleSaveProject(true));
    els.btnOpenProjects.addEventListener('click', openProjectsModal);
    els.btnCloseProjectsModal.addEventListener('click', () => {
      els.projectsModal.classList.add('hidden');
    });
    els.projectsModal.addEventListener('click', (e) => {
      if (e.target === els.projectsModal) {
        els.projectsModal.classList.add('hidden');
      }
    });
    if (els.projectsSearchInput) {
      els.projectsSearchInput.addEventListener('input', renderProjectsModalList);
    }

    // Listado de Canciones (Repertorio / Importar .TXT)
    if (els.btnOpenSongList) {
      els.btnOpenSongList.addEventListener('click', openSongListModal);
    }
    if (els.btnCloseSongListModal) {
      els.btnCloseSongListModal.addEventListener('click', () => {
        els.songListModal.classList.add('hidden');
      });
    }
    if (els.songListModal) {
      els.songListModal.addEventListener('click', (e) => {
        if (e.target === els.songListModal) {
          els.songListModal.classList.add('hidden');
        }
      });
    }
    if (els.importSongListTxtInput) {
      els.importSongListTxtInput.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          const text = await file.text();
          await importSongsFromRawText(text);
        } catch (err) {
          showSongListFeedback(
            `No se pudo leer el archivo .txt: ${err instanceof Error ? err.message : String(err)}`,
            'error'
          );
        } finally {
          els.importSongListTxtInput.value = '';
        }
      });
    }
    if (els.btnTogglePasteSongs && els.songListPastePanel) {
      els.btnTogglePasteSongs.addEventListener('click', () => {
        els.songListPastePanel.classList.toggle('hidden');
        if (!els.songListPastePanel.classList.contains('hidden') && els.songListPasteTextarea) {
          els.songListPasteTextarea.focus();
        }
      });
    }
    if (els.btnCancelPasteSongs && els.songListPastePanel) {
      els.btnCancelPasteSongs.addEventListener('click', () => {
        els.songListPastePanel.classList.add('hidden');
        if (els.songListPasteTextarea) els.songListPasteTextarea.value = '';
      });
    }
    if (els.btnConfirmPasteSongs && els.songListPasteTextarea) {
      els.btnConfirmPasteSongs.addEventListener('click', async () => {
        const raw = els.songListPasteTextarea.value || '';
        const res = await importSongsFromRawText(raw);
        if (res.added > 0 || res.skipped > 0) {
          els.songListPasteTextarea.value = '';
          if (els.songListPastePanel) els.songListPastePanel.classList.add('hidden');
        }
      });
    }
    if (els.btnExportSongListTxt) {
      els.btnExportSongListTxt.addEventListener('click', exportSongListToTxt);
    }
    if (els.songListAddForm) {
      els.songListAddForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const title = (els.newSongTitleInput ? els.newSongTitleInput.value : '')
          .replace(/\s+/g, ' ')
          .trim();
        const note = (els.newSongNoteInput ? els.newSongNoteInput.value : '')
          .replace(/\s+/g, ' ')
          .trim();
        if (!title) {
          showSongListFeedback('Escribe el título de la canción para agregarla.', 'error');
          if (els.newSongTitleInput) els.newSongTitleInput.focus();
          return;
        }
        const key = normalizeSongTitleKey(title);
        if (songListItems.some((s) => normalizeSongTitleKey(s.title) === key)) {
          showSongListFeedback(`"${title}" ya está en tu listado de canciones.`, 'info');
          return;
        }
        const now = Date.now();
        const nextItem = {
          id: `song_${now}_${Math.random().toString(36).slice(2, 6)}`,
          title: title.slice(0, 160),
          note: note.slice(0, 300),
          done: false,
          createdAt: now,
          updatedAt: now,
        };
        if (els.newSongTitleInput) els.newSongTitleInput.value = '';
        if (els.newSongNoteInput) els.newSongNoteInput.value = '';
        await persistSongList([nextItem, ...songListItems]);
        showSongListFeedback(`Canción "${nextItem.title}" agregada a tu listado.`, 'success');
      });
    }
    if (els.songListSearchInput) {
      els.songListSearchInput.addEventListener('input', renderSongListModal);
    }
    if (els.songListFilterTabs) {
      els.songListFilterTabs.querySelectorAll('[data-song-filter]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeSongListFilter = btn.dataset.songFilter || 'all';
          renderSongListModal();
        });
      });
    }

    els.btnExportProject.addEventListener('click', handleExportProjectJson);
    els.importProjectInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleImportProjectJson(file);
    });

    // Formato y resolución
    [els.btnFormat16x9, els.btnFormat9x16].forEach((btn) => {
      btn.addEventListener('click', () => {
        state.format = btn.dataset.format;
        els.btnFormat16x9.classList.toggle('active', state.format === '16:9');
        els.btnFormat9x16.classList.toggle('active', state.format === '9:16');
        updateCanvasResolutionAndUI();
      });
    });

    els.qualitySelect.addEventListener('change', () => {
      state.quality = els.qualitySelect.value;
      updateCanvasResolutionAndUI();
    });

    els.showSafeZoneGuide.addEventListener('change', () => {
      state.showSafeZoneGuide = els.showSafeZoneGuide.checked;
    });

    // Audio y recorte
    els.audioInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleAudioFile(file);
    });

    els.trimStart.addEventListener('input', () => {
      state.trimStart = parseFloat(els.trimStart.value) || 0;
      if (state.trimEnd <= state.trimStart + 1 && state.audioBuffer) {
        state.trimEnd = Math.min(state.audioBuffer.duration, state.trimStart + 1);
      }
      state.previewOffsetSec = 0;
      updateTrimUI();
    });

    els.trimEnd.addEventListener('input', () => {
      state.trimEnd = parseFloat(els.trimEnd.value) || 0;
      if (state.trimEnd <= state.trimStart + 1) {
        state.trimStart = Math.max(0, state.trimEnd - 1);
      }
      updateTrimUI();
    });

    els.btnTrim45.addEventListener('click', () => {
      if (!state.audioBuffer) return;
      state.trimEnd = Math.min(state.audioBuffer.duration, state.trimStart + 45);
      updateTrimUI();
    });

    els.btnTrim60.addEventListener('click', () => {
      if (!state.audioBuffer) return;
      state.trimEnd = Math.min(state.audioBuffer.duration, state.trimStart + 60);
      updateTrimUI();
    });

    els.btnTrimFull.addEventListener('click', () => {
      if (!state.audioBuffer) return;
      state.trimStart = 0;
      state.trimEnd = state.audioBuffer.duration;
      updateTrimUI();
    });

    // Imagen de fondo + X/Y/Zoom + Ken Burns
    els.bgImageInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      els.bgImageLabel.textContent = file.name;
      state.bgImageBlob = file;
      state.bgImageName = file.name;
      state.dirtyBgImage = true;
      try {
        state.bgImage = await loadImageFromBlob(file);
      } catch {
        showAlert('No se pudo leer la imagen de fondo.', 'error');
      }
    });

    els.bgPosX.addEventListener('input', () => {
      state.bgPosX = Number(els.bgPosX.value);
      els.bgPosXVal.textContent = `${state.bgPosX}%`;
    });

    els.bgPosY.addEventListener('input', () => {
      state.bgPosY = Number(els.bgPosY.value);
      els.bgPosYVal.textContent = `${state.bgPosY}%`;
    });

    els.bgZoom.addEventListener('input', () => {
      state.bgZoom = Number(els.bgZoom.value);
      els.bgZoomVal.textContent = `${state.bgZoom}%`;
    });

    els.kenBurnsToggle.addEventListener('change', () => {
      state.kenBurns = els.kenBurnsToggle.checked;
    });

    els.btnResetBg.addEventListener('click', () => {
      state.bgPosX = 0;
      state.bgPosY = 0;
      state.bgZoom = 100;
      els.bgPosX.value = '0';
      els.bgPosY.value = '0';
      els.bgZoom.value = '100';
      els.bgPosXVal.textContent = '0%';
      els.bgPosYVal.textContent = '0%';
      els.bgZoomVal.textContent = '100%';
    });

    // Onda interactiva (arrastre táctil y con ratón en recorte)
    setupWaveformTouchAndMouseTrim();

    // Visualizador (51 estilos con buscador rápido por nombre + flechas ◀ ▶)
    visualizerPickerApi = createSearchableVisualizerPicker({
      container: els.visualizerStylePicker,
      catalog: window.DBVideoVisualizer.VISUALIZER_CATALOG,
      initialId: state.visualizerStyle,
      onSelect: (styleId) => {
        state.visualizerStyle = styleId;
        syncDualColorControlsUI();
      },
    });

    els.waveScaleSlider.addEventListener('input', () => {
      state.waveScale = Number(els.waveScaleSlider.value);
      els.waveScaleVal.textContent = `${state.waveScale}%`;
    });

    els.wavePosYSlider.addEventListener('input', () => {
      const val = Number(els.wavePosYSlider.value);
      if (state.format === '9:16') {
        state.wavePosY9x16 = val;
      } else {
        state.wavePosY16x9 = val;
      }
      els.wavePosYVal.textContent = `${val}%`;
    });

    els.btnResetWavePosY.addEventListener('click', () => {
      const defaultVal = state.format === '9:16' ? 30 : 10;
      if (state.format === '9:16') {
        state.wavePosY9x16 = defaultVal;
      } else {
        state.wavePosY16x9 = defaultVal;
      }
      els.wavePosYSlider.value = String(defaultVal);
      els.wavePosYVal.textContent = `${defaultVal}%`;
    });

    els.accentPicker.querySelectorAll('.accent-swatch').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.accentKey = btn.dataset.accent;
        syncAccentPickerUI();
    syncDualColorControlsUI();
        if (state.audioBuffer) drawWaveformPreview();
      });
    });

    if (els.customAccentInput) {
      const applyCustomColor = () => {
        state.customAccentHex = normalizeHexColor(els.customAccentInput.value, '#f43f5e');
        state.accentKey = 'custom';
        syncAccentPickerUI();
    syncDualColorControlsUI();
        if (state.audioBuffer) drawWaveformPreview();
      };
      els.customAccentInput.addEventListener('input', applyCustomColor);
      els.customAccentInput.addEventListener('change', applyCustomColor);
    }

    if (els.dualColorTopInput) {
      const applyDualTop = () => {
        state.dualColorTop = normalizeHexColor(els.dualColorTopInput.value, '#ff0000');
        syncDualColorControlsUI();
      };
      els.dualColorTopInput.addEventListener('input', applyDualTop);
      els.dualColorTopInput.addEventListener('change', applyDualTop);
    }

    if (els.dualColorBottomInput) {
      const applyDualBottom = () => {
        state.dualColorBottom = normalizeHexColor(els.dualColorBottomInput.value, '#0066ff');
        syncDualColorControlsUI();
      };
      els.dualColorBottomInput.addEventListener('input', applyDualBottom);
      els.dualColorBottomInput.addEventListener('change', applyDualBottom);
    }

    // Tipografía y textos (Selector estilo Word: Google Fonts + Fuentes instaladas en PC, sin toUpperCase!)
    titleFontPickerApi = window.DBFontPicker.createWordFontPicker({
      container: els.titleFontPicker,
      initialFont: state.titleFont,
      onSelect: (family) => {
        state.titleFont = family;
      },
      onStatus: (msg, type) => showAlert(msg, type),
    });

    if (els.noteFontPicker) {
      noteFontPickerApi = window.DBFontPicker.createWordFontPicker({
        container: els.noteFontPicker,
        initialFont: state.noteFont,
        onSelect: (family) => {
          state.noteFont = family;
        },
        onStatus: (msg, type) => showAlert(msg, type),
      });
    }

    channelFontPickerApi = window.DBFontPicker.createWordFontPicker({
      container: els.channelFontPicker,
      initialFont: state.channelFont,
      onSelect: (family) => {
        state.channelFont = family;
      },
      onStatus: (msg, type) => showAlert(msg, type),
    });

    els.songTitleInput.addEventListener('input', () => {
      state.songTitle = els.songTitleInput.value;
      if (!state.attrTitleCustom) {
        state.attrTitle = state.songTitle;
        if (els.attrTitleInput) els.attrTitleInput.value = state.attrTitle;
      }
      els.outputFilenameLabel.textContent = sanitizeFilename(state.songTitle, state.format);
    });

    if (els.titleEyebrowInput) {
      els.titleEyebrowInput.addEventListener('input', () => {
        state.titleEyebrow = els.titleEyebrowInput.value;
      });
    }

    if (els.btnClearTitleEyebrow) {
      els.btnClearTitleEyebrow.addEventListener('click', () => {
        state.titleEyebrow = '';
        if (els.titleEyebrowInput) {
          els.titleEyebrowInput.value = '';
          els.titleEyebrowInput.focus();
        }
      });
    }

    els.titleSizeSlider.addEventListener('input', () => {
      state.titleSize = Math.max(40, Math.min(400, Number(els.titleSizeSlider.value) || 100));
      els.titleSizeVal.textContent = `${state.titleSize}%`;
    });

    if (els.titlePosXSlider) {
      els.titlePosXSlider.addEventListener('input', () => {
        state.titlePosX = Math.max(-100, Math.min(100, Number(els.titlePosXSlider.value) || 0));
        if (els.titlePosXVal) els.titlePosXVal.textContent = `${state.titlePosX}%`;
      });
    }

    if (els.titlePosYSlider) {
      els.titlePosYSlider.addEventListener('input', () => {
        state.titlePosY = Math.max(-100, Math.min(100, Number(els.titlePosYSlider.value) || 0));
        if (els.titlePosYVal) els.titlePosYVal.textContent = `${state.titlePosY}%`;
      });
    }

    if (els.titleVisualStyleSelect) {
      els.titleVisualStyleSelect.addEventListener('change', () => {
        const nextStyle = VALID_TEXT_STYLES.includes(els.titleVisualStyleSelect.value)
          ? els.titleVisualStyleSelect.value
          : 'classic';
        const prevStyle = state.titleVisualStyle;
        state.titleVisualStyle = nextStyle;
        if (nextStyle === 'gold3d' && prevStyle !== 'gold3d' && state.titleFillColor.toLowerCase() === '#ffffff') {
          state.titleFillColor = '#111114';
        } else if (nextStyle === 'classic' && prevStyle === 'gold3d' && state.titleFillColor.toLowerCase() === '#111114') {
          state.titleFillColor = '#ffffff';
        }
        syncTitleStyleControlsUI();
      });
    }

    if (els.titleFillColorInput) {
      const onTitleFill = () => {
        state.titleFillColor = normalizeHexColor(els.titleFillColorInput.value, '#ffffff');
        syncTitleStyleControlsUI();
      };
      els.titleFillColorInput.addEventListener('input', onTitleFill);
      els.titleFillColorInput.addEventListener('change', onTitleFill);
    }

    if (els.titleStrokeColorInput) {
      const onTitleStroke = () => {
        state.titleStrokeColor = normalizeHexColor(els.titleStrokeColorInput.value, '#000000');
        syncTitleStyleControlsUI();
      };
      els.titleStrokeColorInput.addEventListener('input', onTitleStroke);
      els.titleStrokeColorInput.addEventListener('change', onTitleStroke);
    }

    if (els.titleStrokeWidthSlider) {
      els.titleStrokeWidthSlider.addEventListener('input', () => {
        state.titleStrokeWidth = Math.max(0, Math.min(24, Number(els.titleStrokeWidthSlider.value) || 0));
        els.titleStrokeWidthVal.textContent = `${state.titleStrokeWidth} px`;
      });
    }

    if (els.titleDelaySlider) {
      els.titleDelaySlider.addEventListener('input', () => {
        state.titleDelaySec = Math.max(0, Math.min(30, parseFloat(els.titleDelaySlider.value) || 0));
        els.titleDelayVal.textContent = `${state.titleDelaySec.toFixed(1)}s`;
      });
    }

    if (els.titleExitSlider) {
      els.titleExitSlider.addEventListener('input', () => {
        const val = Math.max(0, parseFloat(els.titleExitSlider.value) || 0);
        state.titleExitSec = val;
        if (els.titleExitVal) {
          els.titleExitVal.textContent = val <= 0 ? 'Nunca ocultar' : `${val.toFixed(1)}s`;
        }
      });
    }

    if (els.titleIntroEffectSelect) {
      els.titleIntroEffectSelect.addEventListener('change', () => {
        state.titleIntroEffect = VALID_TEXT_EFFECTS.includes(els.titleIntroEffectSelect.value)
          ? els.titleIntroEffectSelect.value
          : 'none';
        if (state.titleIntroEffect !== 'none' && !state.isExporting) {
          state.manualTitleTestStartSec = performance.now() / 1000;
        }
      });
    }

    if (els.titleExitEffectSelect) {
      els.titleExitEffectSelect.addEventListener('change', () => {
        state.titleExitEffect = VALID_TEXT_EFFECTS.includes(els.titleExitEffectSelect.value)
          ? els.titleExitEffectSelect.value
          : 'fade';
      });
    }

    if (els.btnTestTitleIntro) {
      els.btnTestTitleIntro.addEventListener('click', () => {
        if (!state.isExporting) {
          state.manualTitleTestStartSec = performance.now() / 1000;
        }
      });
    }

    if (els.titleCometToggle) {
      els.titleCometToggle.addEventListener('change', () => {
        state.titleCometEnabled = els.titleCometToggle.checked;
      });
    }

    if (els.titleGlowToggle) {
      els.titleGlowToggle.addEventListener('change', () => {
        state.titleGlowEnabled = els.titleGlowToggle.checked;
        syncTitleStyleControlsUI();
      });
    }

    if (els.titleGlowIntervalInput) {
      const onGlowInterval = () => {
        const val = parseInt(els.titleGlowIntervalInput.value, 10);
        if (Number.isFinite(val)) {
          state.titleGlowIntervalSec = Math.max(2, Math.min(30, val));
        }
      };
      els.titleGlowIntervalInput.addEventListener('input', onGlowInterval);
      els.titleGlowIntervalInput.addEventListener('change', () => {
        onGlowInterval();
        els.titleGlowIntervalInput.value = String(state.titleGlowIntervalSec);
      });
    }

    // =====================================================================
    // NOTAS / TEXTO FLOTANTE (URLs, Créditos o Mensajes en X/Y libre)
    // =====================================================================
    if (els.noteTextInput) {
      els.noteTextInput.addEventListener('input', () => {
        state.noteText = els.noteTextInput.value;
      });
    }

    if (els.noteSizeSlider) {
      els.noteSizeSlider.addEventListener('input', () => {
        state.noteSize = Math.max(30, Math.min(400, Number(els.noteSizeSlider.value) || 100));
        if (els.noteSizeVal) els.noteSizeVal.textContent = `${state.noteSize}%`;
      });
    }

    if (els.notePosXSlider) {
      els.notePosXSlider.addEventListener('input', () => {
        state.notePosX = Math.max(-100, Math.min(100, Number(els.notePosXSlider.value) || 0));
        if (els.notePosXVal) els.notePosXVal.textContent = `${state.notePosX}%`;
      });
    }

    if (els.notePosYSlider) {
      els.notePosYSlider.addEventListener('input', () => {
        state.notePosY = Math.max(-100, Math.min(100, Number(els.notePosYSlider.value) || 0));
        if (els.notePosYVal) els.notePosYVal.textContent = `${state.notePosY}%`;
      });
    }

    if (els.noteVisualStyleSelect) {
      els.noteVisualStyleSelect.addEventListener('change', () => {
        const nextStyle = VALID_TEXT_STYLES.includes(els.noteVisualStyleSelect.value)
          ? els.noteVisualStyleSelect.value
          : 'classic';
        const prevStyle = state.noteVisualStyle;
        state.noteVisualStyle = nextStyle;
        if (nextStyle === 'gold3d' && prevStyle !== 'gold3d' && state.noteFillColor.toLowerCase() === '#ffffff') {
          state.noteFillColor = '#111114';
        } else if (nextStyle === 'classic' && prevStyle === 'gold3d' && state.noteFillColor.toLowerCase() === '#111114') {
          state.noteFillColor = '#ffffff';
        }
        syncNoteControlsUI();
      });
    }

    if (els.noteFillColorInput) {
      const onNoteFill = () => {
        state.noteFillColor = normalizeHexColor(els.noteFillColorInput.value, '#ffffff');
        syncNoteControlsUI();
      };
      els.noteFillColorInput.addEventListener('input', onNoteFill);
      els.noteFillColorInput.addEventListener('change', onNoteFill);
    }

    if (els.noteStrokeColorInput) {
      const onNoteStroke = () => {
        state.noteStrokeColor = normalizeHexColor(els.noteStrokeColorInput.value, '#000000');
        syncNoteControlsUI();
      };
      els.noteStrokeColorInput.addEventListener('input', onNoteStroke);
      els.noteStrokeColorInput.addEventListener('change', onNoteStroke);
    }

    if (els.noteStrokeWidthSlider) {
      els.noteStrokeWidthSlider.addEventListener('input', () => {
        state.noteStrokeWidth = Math.max(0, Math.min(12, Number(els.noteStrokeWidthSlider.value) || 0));
        if (els.noteStrokeWidthVal) els.noteStrokeWidthVal.textContent = `${state.noteStrokeWidth} px`;
      });
    }

    if (els.noteBgEnabledToggle) {
      els.noteBgEnabledToggle.addEventListener('change', () => {
        state.noteBgEnabled = els.noteBgEnabledToggle.checked;
        syncNoteControlsUI();
      });
    }

    if (els.noteBgColorInput) {
      const onNoteBg = () => {
        state.noteBgColor = normalizeHexColor(els.noteBgColorInput.value, '#0f172a');
        syncNoteControlsUI();
      };
      els.noteBgColorInput.addEventListener('input', onNoteBg);
      els.noteBgColorInput.addEventListener('change', onNoteBg);
    }

    if (els.noteDelaySlider) {
      els.noteDelaySlider.addEventListener('input', () => {
        const val = Math.max(0, parseFloat(els.noteDelaySlider.value) || 0);
        state.noteDelaySec = val;
        if (els.noteDelayVal) els.noteDelayVal.textContent = `${val.toFixed(1)}s`;
      });
    }

    if (els.noteExitSlider) {
      els.noteExitSlider.addEventListener('input', () => {
        const val = Math.max(0, parseFloat(els.noteExitSlider.value) || 0);
        state.noteExitSec = val;
        if (els.noteExitVal) {
          els.noteExitVal.textContent = val <= 0 ? 'Nunca ocultar' : `${val.toFixed(1)}s`;
        }
      });
    }

    if (els.noteIntroEffectSelect) {
      els.noteIntroEffectSelect.addEventListener('change', () => {
        state.noteIntroEffect = VALID_TEXT_EFFECTS.includes(els.noteIntroEffectSelect.value)
          ? els.noteIntroEffectSelect.value
          : 'none';
        if (state.noteIntroEffect !== 'none' && !state.isExporting && state.noteText.trim()) {
          state.manualNoteTestStartSec = performance.now() / 1000;
        }
      });
    }

    if (els.noteExitEffectSelect) {
      els.noteExitEffectSelect.addEventListener('change', () => {
        state.noteExitEffect = VALID_TEXT_EFFECTS.includes(els.noteExitEffectSelect.value)
          ? els.noteExitEffectSelect.value
          : 'fade';
      });
    }

    if (els.btnTestNoteIntro) {
      els.btnTestNoteIntro.addEventListener('click', () => {
        if (!state.isExporting) {
          state.manualNoteTestStartSec = performance.now() / 1000;
        }
      });
    }

    if (els.noteCometToggle) {
      els.noteCometToggle.addEventListener('change', () => {
        state.noteCometEnabled = els.noteCometToggle.checked;
      });
    }

    if (els.noteGlowToggle) {
      els.noteGlowToggle.addEventListener('change', () => {
        state.noteGlowEnabled = els.noteGlowToggle.checked;
        syncNoteControlsUI();
      });
    }

    if (els.noteGlowIntervalInput) {
      const onNoteGlowInterval = () => {
        const val = parseInt(els.noteGlowIntervalInput.value, 10);
        if (Number.isFinite(val)) {
          state.noteGlowIntervalSec = Math.max(2, Math.min(30, val));
        }
      };
      els.noteGlowIntervalInput.addEventListener('input', onNoteGlowInterval);
      els.noteGlowIntervalInput.addEventListener('change', () => {
        onNoteGlowInterval();
        els.noteGlowIntervalInput.value = String(state.noteGlowIntervalSec);
      });
    }

    els.channelNameInput.addEventListener('input', () => {
      state.channelName = els.channelNameInput.value;
    });

    els.channelSubtitleInput.addEventListener('input', () => {
      state.channelSubtitle = els.channelSubtitleInput.value;
    });

    els.channelSizeSlider.addEventListener('input', () => {
      state.channelSize = Number(els.channelSizeSlider.value);
      els.channelSizeVal.textContent = `${state.channelSize}%`;
    });

    if (els.badgePosXSlider) {
      els.badgePosXSlider.addEventListener('input', () => {
        state.badgePosX = Number(els.badgePosXSlider.value) || 0;
        els.badgePosXVal.textContent = `${state.badgePosX}%`;
      });
    }

    if (els.badgePosYSlider) {
      els.badgePosYSlider.addEventListener('input', () => {
        state.badgePosY = Number(els.badgePosYSlider.value) || 0;
        els.badgePosYVal.textContent = `${state.badgePosY}%`;
      });
    }

    els.logoInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      els.logoFileLabel.textContent = file.name;
      state.logoImageBlob = file;
      state.logoImageName = file.name;
      state.dirtyLogoImage = true;
      try {
        state.logoImage = await loadImageFromBlob(file);
        els.btnClearLogo.classList.remove('hidden');
      } catch {
        showAlert('No se pudo leer la imagen del logotipo.', 'error');
      }
    });

    els.btnClearLogo.addEventListener('click', () => {
      state.logoImage = null;
      state.logoImageBlob = null;
      state.logoImageName = '';
      state.cloudLogoUrl = '';
      state.dirtyLogoImage = true;
      els.logoInput.value = '';
      els.logoFileLabel.textContent = 'Logotipo de insignia (Opcional)';
      els.btnClearLogo.classList.add('hidden');
    });

    // Efectos Intro / Outro (0s hasta 20s + opción Ninguno)
    els.introEffect.addEventListener('change', () => {
      state.introEffect = els.introEffect.value;
      syncEffectDurationAvailability();
    });
    els.introDuration.addEventListener('change', () => {
      state.introDuration = parseDurationSec(els.introDuration.value, 2);
    });
    els.outroEffect.addEventListener('change', () => {
      state.outroEffect = els.outroEffect.value;
      syncEffectDurationAvailability();
    });
    els.outroDuration.addEventListener('change', () => {
      state.outroDuration = parseDurationSec(els.outroDuration.value, 3);
    });

    // =====================================================================
    // BOTONES "RESTABLECER" INDIVIDUALES EN CADA SECCIÓN
    // =====================================================================
    if (els.btnResetFormat) {
      els.btnResetFormat.addEventListener('click', () => {
        state.format = '16:9';
        state.quality = '1080';
        state.showSafeZoneGuide = true;
        els.btnFormat16x9.classList.add('active');
        els.btnFormat9x16.classList.remove('active');
        els.qualitySelect.value = '1080';
        els.showSafeZoneGuide.checked = true;
        updateCanvasResolutionAndUI();
      });
    }

    if (els.btnResetAudioTrim) {
      els.btnResetAudioTrim.addEventListener('click', () => {
        if (!state.audioBuffer) return;
        state.trimStart = 0;
        state.trimEnd = state.audioBuffer.duration;
        state.previewOffsetSec = 0;
        updateTrimUI();
      });
    }

    if (els.btnResetVisualizer) {
      els.btnResetVisualizer.addEventListener('click', () => {
        state.visualizerStyle = 'classic';
        state.waveScale = 100;
        state.wavePosY16x9 = 10;
        state.wavePosY9x16 = 30;
        state.accentKey = 'gold';
        state.customAccentHex = '#f43f5e';
        state.dualColorTop = '#ff0000';
        state.dualColorBottom = '#0066ff';
        if (visualizerPickerApi) visualizerPickerApi.setValue('classic');
        els.waveScaleSlider.value = '100';
        els.waveScaleVal.textContent = '100%';
        updateCanvasResolutionAndUI();
        syncAccentPickerUI();
    syncDualColorControlsUI();
        if (state.audioBuffer) drawWaveformPreview();
      });
    }

    if (els.btnResetBranding) {
      els.btnResetBranding.addEventListener('click', () => {
        state.titleEyebrow = 'Audio Oficial';
        state.titleFont = 'Montserrat';
        state.titleSize = 100;
        state.titlePosX = 0;
        state.titlePosY = 0;
        state.titleVisualStyle = 'classic';
        state.titleFillColor = '#ffffff';
        state.titleStrokeColor = '#000000';
        state.titleStrokeWidth = 4;
        state.titleDelaySec = 0;
        state.titleExitSec = 0;
        state.titleIntroEffect = 'none';
        state.titleExitEffect = 'fade';
        state.titleCometEnabled = false;
        state.titleGlowEnabled = false;
        state.titleGlowIntervalSec = 6;
        state.channelName = 'dB del Alma';
        state.channelSubtitle = 'Canal Oficial';
        state.channelFont = 'Montserrat';
        state.channelSize = 100;
        state.badgePosX = 0;
        state.badgePosY = 0;
        if (els.titleEyebrowInput) els.titleEyebrowInput.value = 'Audio Oficial';
        if (titleFontPickerApi) titleFontPickerApi.setValue('Montserrat');
        els.titleSizeSlider.value = '100';
        els.titleSizeVal.textContent = '100%';
        syncTitleStyleControlsUI();
        els.channelNameInput.value = 'dB del Alma';
        els.channelSubtitleInput.value = 'Canal Oficial';
        if (channelFontPickerApi) channelFontPickerApi.setValue('Montserrat');
        els.channelSizeSlider.value = '100';
        els.channelSizeVal.textContent = '100%';
        if (els.badgePosXSlider) {
          els.badgePosXSlider.value = '0';
          els.badgePosXVal.textContent = '0%';
        }
        if (els.badgePosYSlider) {
          els.badgePosYSlider.value = '0';
          els.badgePosYVal.textContent = '0%';
        }
      });
    }

    if (els.btnResetNote) {
      els.btnResetNote.addEventListener('click', () => {
        state.noteText = '';
        state.noteFont = 'Montserrat';
        state.noteSize = 100;
        state.notePosX = 0;
        state.notePosY = 0;
        state.noteVisualStyle = 'classic';
        state.noteFillColor = '#ffffff';
        state.noteStrokeColor = '#000000';
        state.noteStrokeWidth = 2;
        state.noteBgEnabled = false;
        state.noteBgColor = '#0f172a';
        state.noteDelaySec = 0;
        state.noteExitSec = 0;
        state.noteIntroEffect = 'none';
        state.noteExitEffect = 'fade';
        state.noteCometEnabled = false;
        state.noteGlowEnabled = false;
        state.noteGlowIntervalSec = 6;
        state.manualNoteTestStartSec = null;
        if (noteFontPickerApi) noteFontPickerApi.setValue('Montserrat');
        syncNoteControlsUI();
      });
    }

    if (els.btnResetEffects) {
      els.btnResetEffects.addEventListener('click', () => {
        state.introEffect = 'fade';
        state.introDuration = 2;
        state.outroEffect = 'fade';
        state.outroDuration = 3;
        els.introEffect.value = 'fade';
        els.introDuration.value = '2';
        els.outroEffect.value = 'fade';
        els.outroDuration.value = '3';
        syncEffectDurationAvailability();
      });
    }

    if (els.btnResetCta) {
      els.btnResetCta.addEventListener('click', () => {
        state.ctaEnabled = true;
        state.likeSubAboveBadge = false;
        state.likeSubEvery5Min = true;
        state.ctaStyle = 'classicCard';
        state.ctaLang = 'es';
        els.ctaEnabledToggle.checked = true;
        if (els.ctaAboveBadgeToggle) {
          els.ctaAboveBadgeToggle.checked = false;
        }
        if (els.ctaRepeat5MinToggle) {
          els.ctaRepeat5MinToggle.checked = true;
        }
        syncCtaSubControls();
        els.ctaStyleSelect.value = 'classicCard';
        els.ctaLangSelect.value = 'es';
      });
    }

    if (els.btnResetAttributes) {
      els.btnResetAttributes.addEventListener('click', () => {
        state.attrTitleCustom = false;
        state.attrTitle = state.songTitle;
        state.attrArtist = DEFAULT_ATTRIBUTES.artist;
        state.attrWriters = DEFAULT_ATTRIBUTES.writers;
        state.attrAlbum = DEFAULT_ATTRIBUTES.album;
        state.attrComment = DEFAULT_ATTRIBUTES.comment;
        syncAttributesInputsFromState();
        saveStoredAttributes({
          artist: state.attrArtist,
          writers: state.attrWriters,
          album: state.attrAlbum,
          comment: state.attrComment,
        });
      });
    }

    // Call-to-Action animado (Like y Suscribirse)
    els.ctaEnabledToggle.addEventListener('change', () => {
      state.ctaEnabled = els.ctaEnabledToggle.checked;
      syncCtaSubControls();
    });
    if (els.ctaAboveBadgeToggle) {
      els.ctaAboveBadgeToggle.addEventListener('change', () => {
        state.likeSubAboveBadge = els.ctaAboveBadgeToggle.checked;
        if (state.ctaEnabled && !state.isExporting) {
          state.manualCtaTestStartSec = performance.now() / 1000;
        }
      });
    }
    if (els.ctaRepeat5MinToggle) {
      els.ctaRepeat5MinToggle.addEventListener('change', () => {
        state.likeSubEvery5Min = els.ctaRepeat5MinToggle.checked;
      });
    }
    els.ctaStyleSelect.addEventListener('change', () => {
      state.ctaStyle = els.ctaStyleSelect.value;
      // Al cambiar de estilo, disparar una muestra automática rápida para que vea el nuevo estilo al instante
      if (state.ctaEnabled && !state.isExporting) {
        state.manualCtaTestStartSec = performance.now() / 1000;
      }
    });
    els.ctaLangSelect.addEventListener('change', () => {
      state.ctaLang = els.ctaLangSelect.value;
      if (state.ctaEnabled && !state.isExporting) {
        state.manualCtaTestStartSec = performance.now() / 1000;
      }
    });
    els.btnTestCta.addEventListener('click', () => {
      if (!state.ctaEnabled) {
        state.ctaEnabled = true;
        els.ctaEnabledToggle.checked = true;
        syncCtaSubControls();
      }
      state.manualCtaTestStartSec = performance.now() / 1000;
    });

    // Atributos / Metadatos MP4 (con persistencia en localStorage)
    const persistAttrs = () =>
      saveStoredAttributes({
        artist: state.attrArtist,
        writers: state.attrWriters,
        album: state.attrAlbum,
        comment: state.attrComment,
      });

    els.attrTitleInput.addEventListener('input', () => {
      state.attrTitle = els.attrTitleInput.value;
      // Si el usuario vuelve a igualar o vaciar el título, retoma sincronización automática
      state.attrTitleCustom =
        state.attrTitle.trim() !== '' && state.attrTitle !== state.songTitle;
    });

    els.attrArtistInput.addEventListener('input', () => {
      state.attrArtist = els.attrArtistInput.value;
      persistAttrs();
    });

    els.attrWritersInput.addEventListener('input', () => {
      state.attrWriters = els.attrWritersInput.value;
      persistAttrs();
    });

    els.attrAlbumInput.addEventListener('input', () => {
      state.attrAlbum = els.attrAlbumInput.value;
      persistAttrs();
    });

    els.attrCommentInput.addEventListener('input', () => {
      state.attrComment = els.attrCommentInput.value;
      persistAttrs();
    });

    // Scrubber interactivo + botones -5s y +5s
    els.previewScrubber.addEventListener('pointerdown', () => {
      state.isScrubbing = true;
    });
    els.previewScrubber.addEventListener('input', () => {
      const target = parseFloat(els.previewScrubber.value) || 0;
      state.previewOffsetSec = target;
      els.scrubberCurrent.textContent = formatTime(target);
      els.currentTimecode.textContent = formatTime(target);
      drawWaveformPreview();
    });
    els.previewScrubber.addEventListener('change', () => {
      state.isScrubbing = false;
      const target = parseFloat(els.previewScrubber.value) || 0;
      seekPreviewTo(target);
    });
    window.addEventListener('pointerup', () => {
      if (state.isScrubbing) {
        state.isScrubbing = false;
      }
    });

    els.btnSkipBack.addEventListener('click', () => {
      seekPreviewTo(state.previewOffsetSec - 5);
    });

    els.btnSkipForward.addEventListener('click', () => {
      seekPreviewTo(state.previewOffsetSec + 5);
    });

    // Botones Vista Previa y Exportación MP4
    if (els.previewLoopToggle) {
      els.previewLoopToggle.addEventListener('change', () => {
        state.loopPreview = els.previewLoopToggle.checked;
      });
    }

    els.btnPreview.addEventListener('click', () => {
      if (state.isPreviewing) {
        stopPlayback(false);
      } else {
        startPreview(state.previewOffsetSec);
      }
    });

    els.btnExport.addEventListener('click', () => {
      startExportMp4();
    });

    els.btnCancelExport.addEventListener('click', () => {
      state.exportCancelled = true;
      if (activeRecorder && activeRecorder.state !== 'inactive') {
        try {
          activeRecorder.stop();
        } catch {
          // Ignorar
        }
      }
    });
  }

  function createSearchableVisualizerPicker(opts) {
    const { container, catalog, initialId, onSelect } = opts;
    let currentId = initialId || 'classic';
    let isOpen = false;
    let query = '';

    const norm = (s) =>
      (s || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();

    container.innerHTML = '';

    const row = document.createElement('div');
    row.className = 'wfp-row';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'wfp-nav-btn';
    prevBtn.textContent = '◀';
    prevBtn.title = 'Estilo anterior';

    const triggerBtn = document.createElement('button');
    triggerBtn.type = 'button';
    triggerBtn.className = 'wfp-trigger';
    triggerBtn.style.fontSize = '12.5px';
    triggerBtn.innerHTML = '<span class="wfp-current-name"></span><span class="wfp-caret">▾</span>';
    const currentLabelEl = triggerBtn.querySelector('.wfp-current-name');

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'wfp-nav-btn';
    nextBtn.textContent = '▶';
    nextBtn.title = 'Siguiente estilo';

    row.appendChild(prevBtn);
    row.appendChild(triggerBtn);
    row.appendChild(nextBtn);
    container.appendChild(row);

    const dropdown = document.createElement('div');
    dropdown.className = 'wfp-dropdown hidden';
    dropdown.innerHTML = `
      <div class="wfp-search-wrap">
        <input type="text" class="wfp-search-input" placeholder="🔍 Buscar entre 51 estilos (ej: Bicolor, Perspectiva, Pentagrama, LED, Neón)..." />
      </div>
      <div class="wfp-list"></div>
    `;
    const searchInput = dropdown.querySelector('.wfp-search-input');
    const listEl = dropdown.querySelector('.wfp-list');
    container.appendChild(dropdown);

    function updateTrigger() {
      const found = catalog.find((c) => c.id === currentId) || catalog[0];
      currentLabelEl.textContent = found ? found.label : currentId;
    }

    function pick(id, notify = true) {
      currentId = id;
      updateTrigger();
      close();
      if (notify && typeof onSelect === 'function') onSelect(id);
    }

    function renderList() {
      listEl.innerHTML = '';
      const q = norm(query);
      const matches = catalog.filter(
        (item) => !q || norm(item.label).includes(q) || norm(item.short).includes(q)
      );

      if (matches.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'wfp-empty-hint';
        empty.textContent = `No hay estilos que coincidan con "${query}".`;
        listEl.appendChild(empty);
        return;
      }

      const header = document.createElement('div');
      header.className = 'wfp-group-title';
      header.textContent = `Visualizadores disponibles (${matches.length} de ${catalog.length})`;
      listEl.appendChild(header);

      const frag = document.createDocumentFragment();
      matches.forEach((item) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'wfp-option viz-opt';
        if (item.id === currentId) btn.classList.add('active');
        btn.textContent = item.label;
        btn.addEventListener('click', () => pick(item.id, true));
        frag.appendChild(btn);
      });
      listEl.appendChild(frag);
    }

    function open() {
      isOpen = true;
      dropdown.classList.remove('hidden');
      renderList();
      requestAnimationFrame(() => searchInput.focus());
    }

    function close() {
      isOpen = false;
      dropdown.classList.add('hidden');
    }

    triggerBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isOpen) close();
      else open();
    });

    prevBtn.addEventListener('click', () => {
      const idx = catalog.findIndex((c) => c.id === currentId);
      const prevIdx = idx <= 0 ? catalog.length - 1 : idx - 1;
      pick(catalog[prevIdx].id, true);
    });

    nextBtn.addEventListener('click', () => {
      const idx = catalog.findIndex((c) => c.id === currentId);
      const nextIdx = (idx + 1) % catalog.length;
      pick(catalog[nextIdx].id, true);
    });

    searchInput.addEventListener('input', () => {
      query = searchInput.value;
      renderList();
    });

    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
    });

    document.addEventListener('mousedown', (e) => {
      if (isOpen && !container.contains(e.target)) close();
    });

    updateTrigger();
    return {
      setValue(id) {
        currentId = id || 'classic';
        updateTrigger();
      },
    };
  }

  // =========================================================================
  // TARJETAS COLAPSABLES (ACORDEÓN INTELIGENTE) + DOCK LATERAL AUTO-CONTRAÍBLE
  // =========================================================================
  function setupCollapsibleCards() {
    const layoutEl = document.getElementById('studioLayout');
    const panelEl = document.getElementById('controlsPanel');
    const railItemsEl = document.getElementById('controlsRailItems');
    const btnToggleAll = document.getElementById('btnToggleAllCards');
    const btnExpandPanel = document.getElementById('btnExpandControlsPanel');
    if (!layoutEl || !panelEl) return;

    const cards = Array.from(panelEl.querySelectorAll(':scope > section.card'));
    if (cards.length === 0) return;

    let lastOpenedIndex = 0;
    const railButtons = [];

    const updateRailHighlight = () => {
      railButtons.forEach((btn, i) => {
        btn.classList.toggle('rail-last-active', i === lastOpenedIndex);
      });
    };

    const syncDockedState = () => {
      const allCollapsed = cards.every((card) => card.classList.contains('is-collapsed'));
      layoutEl.classList.toggle('panel-docked', allCollapsed);
      updateRailHighlight();
    };

    const setCardCollapsed = (card, collapsed) => {
      card.classList.toggle('is-collapsed', collapsed);
      const header = card.querySelector(':scope > .card-header');
      if (header) {
        header.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      }
    };

    const openOnlyCard = (targetIdx, opts = {}) => {
      const { scroll = true } = opts;
      const safeIdx = Math.max(0, Math.min(cards.length - 1, targetIdx));
      lastOpenedIndex = safeIdx;
      layoutEl.classList.remove('panel-docked');

      cards.forEach((card, idx) => {
        setCardCollapsed(card, idx !== safeIdx);
      });
      updateRailHighlight();

      // Si se abrió la tarjeta de Audio y Recorte, repintar la mini onda
      const activeCard = cards[safeIdx];
      if (activeCard && activeCard.querySelector('#waveformCanvas') && state.audioBuffer) {
        requestAnimationFrame(() => drawWaveformPreview());
      }

      if (scroll && activeCard) {
        requestAnimationFrame(() => {
          activeCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      }
    };

    const collapseAllCards = () => {
      cards.forEach((card) => setCardCollapsed(card, true));
      syncDockedState();
    };

    // Envolver contenido de cada tarjeta en .card-body, añadir flecha ▼/▶ y generar iconos del dock
    if (railItemsEl) railItemsEl.innerHTML = '';

    cards.forEach((card, idx) => {
      const header = card.querySelector(':scope > .card-header');
      if (!header) return;

      // Envolver nodos hermanos después de .card-header dentro de .card-body (conserva listeners y referencias DOM)
      if (!card.querySelector(':scope > .card-body')) {
        const bodyWrap = document.createElement('div');
        bodyWrap.className = 'card-body';
        let sibling = header.nextSibling;
        while (sibling) {
          const next = sibling.nextSibling;
          bodyWrap.appendChild(sibling);
          sibling = next;
        }
        card.appendChild(bodyWrap);
      }

      // Indicador desplegar / minimizar
      if (!header.querySelector('.card-chevron')) {
        const chevron = document.createElement('span');
        chevron.className = 'card-chevron';
        chevron.setAttribute('aria-hidden', 'true');
        chevron.textContent = '▾';
        header.appendChild(chevron);
      }

      const badgeText = (header.querySelector('.step-badge')?.textContent || String(idx + 1)).trim();
      const titleText = (header.querySelector('h2')?.textContent || `Sección ${badgeText}`).trim();
      const isNoteCard = titleText.toLowerCase().includes('notas');

      header.setAttribute('role', 'button');
      header.setAttribute('tabindex', '0');
      header.setAttribute('aria-expanded', 'true');
      header.title = `Clic para desplegar o minimizar: ${badgeText}. ${titleText}`;

      const toggleThisCard = () => {
        const isCurrentlyCollapsed = card.classList.contains('is-collapsed');
        if (isCurrentlyCollapsed) {
          openOnlyCard(idx, { scroll: true });
        } else {
          setCardCollapsed(card, true);
          syncDockedState();
        }
      };

      header.addEventListener('click', (e) => {
        // No colapsar al pulsar el botón "Restablecer" u otro botón interno del header
        if (e.target && e.target.closest('button, a, input, select')) {
          return;
        }
        toggleThisCard();
      });

      header.addEventListener('keydown', (e) => {
        if (e.target !== header) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleThisCard();
        }
      });

      // Auto-minimizar cualquier otra tarjeta abierta si el usuario interactúa dentro de esta tarjeta
      card.addEventListener('focusin', (e) => {
        if (e.target && e.target.closest('.card-header')) return;
        if (card.classList.contains('is-collapsed')) return;
        let changed = false;
        cards.forEach((other, otherIdx) => {
          if (otherIdx !== idx && !other.classList.contains('is-collapsed')) {
            setCardCollapsed(other, true);
            changed = true;
          }
        });
        lastOpenedIndex = idx;
        if (changed) updateRailHighlight();
      });

      // Crear botón numerado correspondiente en la barra lateral compacta (dock)
      if (railItemsEl) {
        const railBtn = document.createElement('button');
        railBtn.type = 'button';
        railBtn.className = 'rail-dock-btn';
        railBtn.textContent = isNoteCard ? '📝' : badgeText;
        railBtn.title = `${badgeText}. ${titleText}`;
        railBtn.setAttribute('aria-label', `Abrir sección ${badgeText}: ${titleText}`);
        railBtn.addEventListener('click', () => {
          openOnlyCard(idx, { scroll: true });
        });
        railItemsEl.appendChild(railBtn);
        railButtons.push(railBtn);
      }
    });

    if (btnToggleAll) {
      btnToggleAll.addEventListener('click', () => {
        collapseAllCards();
      });
    }

    if (btnExpandPanel) {
      btnExpandPanel.addEventListener('click', () => {
        openOnlyCard(lastOpenedIndex, { scroll: true });
      });
    }

    // Estado inicial limpio: Tarjeta 1 abierta, las demás minimizadas mostrando su barra numerada
    openOnlyCard(0, { scroll: false });
  }

  async function checkIncomingKaraokeHandoff() {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('fromKaraoke') !== '1' || !('indexedDB' in window)) return;

      const db = await new Promise((resolve, reject) => {
        const req = window.indexedDB.open('dBdelAlmaKaraokeAudioDB', 1);
        req.onupgradeneeded = () => {
          const d = req.result;
          if (!d.objectStoreNames.contains('song_audio')) {
            d.createObjectStore('song_audio', { keyPath: 'songKey' });
          }
          if (!d.objectStoreNames.contains('video_handoff')) {
            d.createObjectStore('video_handoff', { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });

      const handoff = await new Promise((resolve, reject) => {
        const tx = db.transaction('video_handoff', 'readonly');
        const req = tx.objectStore('video_handoff').get('latest');
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
        tx.oncomplete = () => db.close();
      });

      if (!handoff) return;

      if (handoff.songTitle) {
        state.songTitle = handoff.songTitle;
        if (els.songTitleInput) els.songTitleInput.value = handoff.songTitle;
        state.attrTitleCustom = false;
        state.attrTitle = handoff.songTitle;
        syncAttributesInputsFromState();
        if (els.outputFilenameLabel) {
          els.outputFilenameLabel.textContent = sanitizeFilename(state.songTitle, state.format);
        }
      }

      if (typeof handoff.syncedLyricsLrc === 'string') {
        state.syncedLyricsLrc = handoff.syncedLyricsLrc;
      }
      if (Array.isArray(handoff.lyricsTimestamps)) {
        state.lyricsTimestamps = handoff.lyricsTimestamps;
      }

      if (handoff.coverBlob) {
        state.bgImageBlob = handoff.coverBlob;
        state.bgImageName = handoff.coverFileName || 'portada_karaoke.jpg';
        if (els.bgImageLabel) els.bgImageLabel.textContent = state.bgImageName;
        state.bgImage = await loadImageFromBlob(handoff.coverBlob).catch(() => null);
        state.dirtyBgImage = true;
      }

      if (handoff.audioBlob) {
        await loadAudioFromBlob(
          handoff.audioBlob,
          handoff.audioFileName || `${handoff.songTitle || 'audio'}.mp3`,
          false
        );
        state.dirtyAudio = true;
      }

      const syncedCount = Array.isArray(handoff.lyricsTimestamps)
        ? handoff.lyricsTimestamps.filter((l) => typeof l.timeSec === 'number').length
        : 0;
      showAlert(
        `🎤 Canción "${state.songTitle}" recibida desde Modo Karaoke${
          handoff.audioBlob ? ' con su audio listo' : ''
        }${syncedCount > 0 ? ` y ${syncedCount} líneas sincronizadas (.LRC)` : ''}.`,
        'success'
      );
    } catch (err) {
      console.warn('No se pudo cargar el envío desde Modo Karaoke:', err);
    }
  }

  // =========================================================================
  // ARRANQUE
  // =========================================================================
  updateEncoderBadge();
  updateCanvasResolutionAndUI();
  syncAccentPickerUI();
  syncDualColorControlsUI();
  syncTitleStyleControlsUI();
  syncNoteControlsUI();
  syncAttributesInputsFromState();
  bindEvents();
  setupCollapsibleCards();
  syncEffectDurationAvailability();
  syncCtaSubControls();
  initCloudIntegration();
  refreshProjectsCount();
  initSongListFromLocalCache();
  checkIncomingKaraokeHandoff();
  startRenderLoop();
})();
