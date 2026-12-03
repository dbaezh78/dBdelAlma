(function (global) {
  'use strict';

  const PC_FONTS_STORAGE_KEY = 'dbdelalma_pc_fonts_v1';

  const GOOGLE_FONTS = [
    { family: 'Montserrat', label: 'Montserrat (Sans Moderna)' },
    { family: 'Poppins', label: 'Poppins (Geométrica Moderna)' },
    { family: 'Playfair Display', label: 'Playfair Display (Elegante Serif)' },
    { family: 'Cormorant Garamond', label: 'Cormorant Garamond (Editorial)' },
    { family: 'Lora', label: 'Lora (Clásica Literaria)' },
    { family: 'Cinzel', label: 'Cinzel (Clásica Romana)' },
    { family: 'Oswald', label: 'Oswald (Condensada Impacto)' },
    { family: 'Bebas Neue', label: 'Bebas Neue (Poster Titular)' },
    { family: 'Raleway', label: 'Raleway (Fina Elegante)' },
    { family: 'Dancing Script', label: 'Dancing Script (Cursiva Manuscrita)' },
    { family: 'Great Vibes', label: 'Great Vibes (Caligrafía Fina)' },
    { family: 'Alex Brush', label: 'Alex Brush (Pincel Elegante)' },
    { family: 'Pacifico', label: 'Pacifico (Retro Cursiva)' },
    { family: 'Lobster', label: 'Lobster (Display Cursiva)' },
  ];

  const GOOGLE_FONT_SET = new Set(GOOGLE_FONTS.map((f) => f.family));
  const BUILTIN_SAFE_FONTS = new Set([
    ...GOOGLE_FONTS.map((f) => f.family.toLowerCase()),
    'plus jakarta sans',
    'jetbrains mono',
    'sans-serif',
    'serif',
    'monospace',
    'cursive',
    'fantasy',
    'system-ui',
  ]);
  const SCRIPT_HINT_RE = /(script|brush|vibes|hand|boli|callig|cursive|italic|lobster|pacifico|freestyle|lucida handwriting|mistral|edwardian|vivaldi|kunstler|french)/i;
  const SERIF_HINT_RE = /(serif|garamond|playfair|cinzel|lora|georgia|times|cambria|palatino|baskerville|book|bodoni|didot)/i;

  // Almacenamiento compartido de fuentes de PC entre todos los selectores activos
  let cachedPcFonts = loadPcFontsFromStorage();
  const activePickers = new Set();
  const fontAvailabilityCache = new Map();
  let measureCtx = null;

  function getMeasureContext() {
    if (!measureCtx) {
      const c = document.createElement('canvas');
      measureCtx = c.getContext('2d');
    }
    return measureCtx;
  }

  /**
   * Detecta de forma síncrona y sin permisos si una fuente local está realmente
   * instalada en esta computadora comparando métricas en Canvas contra 3 bases.
   */
  function isFontAvailable(family) {
    const clean = (family || '').replace(/["']/g, '').trim();
    if (!clean) return true;
    const lower = clean.toLowerCase();
    if (BUILTIN_SAFE_FONTS.has(lower)) return true;

    if (fontAvailabilityCache.has(lower)) {
      return fontAvailabilityCache.get(lower);
    }

    try {
      const ctx = getMeasureContext();
      if (!ctx) return true;

      const sample = 'mmmmmmmmmmlliWWWM0123456789ÁÉÍÓÚñdBdelAlma';
      const bases = ['monospace', 'serif', 'sans-serif'];
      let detected = false;

      for (const base of bases) {
        ctx.font = `72px ${base}`;
        const baseMetrics = ctx.measureText(sample);
        ctx.font = `72px "${clean}", ${base}`;
        const testMetrics = ctx.measureText(sample);

        const widthDiff = Math.abs(testMetrics.width - baseMetrics.width);
        const heightBase =
          (baseMetrics.actualBoundingBoxAscent || 0) + (baseMetrics.actualBoundingBoxDescent || 0);
        const heightTest =
          (testMetrics.actualBoundingBoxAscent || 0) + (testMetrics.actualBoundingBoxDescent || 0);
        const heightDiff = Math.abs(heightTest - heightBase);

        if (widthDiff > 0.35 || heightDiff > 0.35) {
          detected = true;
          break;
        }
      }

      fontAvailabilityCache.set(lower, detected);
      return detected;
    } catch {
      return true;
    }
  }

  function getFallbackInfo(family) {
    const clean = (family || '').replace(/["']/g, '').trim();
    if (SCRIPT_HINT_RE.test(clean) || SERIF_HINT_RE.test(clean)) {
      return {
        label: 'Playfair Display / Montserrat',
        stack: '"Playfair Display", "Montserrat", "Plus Jakarta Sans", serif',
      };
    }
    return {
      label: 'Montserrat / Playfair Display',
      stack: '"Montserrat", "Playfair Display", "Plus Jakarta Sans", sans-serif',
    };
  }

  function clearFontAvailabilityCache() {
    fontAvailabilityCache.clear();
  }

  function loadPcFontsFromStorage() {
    try {
      const raw = global.localStorage.getItem(PC_FONTS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string' && x.trim()) : [];
    } catch {
      return [];
    }
  }

  function savePcFontsToStorage(list) {
    try {
      global.localStorage.setItem(PC_FONTS_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Ignorar si localStorage no está disponible
    }
  }

  function normalizeSearch(str) {
    return (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  function buildFontStack(family) {
    const clean = (family || 'Montserrat').replace(/["']/g, '').trim();
    const fallback = getFallbackInfo(clean);
    if (!clean) return fallback.stack;
    // Si la fuente local no existe en esta PC, la pila garantiza respaldo elegante inmediato
    // con fuentes web (Montserrat / Playfair Display) sin dejar texto invisible.
    if (!isFontAvailable(clean)) {
      return `"${clean}", ${fallback.stack}`;
    }
    return `"${clean}", "Montserrat", "Playfair Display", "Plus Jakarta Sans", sans-serif`;
  }

  function preloadFont(family) {
    if (!family || !document.fonts || typeof document.fonts.load !== 'function') return;
    const clean = family.replace(/["']/g, '').trim();
    document.fonts.load(`700 36px "${clean}"`).catch(() => {});
    document.fonts.load(`600 28px "${clean}"`).catch(() => {});
  }

  /**
   * Lee todas las fuentes instaladas en Windows/PC usando window.queryLocalFonts().
   * Elimina duplicados, ordena A-Z y persiste en localStorage.
   */
  async function loadLocalSystemFonts() {
    if (typeof global.queryLocalFonts !== 'function') {
      return {
        supported: false,
        fonts: cachedPcFonts,
        message:
          'Tu navegador no soporta la API queryLocalFonts(). Usa Chrome o Edge, o escribe el nombre exacto de cualquier fuente instalada abajo.',
      };
    }

    const fontDataList = await global.queryLocalFonts();
    const familySet = new Set();
    for (const fd of fontDataList) {
      if (fd && typeof fd.family === 'string' && fd.family.trim()) {
        familySet.add(fd.family.trim());
      }
    }

    const sorted = Array.from(familySet).sort((a, b) =>
      a.localeCompare(b, 'es', { sensitivity: 'base' })
    );

    cachedPcFonts = sorted;
    savePcFontsToStorage(sorted);
    clearFontAvailabilityCache();
    activePickers.forEach((picker) => picker.refreshList());

    return {
      supported: true,
      fonts: sorted,
      message: `¡Listo! Se cargaron ${sorted.length} fuentes instaladas de tu PC (A–Z).`,
    };
  }

  /**
   * Crea un selector desplegable de fuentes estilo Microsoft Word con:
   * - Buscador instantáneo por nombre
   * - Vista previa real con `font-family` en cada opción
   * - Categoría "Fuentes Web (Google Fonts)" + "Fuentes del Sistema (PC)"
   * - Botón "Cargar Fuentes de mi PC" y respaldo manual por texto
   */
  function createWordFontPicker(options) {
    const { container, initialFont = 'Montserrat', onSelect, onStatus } = options;
    let selectedFont = initialFont;
    let isOpen = false;
    let searchQuery = '';

    container.innerHTML = '';
    container.classList.add('word-font-picker');

    // Fila superior: Trigger actual + botón Cargar Fuentes de mi PC
    const triggerRow = document.createElement('div');
    triggerRow.className = 'wfp-row';

    const triggerBtn = document.createElement('button');
    triggerBtn.type = 'button';
    triggerBtn.className = 'wfp-trigger';
    triggerBtn.innerHTML = `
      <span class="wfp-current-name"></span>
      <span class="wfp-caret">▾</span>
    `;
    const currentNameEl = triggerBtn.querySelector('.wfp-current-name');

    const loadPcBtn = document.createElement('button');
    loadPcBtn.type = 'button';
    loadPcBtn.className = 'wfp-pc-btn';
    loadPcBtn.title = 'Leer todas las fuentes instaladas en tu PC (Windows)';
    loadPcBtn.innerHTML = '<span>🖥</span><span>Fuentes PC</span>';

    triggerRow.appendChild(triggerBtn);
    triggerRow.appendChild(loadPcBtn);
    container.appendChild(triggerRow);

    // Aviso discreto cuando un proyecto usa una fuente local que no está instalada en esta PC
    const fallbackNotice = document.createElement('div');
    fallbackNotice.className = 'wfp-fallback-notice hidden';
    container.appendChild(fallbackNotice);

    // Panel desplegable con buscador + lista + respaldo manual
    const dropdown = document.createElement('div');
    dropdown.className = 'wfp-dropdown hidden';
    dropdown.innerHTML = `
      <div class="wfp-search-wrap">
        <input type="text" class="wfp-search-input" placeholder="Buscar fuente... (ej: MV Boli, Playfair, Arial)" />
      </div>
      <div class="wfp-list"></div>
      <div class="wfp-manual-row">
        <input type="text" class="wfp-manual-input" placeholder="O escribe nombre exacto (ej: MV Boli)" />
        <button type="button" class="wfp-manual-apply">Usar</button>
      </div>
    `;

    const searchInput = dropdown.querySelector('.wfp-search-input');
    const listEl = dropdown.querySelector('.wfp-list');
    const manualInput = dropdown.querySelector('.wfp-manual-input');
    const manualApplyBtn = dropdown.querySelector('.wfp-manual-apply');
    container.appendChild(dropdown);

    function updateTriggerDisplay() {
      const available = isFontAvailable(selectedFont);
      currentNameEl.textContent = selectedFont;
      currentNameEl.style.fontFamily = buildFontStack(selectedFont);
      triggerBtn.classList.toggle('is-fallback', !available);

      if (!available) {
        const fb = getFallbackInfo(selectedFont);
        fallbackNotice.textContent = `ℹ La fuente local "${selectedFont}" no está instalada en esta PC; usando respaldo (${fb.label}).`;
        fallbackNotice.classList.remove('hidden');
      } else {
        fallbackNotice.textContent = '';
        fallbackNotice.classList.add('hidden');
      }

      if (cachedPcFonts.length > 0) {
        loadPcBtn.innerHTML = `<span>🖥</span><span>PC (${cachedPcFonts.length})</span>`;
      } else {
        loadPcBtn.innerHTML = '<span>🖥</span><span>Fuentes PC</span>';
      }
    }

    function selectFont(family, notify = true) {
      const clean = (family || 'Montserrat').trim();
      if (!clean) return;
      selectedFont = clean;
      preloadFont(clean);
      updateTriggerDisplay();
      closeDropdown();
      if (notify && typeof onSelect === 'function') {
        onSelect(clean);
      }
    }

    function renderGroup(title, items) {
      if (items.length === 0) return;
      const header = document.createElement('div');
      header.className = 'wfp-group-title';
      header.textContent = title;
      listEl.appendChild(header);

      const frag = document.createDocumentFragment();
      items.forEach((item) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'wfp-option';
        if (item.family.toLowerCase() === selectedFont.toLowerCase()) {
          btn.classList.add('active');
        }
        btn.style.fontFamily = buildFontStack(item.family);
        btn.textContent = item.label || item.family;
        btn.title = item.family;
        btn.addEventListener('click', () => selectFont(item.family, true));
        frag.appendChild(btn);
      });
      listEl.appendChild(frag);
    }

    function refreshList() {
      updateTriggerDisplay();
      listEl.innerHTML = '';
      const q = normalizeSearch(searchQuery);

      const webMatches = GOOGLE_FONTS.filter(
        (f) => !q || normalizeSearch(f.family).includes(q) || normalizeSearch(f.label).includes(q)
      );

      const pcMatches = cachedPcFonts
        .filter((fam) => !GOOGLE_FONT_SET.has(fam))
        .filter((fam) => !q || normalizeSearch(fam).includes(q))
        .map((fam) => ({ family: fam, label: fam }));

      renderGroup(`Fuentes Web (Google Fonts • ${webMatches.length})`, webMatches);

      if (cachedPcFonts.length > 0) {
        renderGroup(`Fuentes del Sistema (PC • ${pcMatches.length})`, pcMatches);
      } else if (!q) {
        const hint = document.createElement('div');
        hint.className = 'wfp-empty-hint';
        hint.textContent = 'Pulsa "🖥 Fuentes PC" para cargar todas las fuentes instaladas en tu computadora.';
        listEl.appendChild(hint);
      }

      if (webMatches.length === 0 && pcMatches.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'wfp-empty-hint';
        empty.textContent = `No se encontró "${searchQuery}". Puedes aplicarla escribiéndola abajo en "Usar".`;
        listEl.appendChild(empty);
      }
    }

    function openDropdown() {
      // Cerrar otros pickers abiertos
      activePickers.forEach((p) => {
        if (p !== api) p.close();
      });
      isOpen = true;
      dropdown.classList.remove('hidden');
      refreshList();
      requestAnimationFrame(() => searchInput.focus());
    }

    function closeDropdown() {
      isOpen = false;
      dropdown.classList.add('hidden');
    }

    triggerBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isOpen) closeDropdown();
      else openDropdown();
    });

    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value;
      refreshList();
    });

    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeDropdown();
      }
    });

    manualApplyBtn.addEventListener('click', () => {
      const val = manualInput.value.trim();
      if (!val) return;
      selectFont(val, true);
      manualInput.value = '';
    });

    manualInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        manualApplyBtn.click();
      }
    });

    loadPcBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const prevHtml = loadPcBtn.innerHTML;
      loadPcBtn.disabled = true;
      loadPcBtn.innerHTML = '<span>⏳</span><span>Leyendo...</span>';
      try {
        const result = await loadLocalSystemFonts();
        if (typeof onStatus === 'function') {
          onStatus(result.message, result.supported ? 'success' : 'info');
        }
        if (result.supported) {
          openDropdown();
        }
      } catch (err) {
        if (typeof onStatus === 'function') {
          onStatus(
            `No se otorgó permiso para leer fuentes locales (${err instanceof Error ? err.message : String(err)}). Puedes escribir el nombre de la fuente manualmente.`,
            'error'
          );
        }
      } finally {
        loadPcBtn.disabled = false;
        loadPcBtn.innerHTML = prevHtml;
        updateTriggerDisplay();
      }
    });

    document.addEventListener('mousedown', (e) => {
      if (isOpen && !container.contains(e.target)) {
        closeDropdown();
      }
    });

    const api = {
      setValue(family) {
        selectedFont = (family || 'Montserrat').trim();
        preloadFont(selectedFont);
        updateTriggerDisplay();
      },
      getValue() {
        return selectedFont;
      },
      refreshList,
      close: closeDropdown,
    };

    activePickers.add(api);
    updateTriggerDisplay();
    return api;
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      clearFontAvailabilityCache();
      activePickers.forEach((picker) => picker.refreshList());
    });
  }

  global.DBFontPicker = {
    GOOGLE_FONTS,
    buildFontStack,
    isFontAvailable,
    getFallbackInfo,
    preloadFont,
    loadLocalSystemFonts,
    createWordFontPicker,
  };
})(window);
