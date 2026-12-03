(function (global) {
  'use strict';

  const BAR_COUNT_16_9 = 64;
  const BAR_COUNT_9_16 = 44;

  const VISUALIZER_CATALOG = [
    { id: 'classic', label: '1. Barras de Amplificador Clásicas (Con reflejo)', short: 'Barras Clásicas' },
    { id: 'neonWaves', label: '2. Ondas de Neón Entrelazadas (Líneas fluidas)', short: 'Ondas Neón' },
    { id: 'hybrid', label: '3. Espectro Híbrido (Barras + ondas fluidas)', short: 'Espectro Híbrido' },
    { id: 'mirrorMesh', label: '4. Malla Simétrica / Espejo (Desde eje central)', short: 'Malla Simétrica' },
    { id: 'ribbon3d', label: '5. Cinta Fluida 3D (Degradado luminoso)', short: 'Cinta 3D' },
    { id: 'centralPulse', label: '6. Pulso Central Multicolor (Malla densa)', short: 'Pulso Multicolor' },
    { id: 'capsuleBars', label: '7. Barras Cápsula Simétricas (Digital moderno)', short: 'Cápsulas Digitales' },
    { id: 'neonTrail3d', label: '8. Estela de Neón Larga Exposición 3D (Referencia Exacta)', short: 'Estela Neón 3D' },
    { id: 'vintageVu', label: '9. Vúmetro Analógico Vintage (Agujas y LED dB)', short: 'Vúmetro Vintage' },
    { id: 'ledSegmented', label: '10. Ecualizador LED Segmentado (Bloques + Peak Hold)', short: 'LED Segmentado' },
    { id: 'silkAurora', label: '11. Onda de Seda / Aurora Boreal', short: 'Aurora Boreal' },
    { id: 'rhythmParticles', label: '12. Partículas Rítmicas en Suspensión', short: 'Partículas Rítmicas' },
    { id: 'guitarStrings', label: '13. Cuerdas de Guitarra / Requinto Vibrantes (6 cuerdas)', short: 'Cuerdas Requinto' },
    { id: 'crtOscilloscope', label: '14. Osciloscopio de Tubo CRT (Fósforo y retícula)', short: 'Osciloscopio CRT' },
    { id: 'sonarRings', label: '15. Ondas Concéntricas / Sonar Acústico', short: 'Sonar Acústico' },
    { id: 'synthMountains', label: '16. Montañas Topográficas 3D (Synthwave)', short: 'Montañas 3D' },
    { id: 'sunCorona', label: '17. Pétalos / Corona Espectral Semicircular', short: 'Corona Solar' },
    { id: 'dnaHelix', label: '18. Doble Hélice ADN Luminosa', short: 'Hélice ADN' },
    { id: 'digitalRain', label: '19. Lluvia Digital / Cascada de Frecuencias', short: 'Lluvia Digital' },
    { id: 'neonEcg', label: '20. Pulso Cardíaco / Electrocardiograma Neón', short: 'Pulso ECG Neón' },
    { id: 'crystalBars', label: '21. Barras Piramidales / Cristal Biselado', short: 'Cristal Biselado' },
    { id: 'acousticFlame', label: '22. Flama / Fuego Acústico', short: 'Fuego Acústico' },
    { id: 'constellation', label: '23. Constelación Conectada (Nodos y Redes)', short: 'Constelación' },
  ];

  const VISUALIZER_SHORT_MAP = {};
  VISUALIZER_CATALOG.forEach((item) => {
    VISUALIZER_SHORT_MAP[item.id] = item.short;
  });

  /**
   * Motor de análisis reactivo ("online" con la melodía) y renderizado de los 23 estilos
   * de visualizador de audio para dB del Alma.
   */
  class ReactiveVisualizerEngine {
    constructor() {
      this.smoothedBars = new Float32Array(BAR_COUNT_16_9);
      this.peakCaps = new Float32Array(BAR_COUNT_16_9);
      this.smoothedWave = new Float32Array(128);
      this.rollingEnergy = 0.25;
      this.prevBass = 0;
      this.prevMid = 0;

      // Buffers persistentes para estilos con estela, física e historial
      this.trailCanvas = document.createElement('canvas');
      this.trailCtx = this.trailCanvas.getContext('2d');
      this.lastStyle = 'classic';

      // Estilo 9: Agujas VU suavizadas
      this.vuLeft = 0.12;
      this.vuRight = 0.12;

      // Estilo 12: Partículas rítmicas
      this.particles = [];

      // Estilo 13: 6 cuerdas de guitarra/requinto
      this.stringEnergy = new Float32Array(6);

      // Estilo 14: Historial CRT (estela fósforo)
      this.crtHistory = [];

      // Estilo 15: Anillos de sonar expansivos
      this.sonarRings = [];
      this.lastSonarEmit = -10;

      // Estilo 16: Historial topográfico 3D
      this.mountainHistory = [];
      this.mountainTick = 0;

      // Estilo 19: Lluvia digital
      this.rainDrops = [];

      // Estilo 20: Electrocardiograma Neón
      this.ecgBuffer = new Float32Array(110);
      this.ecgSpikeCooldown = 0;
      this.ecgPhase = 0;

      // Estilo 23: Nodos constelación
      this.constellationNodes = [];
    }

    ensureSize(barCount) {
      if (this.smoothedBars.length !== barCount) {
        this.smoothedBars = new Float32Array(barCount);
        this.peakCaps = new Float32Array(barCount);
      }
    }

    sampleAudio(barCount, isActiveAudio, analyser, freqData, timeData, timeSec) {
      this.ensureSize(barCount);
      let bassEnergy = 0;
      let midEnergy = 0;
      let trebleEnergy = 0;
      let transientPunch = 0;

      if (isActiveAudio && analyser && freqData && timeData) {
        analyser.getByteFrequencyData(freqData);
        analyser.getByteTimeDomainData(timeData);

        const binCount = freqData.length;

        // Graves (bongó / bajo): bins 1..20
        let bassSum = 0;
        let bassMax = 0;
        const bassEnd = Math.min(20, binCount - 1);
        for (let i = 1; i <= bassEnd; i++) {
          const v = freqData[i] / 255;
          bassSum += v;
          if (v > bassMax) bassMax = v;
        }
        bassEnergy = (bassSum / Math.max(1, bassEnd)) * 0.62 + bassMax * 0.38;

        // Medios (requinto / voz): bins 21..115
        let midSum = 0;
        const midStart = Math.min(21, binCount - 1);
        const midEnd = Math.min(115, binCount - 1);
        for (let i = midStart; i <= midEnd; i++) midSum += freqData[i] / 255;
        midEnergy = midSum / Math.max(1, midEnd - midStart + 1);

        // Agudos (güira / platillos / brillo): bins 116..340
        let trebSum = 0;
        const trebStart = Math.min(116, binCount - 1);
        const trebEnd = Math.min(340, binCount - 1);
        for (let i = trebStart; i <= trebEnd; i++) trebSum += freqData[i] / 255;
        trebleEnergy = trebSum / Math.max(1, trebEnd - trebStart + 1);

        // Ganancia adaptativa automática
        const instantEnergy = bassEnergy * 0.45 + midEnergy * 0.35 + trebleEnergy * 0.2;
        this.rollingEnergy = this.rollingEnergy * 0.94 + Math.max(0.14, instantEnergy) * 0.06;
        const autoGain = Math.max(0.95, Math.min(2.2, 0.54 / Math.max(0.16, this.rollingEnergy)));

        transientPunch = Math.max(0, bassEnergy - this.prevBass) * 2.6;
        this.prevBass = this.prevBass * 0.66 + bassEnergy * 0.34;
        this.prevMid = this.prevMid * 0.7 + midEnergy * 0.3;

        const minBin = 1;
        const maxBin = Math.min(binCount - 1, Math.floor(binCount * 0.62));

        for (let i = 0; i < barCount; i++) {
          const t0 = i / barCount;
          const t1 = (i + 1) / barCount;
          const b0 = Math.floor(minBin * Math.pow(maxBin / minBin, t0));
          const b1 = Math.max(b0 + 1, Math.floor(minBin * Math.pow(maxBin / minBin, t1)));

          let sum = 0;
          let peak = 0;
          for (let b = b0; b < Math.min(b1, binCount); b++) {
            const val = freqData[b] / 255;
            sum += val;
            if (val > peak) peak = val;
          }
          const avg = sum / Math.max(1, b1 - b0);
          const freqTilt = 0.88 + t0 * 0.74;
          const raw = (avg * 0.42 + peak * 0.58) * freqTilt * autoGain;
          const target = Math.min(
            1,
            Math.pow(Math.max(0, raw), 0.86) + transientPunch * (1 - t0) * 0.15
          );

          const prev = this.smoothedBars[i] || 0;
          this.smoothedBars[i] =
            target > prev ? prev * 0.2 + target * 0.8 : prev * 0.65 + target * 0.35;

          if (this.smoothedBars[i] > this.peakCaps[i]) {
            this.peakCaps[i] = this.smoothedBars[i];
          } else {
            this.peakCaps[i] = Math.max(this.smoothedBars[i], this.peakCaps[i] - 0.018);
          }
        }

        const waveLen = this.smoothedWave.length;
        const step = Math.max(1, Math.floor(timeData.length / waveLen));
        for (let i = 0; i < waveLen; i++) {
          const sample = ((timeData[i * step] || 128) - 128) / 128;
          const boosted = Math.max(-1, Math.min(1, sample * (1.6 * autoGain)));
          this.smoothedWave[i] = this.smoothedWave[i] * 0.3 + boosted * 0.7;
        }
      } else {
        // Animación elegante en reposo para previsualizar cualquiera de los 23 estilos
        for (let i = 0; i < barCount; i++) {
          const norm = i / barCount;
          const env = Math.sin(norm * Math.PI);
          const wave =
            0.12 +
            env *
              (0.24 +
                0.16 * Math.sin(timeSec * 2.8 + i * 0.35) +
                0.11 * Math.cos(timeSec * 4.4 - i * 0.52));
          this.smoothedBars[i] = Math.max(0.05, Math.min(0.78, wave));
          this.peakCaps[i] = Math.min(0.84, this.smoothedBars[i] + 0.045);
        }
        for (let i = 0; i < this.smoothedWave.length; i++) {
          const norm = i / (this.smoothedWave.length - 1);
          const env = Math.sin(norm * Math.PI);
          this.smoothedWave[i] =
            env *
            (0.34 * Math.sin(norm * Math.PI * 6 - timeSec * 4.5) +
              0.16 * Math.sin(norm * Math.PI * 11 + timeSec * 6.2));
        }
        bassEnergy = 0.3 + 0.14 * Math.sin(timeSec * 2.8);
        midEnergy = 0.26 + 0.1 * Math.cos(timeSec * 3.4);
        trebleEnergy = 0.22 + 0.08 * Math.sin(timeSec * 4.5);
        transientPunch = Math.max(0, Math.sin(timeSec * 3.8) - 0.72) * 2.5;
      }

      return {
        bassEnergy: Math.min(1, bassEnergy),
        midEnergy: Math.min(1, midEnergy),
        trebleEnergy: Math.min(1, trebleEnergy),
        transientPunch: Math.min(1, transientPunch),
      };
    }

    draw(ctx, opts) {
      const { style } = opts;
      if (style !== this.lastStyle) {
        // Limpiar estela persistente al cambiar de estilo
        if (this.trailCtx) {
          this.trailCtx.clearRect(0, 0, this.trailCanvas.width, this.trailCanvas.height);
        }
        this.lastStyle = style;
      }

      switch (style) {
        case 'neonWaves':
          this.drawNeonWaves(ctx, opts);
          break;
        case 'hybrid':
          this.drawHybrid(ctx, opts);
          break;
        case 'mirrorMesh':
          this.drawMirrorMesh(ctx, opts);
          break;
        case 'ribbon3d':
          this.drawRibbon3D(ctx, opts);
          break;
        case 'centralPulse':
          this.drawCentralPulse(ctx, opts);
          break;
        case 'capsuleBars':
          this.drawCapsuleBars(ctx, opts);
          break;
        case 'neonTrail3d':
          this.drawNeonTrail3D(ctx, opts);
          break;
        case 'vintageVu':
          this.drawVintageVU(ctx, opts);
          break;
        case 'ledSegmented':
          this.drawLedSegmented(ctx, opts);
          break;
        case 'silkAurora':
          this.drawSilkAurora(ctx, opts);
          break;
        case 'rhythmParticles':
          this.drawRhythmParticles(ctx, opts);
          break;
        case 'guitarStrings':
          this.drawGuitarStrings(ctx, opts);
          break;
        case 'crtOscilloscope':
          this.drawCrtOscilloscope(ctx, opts);
          break;
        case 'sonarRings':
          this.drawSonarRings(ctx, opts);
          break;
        case 'synthMountains':
          this.drawSynthMountains(ctx, opts);
          break;
        case 'sunCorona':
          this.drawSunCorona(ctx, opts);
          break;
        case 'dnaHelix':
          this.drawDnaHelix(ctx, opts);
          break;
        case 'digitalRain':
          this.drawDigitalRain(ctx, opts);
          break;
        case 'neonEcg':
          this.drawNeonECG(ctx, opts);
          break;
        case 'crystalBars':
          this.drawCrystalBars(ctx, opts);
          break;
        case 'acousticFlame':
          this.drawAcousticFlame(ctx, opts);
          break;
        case 'constellation':
          this.drawConstellation(ctx, opts);
          break;
        case 'classic':
          this.drawClassicBars(ctx, opts);
          break;
        default:
          if (typeof this.extraDrawers?.[style] === 'function') {
            this.extraDrawers[style].call(this, ctx, opts);
          } else {
            this.drawClassicBars(ctx, opts);
          }
          break;
      }
    }

    drawRoundedRect(ctx, x, y, w, h, r) {
      const radius = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.arcTo(x + w, y, x + w, y + h, radius);
      ctx.arcTo(x + w, y + h, x, y + h, radius);
      ctx.arcTo(x, y + h, x, y, radius);
      ctx.arcTo(x, y, x + w, y, radius);
      ctx.closePath();
    }

    // -----------------------------------------------------------------------
    // ESTILO 1: Barras de Amplificador Clásicas (Con reflejo)
    // -----------------------------------------------------------------------
    drawClassicBars(ctx, opts) {
      const { W, H, vizX, vizWidth, vizBaselineY, vizMaxH, barCount, accent, energy } = opts;

      const ampGlow = ctx.createRadialGradient(
        W / 2,
        vizBaselineY,
        vizWidth * 0.05,
        W / 2,
        vizBaselineY,
        vizWidth * 0.58
      );
      ampGlow.addColorStop(0, accent.soft);
      ampGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ampGlow;
      ctx.fillRect(vizX - 40, vizBaselineY - vizMaxH * 1.15, vizWidth + 80, vizMaxH * 1.5);

      ctx.save();
      ctx.strokeStyle = accent.border;
      ctx.lineWidth = Math.max(1.5, H * 0.0018);
      ctx.shadowColor = accent.glow;
      ctx.shadowBlur = 12 + energy.bassEnergy * 22;
      ctx.beginPath();
      ctx.moveTo(vizX, vizBaselineY + 2);
      ctx.lineTo(vizX + vizWidth, vizBaselineY + 2);
      ctx.stroke();
      ctx.restore();

      const slotW = vizWidth / barCount;
      const gap = Math.max(2, slotW * 0.25);
      const barW = Math.max(3, slotW - gap);

      for (let i = 0; i < barCount; i++) {
        const val = this.smoothedBars[i] || 0;
        const peakVal = this.peakCaps[i] || val;
        const barH = Math.max(H * 0.006, val * vizMaxH);
        const x = vizX + i * slotW + gap / 2;
        const y = vizBaselineY - barH;

        const barGrad = ctx.createLinearGradient(0, vizBaselineY, 0, y);
        barGrad.addColorStop(0, accent.deep);
        barGrad.addColorStop(0.55, accent.primary);
        barGrad.addColorStop(1, accent.bright);

        ctx.save();
        ctx.fillStyle = barGrad;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = (8 + val * 24 + energy.trebleEnergy * 12) * (W / 1920 + 0.35);
        this.drawRoundedRect(ctx, x, y, barW, barH, barW * 0.45);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.globalAlpha *= 0.24;
        ctx.fillStyle = accent.primary;
        this.drawRoundedRect(ctx, x, vizBaselineY + 5, barW, barH * 0.24, barW * 0.4);
        ctx.fill();
        ctx.restore();

        const capY = vizBaselineY - Math.max(barH + 4, peakVal * vizMaxH + 4);
        ctx.save();
        ctx.fillStyle = accent.bright;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = 10;
        ctx.fillRect(x, capY - 3, barW, Math.max(2.5, H * 0.0028));
        ctx.restore();
      }
    }

    // -----------------------------------------------------------------------
    // ESTILO 2: Ondas de Neón Entrelazadas
    // -----------------------------------------------------------------------
    drawNeonWaves(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy, timeSec } = opts;
      const centerY = vizBaselineY - vizMaxH * 0.48;
      const amp = vizMaxH * 0.52;
      const pts = 96;
      const scaleStroke = W / 1920 + 0.4;

      const layers = [
        { color: accent.deep, width: 5.5, blur: 24, phase: 0.0, freqMul: 1.0, ampMul: 0.95, alpha: 0.55 },
        { color: accent.primary, width: 3.4, blur: 18, phase: 1.3, freqMul: 1.35, ampMul: 0.85, alpha: 0.88 },
        { color: accent.bright, width: 2.2, blur: 14, phase: 2.6, freqMul: 1.85, ampMul: 0.72, alpha: 0.95 },
        { color: '#ffffff', width: 1.4, blur: 10, phase: 0.6, freqMul: 2.2, ampMul: 0.5, alpha: 0.9 },
      ];

      layers.forEach((layer, lIdx) => {
        ctx.save();
        ctx.strokeStyle = layer.color;
        ctx.lineWidth = layer.width * scaleStroke;
        ctx.globalAlpha *= layer.alpha;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = layer.blur * scaleStroke;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();

        for (let i = 0; i <= pts; i++) {
          const norm = i / pts;
          const x = vizX + norm * vizWidth;
          const taper = Math.pow(Math.sin(norm * Math.PI), 1.35);
          const barIdx = Math.min(this.smoothedBars.length - 1, Math.floor(norm * this.smoothedBars.length));
          const waveIdx = Math.min(this.smoothedWave.length - 1, Math.floor(norm * this.smoothedWave.length));
          const barVal = this.smoothedBars[barIdx] || 0;
          const timeSample = this.smoothedWave[waveIdx] || 0;

          const harmonic =
            Math.sin(norm * Math.PI * (3.5 * layer.freqMul) + timeSec * (3.4 + lIdx * 0.8) + layer.phase) *
            (0.28 + barVal * 0.85 + energy.bassEnergy * 0.25);
          const y =
            centerY +
            taper * amp * layer.ampMul * (harmonic * 0.65 + timeSample * (0.55 + energy.midEnergy * 0.55));
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      });
    }

    // -----------------------------------------------------------------------
    // ESTILO 3: Espectro Híbrido
    // -----------------------------------------------------------------------
    drawHybrid(ctx, opts) {
      const { W, H, vizX, vizWidth, vizBaselineY, vizMaxH, barCount, accent, energy, timeSec } = opts;
      const slotW = vizWidth / barCount;
      const gap = Math.max(2, slotW * 0.32);
      const barW = Math.max(2.5, slotW - gap);

      for (let i = 0; i < barCount; i++) {
        const val = this.smoothedBars[i] || 0;
        const barH = Math.max(H * 0.005, val * vizMaxH * 0.88);
        const x = vizX + i * slotW + gap / 2;
        const y = vizBaselineY - barH;
        const barGrad = ctx.createLinearGradient(0, vizBaselineY, 0, y);
        barGrad.addColorStop(0, accent.soft);
        barGrad.addColorStop(0.7, accent.primary);
        barGrad.addColorStop(1, accent.bright);

        ctx.save();
        ctx.globalAlpha *= 0.45 + val * 0.35;
        ctx.fillStyle = barGrad;
        this.drawRoundedRect(ctx, x, y, barW, barH, barW * 0.45);
        ctx.fill();
        ctx.restore();
      }

      const centerY = vizBaselineY - vizMaxH * 0.44;
      const amp = vizMaxH * 0.45;
      const pts = 96;
      const strokeScale = W / 1920 + 0.4;

      [
        { color: accent.bright, width: 3.0, phase: 0, alpha: 0.95 },
        { color: '#ffffff', width: 1.6, phase: 1.7, alpha: 0.85 },
      ].forEach((lineCfg) => {
        ctx.save();
        ctx.strokeStyle = lineCfg.color;
        ctx.lineWidth = lineCfg.width * strokeScale;
        ctx.globalAlpha *= lineCfg.alpha;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = 18 * strokeScale;
        ctx.beginPath();
        for (let i = 0; i <= pts; i++) {
          const norm = i / pts;
          const x = vizX + norm * vizWidth;
          const taper = Math.sin(norm * Math.PI);
          const wIdx = Math.min(this.smoothedWave.length - 1, Math.floor(norm * this.smoothedWave.length));
          const bIdx = Math.min(this.smoothedBars.length - 1, Math.floor(norm * this.smoothedBars.length));
          const y =
            centerY +
            taper *
              amp *
              ((this.smoothedWave[wIdx] || 0) * 0.72 +
                Math.sin(norm * Math.PI * 5 + timeSec * 4 + lineCfg.phase) *
                  (0.22 + (this.smoothedBars[bIdx] || 0) * 0.55 + energy.bassEnergy * 0.2));
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      });
    }

    // -----------------------------------------------------------------------
    // ESTILO 4: Malla Simétrica / Espejo
    // -----------------------------------------------------------------------
    drawMirrorMesh(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy, timeSec } = opts;
      const axisY = vizBaselineY - vizMaxH * 0.48;
      const halfMax = vizMaxH * 0.48;
      const pts = 90;
      const strands = 7;
      const strokeScale = W / 1920 + 0.35;

      ctx.save();
      ctx.strokeStyle = accent.border;
      ctx.lineWidth = 1.4 * strokeScale;
      ctx.shadowColor = accent.glow;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(vizX, axisY);
      ctx.lineTo(vizX + vizWidth, axisY);
      ctx.stroke();
      ctx.restore();

      for (let s = 0; s < strands; s++) {
        const layerFactor = (s + 1) / strands;
        const alpha = 0.25 + (1 - layerFactor) * 0.72;
        const color = s === 0 ? '#ffffff' : s < 3 ? accent.bright : accent.primary;

        for (const dir of [-1, 1]) {
          ctx.save();
          ctx.strokeStyle = color;
          ctx.lineWidth = (s === 0 ? 2.1 : 1.25) * strokeScale;
          ctx.globalAlpha *= alpha;
          ctx.shadowColor = accent.glow;
          ctx.shadowBlur = (s < 2 ? 14 : 6) * strokeScale;
          ctx.beginPath();
          for (let i = 0; i <= pts; i++) {
            const norm = i / pts;
            const x = vizX + norm * vizWidth;
            const env = Math.pow(Math.sin(norm * Math.PI), 1.4);
            const symNorm = Math.abs(norm - 0.5) * 2;
            const barIdx = Math.min(this.smoothedBars.length - 1, Math.floor(symNorm * (this.smoothedBars.length * 0.85)));
            const val = this.smoothedBars[barIdx] || 0;
            const ripple = 0.72 + 0.28 * Math.sin(norm * Math.PI * (4 + s * 1.1) - timeSec * (3.2 + s * 0.35));
            const offset = env * halfMax * (0.14 + val * 0.95 + energy.bassEnergy * 0.15) * layerFactor * ripple;
            const y = axisY + dir * offset;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // -----------------------------------------------------------------------
    // ESTILO 5: Cinta Fluida 3D
    // -----------------------------------------------------------------------
    drawRibbon3D(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy, timeSec } = opts;
      const centerY = vizBaselineY - vizMaxH * 0.48;
      const amp = vizMaxH * 0.48;
      const pts = 96;
      const strokeScale = W / 1920 + 0.35;

      const ribbons = [
        { phase: 1.5, ampMul: 0.72, thickness: vizMaxH * 0.14, alpha: 0.35, colorTop: accent.deep, colorBot: accent.soft },
        { phase: 0.0, ampMul: 1.0, thickness: vizMaxH * 0.18, alpha: 0.78, colorTop: accent.bright, colorBot: accent.deep },
      ];

      ribbons.forEach((rb) => {
        const topPts = [];
        const botPts = [];
        for (let i = 0; i <= pts; i++) {
          const norm = i / pts;
          const x = vizX + norm * vizWidth;
          const taper = Math.pow(Math.sin(norm * Math.PI), 1.3);
          const bIdx = Math.min(this.smoothedBars.length - 1, Math.floor(norm * this.smoothedBars.length));
          const wIdx = Math.min(this.smoothedWave.length - 1, Math.floor(norm * this.smoothedWave.length));
          const bVal = this.smoothedBars[bIdx] || 0;
          const wVal = this.smoothedWave[wIdx] || 0;

          const centerOffset =
            taper * amp * rb.ampMul * (Math.sin(norm * Math.PI * 3.5 - timeSec * 3.1 + rb.phase) * (0.35 + bVal * 0.7) + wVal * 0.42);
          const twist =
            taper * rb.thickness * (0.35 + bVal * 0.85 + energy.bassEnergy * 0.25) * (0.65 + 0.35 * Math.cos(norm * Math.PI * 3 - timeSec * 2.4 + rb.phase));

          topPts.push({ x, y: centerY + centerOffset - twist * 0.65 });
          botPts.push({ x, y: centerY + centerOffset + twist * 0.65 });
        }

        ctx.save();
        ctx.globalAlpha *= rb.alpha;
        const grad = ctx.createLinearGradient(vizX, centerY - amp, vizX + vizWidth, centerY + amp);
        grad.addColorStop(0, rb.colorBot);
        grad.addColorStop(0.5, rb.colorTop);
        grad.addColorStop(1, rb.colorBot);
        ctx.fillStyle = grad;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = 22 * strokeScale;

        ctx.beginPath();
        topPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        for (let i = botPts.length - 1; i >= 0; i--) ctx.lineTo(botPts[i].x, botPts[i].y);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.0 * strokeScale;
        ctx.globalAlpha *= rb.alpha * 0.95;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = 14 * strokeScale;
        ctx.beginPath();
        topPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
        ctx.restore();
      });
    }

    // -----------------------------------------------------------------------
    // ESTILO 6: Pulso Central Multicolor
    // -----------------------------------------------------------------------
    drawCentralPulse(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy, timeSec } = opts;
      const centerY = vizBaselineY - vizMaxH * 0.48;
      const amp = vizMaxH * 0.52;
      const pts = 96;
      const strandCount = 13;
      const strokeScale = W / 1920 + 0.32;
      const spectrumColors = [accent.bright, '#38bdf8', accent.primary, '#c084fc', '#34d399', '#fbbf24', '#f472b6'];

      const coreGlow = ctx.createRadialGradient(W / 2, centerY, 4, W / 2, centerY, vizWidth * (0.28 + energy.bassEnergy * 0.22));
      coreGlow.addColorStop(0, accent.soft);
      coreGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = coreGlow;
      ctx.fillRect(vizX, centerY - amp * 1.2, vizWidth, amp * 2.4);

      for (let s = 0; s < strandCount; s++) {
        const ratio = (s - (strandCount - 1) / 2) / ((strandCount - 1) / 2);
        const color = spectrumColors[s % spectrumColors.length];
        const centerBoost = 1 - Math.abs(ratio) * 0.35;

        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = (Math.abs(ratio) < 0.2 ? 2.3 : 1.2) * strokeScale;
        ctx.globalAlpha *= 0.34 + centerBoost * 0.58;
        ctx.shadowColor = color;
        ctx.shadowBlur = (Math.abs(ratio) < 0.3 ? 16 : 8) * strokeScale;
        ctx.beginPath();

        for (let i = 0; i <= pts; i++) {
          const norm = i / pts;
          const x = vizX + norm * vizWidth;
          const centerEnv = Math.pow(Math.sin(norm * Math.PI), 2.1);
          const symIdx = Math.min(this.smoothedBars.length - 1, Math.floor(Math.abs(norm - 0.5) * 2 * (this.smoothedBars.length * 0.8)));
          const barVal = this.smoothedBars[symIdx] || 0;
          const wIdx = Math.min(this.smoothedWave.length - 1, Math.floor(norm * this.smoothedWave.length));
          const waveVal = this.smoothedWave[wIdx] || 0;
          const oscillation = Math.sin(norm * Math.PI * (5 + s * 0.55) - timeSec * (4.2 + s * 0.25)) * (0.32 + barVal * 0.9) + waveVal * 0.5;
          const spread = ratio * amp * 0.55 * centerEnv * (0.4 + energy.bassEnergy * 0.9 + barVal * 0.6);
          const y = centerY + spread + centerEnv * amp * 0.42 * centerBoost * oscillation;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // -----------------------------------------------------------------------
    // ESTILO 7: Barras Cápsula Simétricas
    // -----------------------------------------------------------------------
    drawCapsuleBars(ctx, opts) {
      const { W, H, vizX, vizWidth, vizBaselineY, vizMaxH, barCount, accent, energy } = opts;
      const centerY = vizBaselineY - vizMaxH * 0.48;
      const slotW = vizWidth / barCount;
      const gap = Math.max(3, slotW * 0.34);
      const barW = Math.max(4, slotW - gap);

      ctx.save();
      ctx.strokeStyle = accent.soft;
      ctx.lineWidth = Math.max(1.5, H * 0.0018);
      ctx.beginPath();
      ctx.moveTo(vizX, centerY);
      ctx.lineTo(vizX + vizWidth, centerY);
      ctx.stroke();
      ctx.restore();

      for (let i = 0; i < barCount; i++) {
        const distFromCenter = Math.abs(i - (barCount - 1) / 2) / ((barCount - 1) / 2);
        const freqIdx = Math.min(this.smoothedBars.length - 1, Math.floor(distFromCenter * (this.smoothedBars.length * 0.85)));
        const val = this.smoothedBars[freqIdx] || 0;
        const totalH = Math.max(barW * 1.2, val * vizMaxH * 0.98);
        const x = vizX + i * slotW + gap / 2;
        const y = centerY - totalH / 2;

        const capGrad = ctx.createLinearGradient(0, y, 0, y + totalH);
        capGrad.addColorStop(0, accent.bright);
        capGrad.addColorStop(0.5, accent.primary);
        capGrad.addColorStop(1, accent.bright);

        ctx.save();
        ctx.fillStyle = capGrad;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = (8 + val * 20 + energy.bassEnergy * 10) * (W / 1920 + 0.35);
        this.drawRoundedRect(ctx, x, y, barW, totalH, barW / 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // -----------------------------------------------------------------------
    // ESTILO 8: Estela de Neón Larga Exposición 3D (Referencia Exacta Light-Painting)
    // Nace estrecha/desenfocada en profundidad izquierda -> se expande diagonalmente
    // nítida y gigante hacia el primer plano derecho con 6 filamentos blancos + halo neón
    // y búfer persistente de estela ahumada/luminosa.
    // -----------------------------------------------------------------------
    drawNeonTrail3D(ctx, opts) {
      const { W, H, vizBaselineY, vizMaxH, accent, energy, timeSec } = opts;

      // Ocupa de extremo izquierdo (x=0) a extremo derecho (x=W) para verdadera fuga 3D diagonal
      const tw = Math.max(320, Math.round(W));
      const th = Math.max(180, Math.round(Math.min(H * 0.62, vizMaxH * 2.15)));
      if (this.trailCanvas.width !== tw || this.trailCanvas.height !== th) {
        this.trailCanvas.width = tw;
        this.trailCanvas.height = th;
      }

      const tCtx = this.trailCtx;

      // Desvanecimiento alfa gradual tipo "Light Painting" (larga exposición ahumada)
      tCtx.save();
      tCtx.globalCompositeOperation = 'destination-out';
      tCtx.fillStyle = 'rgba(0, 0, 0, 0.11)';
      tCtx.fillRect(0, 0, tw, th);
      tCtx.restore();

      const pts = 110;
      const strokeScale = W / 1920 + 0.45;
      // Diagonal 3D: punto de fuga lejano arriba-izquierda -> primer plano grande abajo-derecha
      const startY = th * 0.3;
      const endY = th * 0.68;

      // 6 filamentos sinusoidales entrelazados (halo ancho neón + núcleo blanco puro #FFFFFF)
      const filaments = [
        { phase: 0.0, freq: 2.8, speed: 3.4, ampMul: 1.0, haloW: 7.5, coreW: 2.1, haloBlur: 34, color: accent.primary },
        { phase: 1.05, freq: 3.5, speed: 4.1, ampMul: 0.9, haloW: 6.4, coreW: 1.8, haloBlur: 30, color: accent.bright },
        { phase: 2.15, freq: 4.2, speed: 3.7, ampMul: 0.82, haloW: 5.8, coreW: 1.6, haloBlur: 28, color: accent.deep },
        { phase: 3.3, freq: 2.4, speed: 4.6, ampMul: 0.74, haloW: 5.2, coreW: 1.5, haloBlur: 26, color: accent.primary },
        { phase: 4.4, freq: 4.9, speed: 3.1, ampMul: 0.66, haloW: 4.8, coreW: 1.35, haloBlur: 24, color: accent.bright },
        { phase: 5.35, freq: 3.1, speed: 5.0, ampMul: 0.58, haloW: 4.2, coreW: 1.2, haloBlur: 22, color: accent.primary },
      ];

      tCtx.save();
      tCtx.globalCompositeOperation = 'lighter';

      const segs = 14;
      const ptsPerSeg = Math.floor(pts / segs);

      filaments.forEach((fl, fIdx) => {
        // Precalcular coordenadas de este filamento para dibujar halo + núcleo exactos
        const coords = new Array(pts + 1);
        for (let i = 0; i <= pts; i++) {
          const norm = i / pts; // 0 (fondo lejano izquierdo) -> 1 (primer plano derecho)
          const x = norm * tw;
          const diagBaseY = startY + (endY - startY) * Math.pow(norm, 1.08);
          // Expansión exponencial de perspectiva 3D
          const perspAmp = 0.05 + Math.pow(norm, 1.85) * 1.15;

          const bIdx = Math.min(this.smoothedBars.length - 1, Math.floor(norm * this.smoothedBars.length));
          const wIdx = Math.min(this.smoothedWave.length - 1, Math.floor(norm * this.smoothedWave.length));
          const bVal = this.smoothedBars[bIdx] || 0;
          const wVal = this.smoothedWave[wIdx] || 0;

          const elastic =
            Math.sin(norm * Math.PI * fl.freq - timeSec * fl.speed + fl.phase) *
              (0.32 + bVal * 0.82 + energy.bassEnergy * 0.28) +
            Math.cos(norm * Math.PI * (fl.freq * 1.65) + timeSec * (fl.speed * 0.75) + fIdx) *
              (0.14 + energy.midEnergy * 0.32) +
            wVal * (0.48 + energy.trebleEnergy * 0.35);

          const y = diagBaseY + th * 0.34 * perspAmp * fl.ampMul * elastic;
          coords[i] = { x, y };
        }

        // Dibujar por segmentos en profundidad: desenfocado/translúcido a la izq -> nítido/enorme a la der
        for (let s = 0; s < segs; s++) {
          const depth = (s + 0.5) / segs; // 0..1
          const iStart = s * ptsPerSeg;
          const iEnd = s === segs - 1 ? pts : (s + 1) * ptsPerSeg;

          // 1) Halo ancho neón (izquierda difuminada/translúcida -> derecha intensa)
          tCtx.save();
          tCtx.strokeStyle = fl.color;
          tCtx.lineWidth = Math.max(1.2, fl.haloW * (0.18 + Math.pow(depth, 1.55) * 1.15) * strokeScale);
          tCtx.globalAlpha = 0.1 + Math.pow(depth, 1.35) * 0.36;
          tCtx.shadowColor = accent.glow;
          tCtx.shadowBlur = fl.haloBlur * (1.35 - depth * 0.35) * strokeScale;
          tCtx.lineCap = 'round';
          tCtx.lineJoin = 'round';
          tCtx.beginPath();
          for (let i = iStart; i <= iEnd; i++) {
            const p = coords[i];
            if (i === iStart) tCtx.moveTo(p.x, p.y);
            else tCtx.lineTo(p.x, p.y);
          }
          tCtx.stroke();
          tCtx.restore();

          // 2) Núcleo blanco puro (#FFFFFF) fino y nítido que cobra fuerza hacia el primer plano derecho
          tCtx.save();
          tCtx.strokeStyle = '#ffffff';
          tCtx.lineWidth = Math.max(0.6, fl.coreW * (0.15 + Math.pow(depth, 1.65) * 1.1) * strokeScale);
          tCtx.globalAlpha = 0.08 + Math.pow(depth, 1.7) * 0.78;
          tCtx.shadowColor = '#ffffff';
          tCtx.shadowBlur = (6 + depth * 10) * strokeScale;
          tCtx.lineCap = 'round';
          tCtx.lineJoin = 'round';
          tCtx.beginPath();
          for (let i = iStart; i <= iEnd; i++) {
            const p = coords[i];
            if (i === iStart) tCtx.moveTo(p.x, p.y);
            else tCtx.lineTo(p.x, p.y);
          }
          tCtx.stroke();
          tCtx.restore();
        }
      });

      tCtx.restore();

      // Resplandor ambiental difuminado en el punto de entrada izquierdo y salida derecha
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const drawTopY = vizBaselineY - th * 0.76;
      ctx.drawImage(this.trailCanvas, 0, drawTopY);
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // ESTILO 9: Vúmetro Analógico Vintage (Agujas y LED en dB)
    // -----------------------------------------------------------------------
    drawVintageVU(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy } = opts;

      // Dos canales (Graves/Izquierdo y Melodía-Agudos/Derecho) con amortiguación realista de aguja
      const targetL = Math.min(1, energy.bassEnergy * 0.95 + energy.midEnergy * 0.35);
      const targetR = Math.min(1, energy.midEnergy * 0.8 + energy.trebleEnergy * 0.65 + energy.bassEnergy * 0.2);
      this.vuLeft = targetL > this.vuLeft ? this.vuLeft * 0.3 + targetL * 0.7 : this.vuLeft * 0.84 + targetL * 0.16;
      this.vuRight = targetR > this.vuRight ? this.vuRight * 0.3 + targetR * 0.7 : this.vuRight * 0.84 + targetR * 0.16;

      const gap = Math.max(16, vizWidth * 0.035);
      const meterW = (vizWidth - gap) / 2;
      const meterH = Math.max(95, vizMaxH * 0.96);
      const topY = vizBaselineY - meterH;
      const meters = [
        { x: vizX, val: this.vuLeft, label: 'CH L • dB' },
        { x: vizX + meterW + gap, val: this.vuRight, label: 'CH R • dB' },
      ];

      meters.forEach((m) => {
        ctx.save();
        // Carcasa metálica vintage oscura
        ctx.fillStyle = 'rgba(18, 14, 11, 0.88)';
        ctx.strokeStyle = accent.border;
        ctx.lineWidth = 2;
        ctx.shadowColor = 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = 18;
        this.drawRoundedRect(ctx, m.x, topY, meterW, meterH, 16);
        ctx.fill();
        ctx.stroke();

        // Luz cálida de bulbo en el interior de la pantalla VU
        const pad = Math.round(meterH * 0.1);
        const innerX = m.x + pad;
        const innerY = topY + pad;
        const innerW = meterW - pad * 2;
        const innerH = meterH - pad * 2;

        const bulbGrad = ctx.createRadialGradient(
          innerX + innerW / 2,
          innerY + innerH * 0.2,
          10,
          innerX + innerW / 2,
          innerY + innerH * 0.6,
          innerW * 0.68
        );
        bulbGrad.addColorStop(0, 'rgba(254, 243, 199, 0.94)');
        bulbGrad.addColorStop(0.55, 'rgba(245, 208, 132, 0.86)');
        bulbGrad.addColorStop(1, 'rgba(146, 94, 34, 0.88)');
        ctx.fillStyle = bulbGrad;
        ctx.shadowBlur = 0;
        this.drawRoundedRect(ctx, innerX, innerY, innerW, innerH, 10);
        ctx.fill();

        // Arco de escala dB (verde -> ámbar -> rojo)
        const pivotX = innerX + innerW / 2;
        const pivotY = innerY + innerH * 1.06;
        const arcR = Math.min(innerW * 0.44, innerH * 0.88);
        const startA = -Math.PI * 0.78;
        const endA = -Math.PI * 0.22;
        const spanA = endA - startA;

        // Zona verde (-20 a -3 dB)
        ctx.lineWidth = Math.max(4, meterH * 0.045);
        ctx.strokeStyle = '#15803d';
        ctx.beginPath();
        ctx.arc(pivotX, pivotY, arcR, startA, startA + spanA * 0.62);
        ctx.stroke();

        // Zona ámbar (-3 a 0 dB)
        ctx.strokeStyle = '#d97706';
        ctx.beginPath();
        ctx.arc(pivotX, pivotY, arcR, startA + spanA * 0.62, startA + spanA * 0.78);
        ctx.stroke();

        // Zona roja (0 a +3 dB)
        ctx.strokeStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(pivotX, pivotY, arcR, startA + spanA * 0.78, endA);
        ctx.stroke();

        // Marcas y números de dB
        const ticks = ['-20', '-10', '-7', '-5', '-3', '0', '+3'];
        const tickFont = Math.max(9, Math.round(meterH * 0.088));
        ctx.font = `700 ${tickFont}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ticks.forEach((lbl, idx) => {
          const t = idx / (ticks.length - 1);
          const a = startA + t * spanA;
          const r0 = arcR - 6;
          const r1 = arcR + 7;
          ctx.strokeStyle = idx >= 5 ? '#b91c1c' : '#292524';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(pivotX + Math.cos(a) * r0, pivotY + Math.sin(a) * r0);
          ctx.lineTo(pivotX + Math.cos(a) * r1, pivotY + Math.sin(a) * r1);
          ctx.stroke();

          ctx.fillStyle = idx >= 5 ? '#b91c1c' : '#1c1917';
          ctx.fillText(lbl, pivotX + Math.cos(a) * (arcR - tickFont * 1.45), pivotY + Math.sin(a) * (arcR - tickFont * 1.45));
        });

        // Etiqueta VU / canal
        ctx.fillStyle = '#44403c';
        ctx.font = `800 ${Math.max(10, Math.round(meterH * 0.09))}px "Montserrat", sans-serif`;
        ctx.fillText(m.label, pivotX, innerY + innerH * 0.66);

        // LED indicador de pico rojo en esquina superior derecha del medidor
        const isPeak = m.val > 0.78;
        ctx.save();
        ctx.fillStyle = isPeak ? '#ef4444' : 'rgba(127, 29, 29, 0.35)';
        if (isPeak) {
          ctx.shadowColor = '#ef4444';
          ctx.shadowBlur = 14;
        }
        ctx.beginPath();
        ctx.arc(innerX + innerW - 14, innerY + 14, Math.max(4, meterH * 0.036), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Aguja física con sombra
        const needleA = startA + Math.min(1, Math.max(0.03, m.val)) * spanA;
        ctx.save();
        ctx.beginPath();
        ctx.rect(innerX, innerY, innerW, innerH);
        ctx.clip();

        ctx.strokeStyle = '#1c1917';
        ctx.lineWidth = Math.max(2.2, W * 0.0018);
        ctx.lineCap = 'round';
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.moveTo(pivotX, pivotY);
        ctx.lineTo(pivotX + Math.cos(needleA) * (arcR + 8), pivotY + Math.sin(needleA) * (arcR + 8));
        ctx.stroke();

        // Pivote oscuro inferior
        ctx.fillStyle = '#1c1917';
        ctx.beginPath();
        ctx.arc(pivotX, pivotY - 4, Math.max(8, meterH * 0.09), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.restore();
      });
    }

    // -----------------------------------------------------------------------
    // ESTILO 10: Ecualizador LED Segmentado (Bloques + Peak Hold con gravedad)
    // -----------------------------------------------------------------------
    drawLedSegmented(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, barCount, accent } = opts;
      const cols = Math.min(barCount, 48);
      const slotW = vizWidth / cols;
      const gapX = Math.max(3, slotW * 0.22);
      const blockW = Math.max(4, slotW - gapX);
      const rows = 14;
      const gapY = Math.max(2.5, vizMaxH * 0.022);
      const blockH = Math.max(3, (vizMaxH - gapY * (rows - 1)) / rows);

      for (let c = 0; c < cols; c++) {
        const bIdx = Math.floor((c / cols) * this.smoothedBars.length);
        const val = this.smoothedBars[bIdx] || 0;
        const peakVal = this.peakCaps[bIdx] || val;
        const activeRows = Math.round(val * rows);
        const peakRow = Math.min(rows - 1, Math.max(0, Math.floor(peakVal * rows)));
        const x = vizX + c * slotW + gapX / 2;

        for (let r = 0; r < rows; r++) {
          const y = vizBaselineY - (r + 1) * blockH - r * gapY;
          const isLit = r < activeRows;
          const isPeakBlock = r === peakRow && peakVal > 0.08;

          if (!isLit && !isPeakBlock) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
            this.drawRoundedRect(ctx, x, y, blockW, blockH, 2.5);
            ctx.fill();
            continue;
          }

          const ratio = r / (rows - 1);
          let color = accent.primary;
          if (ratio > 0.82) color = '#ff4d6d';
          else if (ratio > 0.58) color = accent.bright;
          else color = accent.primary;

          ctx.save();
          ctx.fillStyle = isPeakBlock && !isLit ? '#ffffff' : color;
          ctx.shadowColor = isPeakBlock ? '#ffffff' : accent.glow;
          ctx.shadowBlur = (isPeakBlock ? 14 : 9) * (W / 1920 + 0.35);
          this.drawRoundedRect(ctx, x, y, blockW, blockH, 2.5);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    // -----------------------------------------------------------------------
    // ESTILO 11: Onda de Seda / Aurora Boreal
    // -----------------------------------------------------------------------
    drawSilkAurora(ctx, opts) {
      const { vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy, timeSec } = opts;
      const pts = 84;
      const curtains = [
        { phase: 0.0, speed: 1.5, hMul: 1.05, cTop: accent.bright, cMid: accent.primary, alpha: 0.42 },
        { phase: 2.1, speed: 1.9, hMul: 0.88, cTop: '#38bdf8', cMid: accent.deep, alpha: 0.34 },
        { phase: 4.0, speed: 2.4, hMul: 0.72, cTop: '#34d399', cMid: accent.primary, alpha: 0.3 },
      ];

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      curtains.forEach((cur, idx) => {
        const grad = ctx.createLinearGradient(0, vizBaselineY - vizMaxH * 1.15, 0, vizBaselineY);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.32, cur.cTop);
        grad.addColorStop(0.75, cur.cMid);
        grad.addColorStop(1, 'rgba(0,0,0,0)');

        ctx.save();
        ctx.fillStyle = grad;
        ctx.globalAlpha *= cur.alpha + energy.bassEnergy * 0.2;
        ctx.beginPath();
        ctx.moveTo(vizX, vizBaselineY);

        for (let i = 0; i <= pts; i++) {
          const norm = i / pts;
          const x = vizX + norm * vizWidth;
          const env = Math.pow(Math.sin(norm * Math.PI), 1.1);
          const bIdx = Math.min(this.smoothedBars.length - 1, Math.floor(norm * this.smoothedBars.length));
          const val = this.smoothedBars[bIdx] || 0;
          const drift =
            0.55 +
            0.25 * Math.sin(norm * Math.PI * (2.6 + idx * 0.8) - timeSec * cur.speed + cur.phase) +
            0.2 * Math.cos(norm * Math.PI * 5 + timeSec * (cur.speed * 1.2));
          const h = vizMaxH * cur.hMul * env * (0.28 + val * 0.85) * drift;
          ctx.lineTo(x, vizBaselineY - h);
        }

        ctx.lineTo(vizX + vizWidth, vizBaselineY);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });

      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // ESTILO 12: Partículas Rítmicas en Suspensión
    // -----------------------------------------------------------------------
    drawRhythmParticles(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy } = opts;

      // Emitir chispas desde las frecuencias más activas
      const spawnCount = Math.floor(3 + energy.bassEnergy * 8 + energy.transientPunch * 14);
      for (let s = 0; s < spawnCount; s++) {
        if (this.particles.length >= 190) break;
        const norm = Math.random();
        const bIdx = Math.min(this.smoothedBars.length - 1, Math.floor(norm * this.smoothedBars.length));
        const val = this.smoothedBars[bIdx] || 0.2;
        this.particles.push({
          x: vizX + norm * vizWidth,
          y: vizBaselineY - Math.random() * 14,
          vx: (Math.random() - 0.5) * 2.2,
          vy: -(1.4 + val * (vizMaxH * 0.048) + energy.transientPunch * 4.5),
          size: (2.2 + Math.random() * 4.2 + val * 3.5) * (W / 1920 + 0.4),
          life: 1,
          decay: 0.014 + Math.random() * 0.02,
          bright: Math.random() > 0.45,
        });
      }

      // Base brillante sutil
      ctx.save();
      ctx.strokeStyle = accent.border;
      ctx.lineWidth = 2;
      ctx.shadowColor = accent.glow;
      ctx.shadowBlur = 14 + energy.bassEnergy * 18;
      ctx.beginPath();
      ctx.moveTo(vizX, vizBaselineY);
      ctx.lineTo(vizX + vizWidth, vizBaselineY);
      ctx.stroke();
      ctx.restore();

      // Actualizar y dibujar partículas
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy *= 0.965; // Gravedad/frenado aéreo suave
        p.life -= p.decay;

        if (p.life <= 0 || p.y < vizBaselineY - vizMaxH * 1.35) {
          this.particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.bright ? accent.bright : accent.primary;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // ESTILO 13: Cuerdas de Guitarra / Requinto Vibrantes (6 cuerdas físicas)
    // -----------------------------------------------------------------------
    drawGuitarStrings(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, timeSec } = opts;
      const stringsCount = 6;
      const topY = vizBaselineY - vizMaxH * 0.92;
      const spacing = (vizMaxH * 0.84) / (stringsCount - 1);
      const pts = 96;
      const strokeScale = W / 1920 + 0.35;

      // Puentes laterales sutiles (cejuela / puente del requinto)
      ctx.save();
      ctx.fillStyle = accent.border;
      ctx.fillRect(vizX - 4, topY - 8, 5, vizMaxH * 0.84 + 16);
      ctx.fillRect(vizX + vizWidth - 1, topY - 8, 5, vizMaxH * 0.84 + 16);
      ctx.restore();

      for (let s = 0; s < stringsCount; s++) {
        // Cuerda 0 (arriba) = agudos (requinto), Cuerda 5 (abajo) = graves (bajo/6ta)
        const inv = stringsCount - 1 - s;
        const bandStart = Math.floor((inv / stringsCount) * this.smoothedBars.length);
        const bandEnd = Math.max(bandStart + 1, Math.floor(((inv + 1) / stringsCount) * this.smoothedBars.length));
        let sum = 0;
        for (let b = bandStart; b < Math.min(bandEnd, this.smoothedBars.length); b++) {
          sum += this.smoothedBars[b] || 0;
        }
        const bandVal = sum / Math.max(1, bandEnd - bandStart);
        this.stringEnergy[s] = bandVal > this.stringEnergy[s] ? bandVal : this.stringEnergy[s] * 0.86 + bandVal * 0.14;

        const baseY = topY + s * spacing;
        const amp = spacing * 0.62 * this.stringEnergy[s];
        const gauge = (1.15 + s * 0.38) * strokeScale; // Cuerdas graves más gruesas
        const freqModes = 1 + (s % 3); // Modos estacionarios de vibración
        const vibSpeed = 24 + (stringsCount - s) * 8;

        // Cuerda fantasma (estela de vibración)
        for (const ghost of [true, false]) {
          ctx.save();
          ctx.strokeStyle = ghost ? accent.primary : s < 2 ? '#ffffff' : accent.bright;
          ctx.lineWidth = ghost ? gauge * 2.1 : gauge;
          ctx.globalAlpha *= ghost ? 0.28 + this.stringEnergy[s] * 0.3 : 0.92;
          ctx.shadowColor = accent.glow;
          ctx.shadowBlur = (ghost ? 18 : 9) * strokeScale;
          ctx.beginPath();

          for (let i = 0; i <= pts; i++) {
            const norm = i / pts;
            const x = vizX + norm * vizWidth;
            // Onda estacionaria clavada en ambos extremos (sin(pi * norm) = 0 en 0 y 1)
            const standing =
              Math.sin(norm * Math.PI) *
              Math.cos(timeSec * vibSpeed + s * 1.4 + (ghost ? Math.PI : 0)) *
              (0.7 + 0.3 * Math.sin(norm * Math.PI * freqModes));
            const y = baseY + standing * amp;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // -----------------------------------------------------------------------
    // ESTILO 14: Osciloscopio de Tubo de Rayos Catódicos (CRT)
    // -----------------------------------------------------------------------
    drawCrtOscilloscope(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy } = opts;
      const boxH = Math.max(84, vizMaxH * 0.98);
      const boxY = vizBaselineY - boxH;
      const centerY = boxY + boxH / 2;

      // Pantalla oscura con marco CRT y retícula sutil
      ctx.save();
      ctx.fillStyle = 'rgba(6, 12, 10, 0.72)';
      ctx.strokeStyle = accent.border;
      ctx.lineWidth = 1.8;
      this.drawRoundedRect(ctx, vizX, boxY, vizWidth, boxH, 12);
      ctx.fill();
      ctx.stroke();

      // Retícula de osciloscopio
      ctx.strokeStyle = accent.soft;
      ctx.lineWidth = 1;
      const cols = 10;
      const rows = 4;
      for (let c = 1; c < cols; c++) {
        const gx = vizX + (c / cols) * vizWidth;
        ctx.beginPath();
        ctx.moveTo(gx, boxY);
        ctx.lineTo(gx, boxY + boxH);
        ctx.stroke();
      }
      for (let r = 1; r < rows; r++) {
        const gy = boxY + (r / rows) * boxH;
        ctx.beginPath();
        ctx.moveTo(vizX, gy);
        ctx.lineTo(vizX + vizWidth, gy);
        ctx.stroke();
      }

      // Guardar trazo actual en historial de fósforo (5 fotogramas)
      const snapshot = new Float32Array(this.smoothedWave);
      this.crtHistory.push(snapshot);
      if (this.crtHistory.length > 5) this.crtHistory.shift();

      const strokeScale = W / 1920 + 0.4;
      this.crtHistory.forEach((waveArr, hIdx) => {
        const isLatest = hIdx === this.crtHistory.length - 1;
        const alpha = isLatest ? 0.98 : ((hIdx + 1) / this.crtHistory.length) * 0.34;
        ctx.save();
        ctx.strokeStyle = isLatest ? '#ffffff' : accent.primary;
        ctx.lineWidth = (isLatest ? 2.6 : 1.8) * strokeScale;
        ctx.globalAlpha *= alpha;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = (isLatest ? 20 : 10) * strokeScale;
        ctx.beginPath();

        for (let i = 0; i < waveArr.length; i++) {
          const norm = i / (waveArr.length - 1);
          const x = vizX + norm * vizWidth;
          const y = centerY + waveArr[i] * (boxH * 0.44) * (0.85 + energy.bassEnergy * 0.35);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      });

      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // ESTILO 15: Ondas Concéntricas / Sonar Acústico
    // -----------------------------------------------------------------------
    drawSonarRings(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy, timeSec } = opts;
      const cx = vizX + vizWidth / 2;
      const maxR = Math.min(vizWidth * 0.48, vizMaxH * 1.18);

      // Emitir nuevo arco cuando hay golpe de bajo o cada ~0.55s
      if (
        (energy.transientPunch > 0.25 && timeSec - this.lastSonarEmit > 0.22) ||
        timeSec - this.lastSonarEmit > 0.65 ||
        timeSec < this.lastSonarEmit
      ) {
        this.lastSonarEmit = timeSec;
        this.sonarRings.push({
          progress: 0,
          speed: 0.015 + energy.bassEnergy * 0.016,
          strength: 0.55 + energy.bassEnergy * 0.45,
        });
        if (this.sonarRings.length > 14) this.sonarRings.shift();
      }

      // Núcleo pulsante en la base
      ctx.save();
      const coreR = Math.max(10, vizMaxH * 0.14 * (0.85 + energy.bassEnergy * 0.45));
      const coreGrad = ctx.createRadialGradient(cx, vizBaselineY, 2, cx, vizBaselineY, coreR * 2.2);
      coreGrad.addColorStop(0, accent.bright);
      coreGrad.addColorStop(0.45, accent.primary);
      coreGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, vizBaselineY, coreR * 2.2, Math.PI, 0);
      ctx.fill();

      // Arcos concéntricos expansivos
      const strokeScale = W / 1920 + 0.4;
      for (let i = this.sonarRings.length - 1; i >= 0; i--) {
        const ring = this.sonarRings[i];
        ring.progress += ring.speed;
        if (ring.progress >= 1) {
          this.sonarRings.splice(i, 1);
          continue;
        }
        const r = coreR * 0.8 + ring.progress * maxR;
        const alpha = Math.pow(1 - ring.progress, 1.3) * ring.strength;

        ctx.save();
        ctx.strokeStyle = ring.progress < 0.28 ? accent.bright : accent.primary;
        ctx.lineWidth = (4.2 - ring.progress * 2.8) * strokeScale;
        ctx.globalAlpha *= alpha;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = 16 * strokeScale;
        ctx.beginPath();
        ctx.arc(cx, vizBaselineY, r, Math.PI, 0);
        ctx.stroke();
        ctx.restore();
      }

      // Línea base limpia
      ctx.strokeStyle = accent.border;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(vizX, vizBaselineY);
      ctx.lineTo(vizX + vizWidth, vizBaselineY);
      ctx.stroke();
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // ESTILO 16: Montañas Topográficas 3D (Synthwave)
    // -----------------------------------------------------------------------
    drawSynthMountains(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent } = opts;
      const rows = 9;
      const pts = 48;

      this.mountainTick += 1;
      if (this.mountainHistory.length === 0 || this.mountainTick % 3 === 0) {
        const rowVals = new Float32Array(pts + 1);
        for (let i = 0; i <= pts; i++) {
          const norm = i / pts;
          const env = Math.pow(Math.sin(norm * Math.PI), 1.5);
          const sym = Math.abs(norm - 0.5) * 2;
          const bIdx = Math.min(this.smoothedBars.length - 1, Math.floor(sym * (this.smoothedBars.length * 0.82)));
          rowVals[i] = (this.smoothedBars[bIdx] || 0) * env;
        }
        this.mountainHistory.unshift(rowVals);
        if (this.mountainHistory.length > rows) this.mountainHistory.pop();
      }

      const strokeScale = W / 1920 + 0.35;
      // Dibujar de atrás hacia adelante para oclusión 3D auténtica
      for (let r = this.mountainHistory.length - 1; r >= 0; r--) {
        const depth = 1 - r / Math.max(1, rows - 1); // 0 = fondo lejano, 1 = primer plano
        const rowBaseY = vizBaselineY - (1 - depth) * (vizMaxH * 0.52);
        const rowW = vizWidth * (0.7 + depth * 0.3);
        const rowX = vizX + (vizWidth - rowW) / 2;
        const rowAmp = vizMaxH * (0.34 + depth * 0.36);
        const data = this.mountainHistory[r];

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(rowX, rowBaseY);
        for (let i = 0; i <= pts; i++) {
          const norm = i / pts;
          const x = rowX + norm * rowW;
          const y = rowBaseY - (data[i] || 0) * rowAmp;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(rowX + rowW, rowBaseY);
        ctx.closePath();

        // Relleno oscuro para tapar montañas traseras
        ctx.fillStyle = `rgba(10, 9, 12, ${0.42 + depth * 0.38})`;
        ctx.fill();

        // Cresta brillante synthwave
        ctx.strokeStyle = depth > 0.75 ? accent.bright : accent.primary;
        ctx.lineWidth = (1.1 + depth * 1.6) * strokeScale;
        ctx.globalAlpha *= 0.28 + depth * 0.72;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = (depth > 0.7 ? 16 : 6) * strokeScale;
        ctx.stroke();
        ctx.restore();
      }
    }

    // -----------------------------------------------------------------------
    // ESTILO 17: Pétalos / Corona Espectral Semicircular
    // -----------------------------------------------------------------------
    drawSunCorona(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy } = opts;
      const cx = vizX + vizWidth / 2;
      const innerR = Math.min(vizWidth * 0.16, vizMaxH * 0.36);
      const maxRay = Math.min(vizWidth * 0.32, vizMaxH * 0.76);
      const rays = 42;
      const strokeScale = W / 1920 + 0.4;

      // Semicírculo solar interior
      ctx.save();
      const sunGrad = ctx.createRadialGradient(cx, vizBaselineY, 4, cx, vizBaselineY, innerR * 1.35);
      sunGrad.addColorStop(0, accent.bright);
      sunGrad.addColorStop(0.55, accent.primary);
      sunGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(cx, vizBaselineY, innerR * 1.35, Math.PI, 0);
      ctx.fill();

      // Rayos / pétalos proyectados hacia afuera en 180°
      for (let i = 0; i < rays; i++) {
        const norm = i / (rays - 1);
        const angle = Math.PI + norm * Math.PI; // PI -> 2*PI (arco superior)
        const sym = Math.abs(norm - 0.5) * 2;
        const bIdx = Math.min(this.smoothedBars.length - 1, Math.floor(sym * (this.smoothedBars.length * 0.82)));
        const val = this.smoothedBars[bIdx] || 0;
        const rayLen = Math.max(8, val * maxRay * (0.85 + energy.bassEnergy * 0.25));

        const x0 = cx + Math.cos(angle) * innerR;
        const y0 = vizBaselineY + Math.sin(angle) * innerR;
        const x1 = cx + Math.cos(angle) * (innerR + rayLen);
        const y1 = vizBaselineY + Math.sin(angle) * (innerR + rayLen);

        const grad = ctx.createLinearGradient(x0, y0, x1, y1);
        grad.addColorStop(0, accent.deep);
        grad.addColorStop(0.5, accent.primary);
        grad.addColorStop(1, accent.bright);

        ctx.save();
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(3.2, (vizWidth / rays) * 0.26);
        ctx.lineCap = 'round';
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = (10 + val * 14) * strokeScale;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
        ctx.restore();
      }

      // Horizonte inferior
      ctx.strokeStyle = accent.border;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(vizX, vizBaselineY);
      ctx.lineTo(vizX + vizWidth, vizBaselineY);
      ctx.stroke();
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // ESTILO 18: Doble Hélice ADN Luminosa
    // -----------------------------------------------------------------------
    drawDnaHelix(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy, timeSec } = opts;
      const centerY = vizBaselineY - vizMaxH * 0.48;
      const amp = vizMaxH * 0.42;
      const nodes = 38;
      const strokeScale = W / 1920 + 0.38;

      const strandA = [];
      const strandB = [];

      for (let i = 0; i <= nodes; i++) {
        const norm = i / nodes;
        const x = vizX + norm * vizWidth;
        const env = 0.35 + 0.65 * Math.sin(norm * Math.PI);
        const bIdx = Math.min(this.smoothedBars.length - 1, Math.floor(norm * this.smoothedBars.length));
        const val = this.smoothedBars[bIdx] || 0;
        const phase = norm * Math.PI * 4.5 - timeSec * 3.1;
        const dy = Math.sin(phase) * amp * env * (0.45 + val * 0.65 + energy.bassEnergy * 0.2);
        const depth = Math.cos(phase); // -1..1 para simular giro 3D

        strandA.push({ x, y: centerY + dy, depth, val });
        strandB.push({ x, y: centerY - dy, depth: -depth, val });
      }

      // Filamentos conectores (pares de bases)
      for (let i = 1; i < nodes; i++) {
        const a = strandA[i];
        const b = strandB[i];
        ctx.save();
        ctx.strokeStyle = accent.border;
        ctx.lineWidth = (1.3 + a.val * 1.4) * strokeScale;
        ctx.globalAlpha *= 0.35 + a.val * 0.55;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.restore();
      }

      // Dos hebras principales brillantes
      [
        { pts: strandA, color: accent.bright },
        { pts: strandB, color: accent.primary },
      ].forEach((st) => {
        ctx.save();
        ctx.strokeStyle = st.color;
        ctx.lineWidth = 2.8 * strokeScale;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = 16 * strokeScale;
        ctx.beginPath();
        st.pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();

        // Nodos luminosos
        st.pts.forEach((p, idx) => {
          if (idx % 2 !== 0) return;
          const r = (2.6 + (p.depth + 1) * 1.6 + p.val * 2.2) * strokeScale;
          ctx.fillStyle = p.depth > 0 ? '#ffffff' : accent.primary;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      });
    }

    // -----------------------------------------------------------------------
    // ESTILO 19: Lluvia Digital / Cascada de Frecuencias
    // -----------------------------------------------------------------------
    drawDigitalRain(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy } = opts;
      const cols = 44;
      const topY = vizBaselineY - vizMaxH;

      if (this.rainDrops.length !== cols) {
        this.rainDrops = [];
        for (let i = 0; i < cols; i++) {
          this.rainDrops.push({
            y: Math.random(),
            speed: 0.012 + Math.random() * 0.018,
            len: 0.25 + Math.random() * 0.35,
          });
        }
      }

      const slotW = vizWidth / cols;
      const colW = Math.max(2.5, slotW * 0.36);

      ctx.save();
      ctx.beginPath();
      ctx.rect(vizX, topY, vizWidth, vizMaxH);
      ctx.clip();

      for (let c = 0; c < cols; c++) {
        const drop = this.rainDrops[c];
        const bIdx = Math.floor((c / cols) * this.smoothedBars.length);
        const val = this.smoothedBars[bIdx] || 0;

        drop.y += drop.speed * (0.55 + val * 2.2 + energy.bassEnergy * 0.8);
        if (drop.y - drop.len > 1.05) {
          drop.y = -Math.random() * 0.25;
          drop.len = 0.22 + val * 0.5;
        }

        const x = vizX + c * slotW + (slotW - colW) / 2;
        const headY = topY + drop.y * vizMaxH;
        const tailY = headY - drop.len * vizMaxH;

        const grad = ctx.createLinearGradient(0, tailY, 0, headY);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.65, accent.primary);
        grad.addColorStop(0.95, accent.bright);
        grad.addColorStop(1, '#ffffff');

        ctx.save();
        ctx.fillStyle = grad;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = (8 + val * 14) * (W / 1920 + 0.35);
        this.drawRoundedRect(ctx, x, tailY, colW, Math.max(6, headY - tailY), colW / 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // ESTILO 20: Pulso Cardíaco / Electrocardiograma Neón
    // -----------------------------------------------------------------------
    drawNeonECG(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy } = opts;
      const centerY = vizBaselineY - vizMaxH * 0.44;
      const amp = vizMaxH * 0.5;
      const len = this.ecgBuffer.length;

      // Desplazar buffer hacia la izquierda
      for (let i = 0; i < len - 1; i++) {
        this.ecgBuffer[i] = this.ecgBuffer[i + 1];
      }

      // Generar forma P-Q-R-S-T cuando hay golpe rítmico o pulso continuo
      if (this.ecgSpikeCooldown > 0) this.ecgSpikeCooldown -= 1;
      if (this.ecgPhase === 0 && (energy.transientPunch > 0.24 || (energy.bassEnergy > 0.38 && this.ecgSpikeCooldown === 0))) {
        this.ecgPhase = 1;
        this.ecgSpikeCooldown = 14;
      }

      let sample = (this.smoothedWave[Math.floor(this.smoothedWave.length / 2)] || 0) * 0.14;
      const beatGain = 0.55 + energy.bassEnergy * 0.65;
      if (this.ecgPhase > 0) {
        const pattern = [0, 0.15, 0.22, -0.25, 1.0, -0.45, 0.18, 0.28, 0.12, 0];
        sample = (pattern[this.ecgPhase] || 0) * beatGain;
        this.ecgPhase += 1;
        if (this.ecgPhase >= pattern.length) this.ecgPhase = 0;
      }
      this.ecgBuffer[len - 1] = sample;

      const strokeScale = W / 1920 + 0.42;

      // Línea base tenue
      ctx.save();
      ctx.strokeStyle = accent.soft;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(vizX, centerY);
      ctx.lineTo(vizX + vizWidth, centerY);
      ctx.stroke();

      // Trazo con estela que brilla más hacia la punta derecha
      const segs = 10;
      const perSeg = Math.floor((len - 1) / segs);
      for (let s = 0; s < segs; s++) {
        const i0 = s * perSeg;
        const i1 = s === segs - 1 ? len - 1 : (s + 1) * perSeg;
        const t = (s + 1) / segs;

        ctx.save();
        ctx.strokeStyle = t > 0.8 ? '#ffffff' : t > 0.45 ? accent.bright : accent.primary;
        ctx.lineWidth = (1.6 + t * 2.2) * strokeScale;
        ctx.globalAlpha *= 0.16 + Math.pow(t, 1.4) * 0.84;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = (8 + t * 18) * strokeScale;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let i = i0; i <= i1; i++) {
          const x = vizX + (i / (len - 1)) * vizWidth;
          const y = centerY - this.ecgBuffer[i] * amp;
          if (i === i0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Destello viajero brillante en la punta
      const tipX = vizX + vizWidth;
      const tipY = centerY - this.ecgBuffer[len - 1] * amp;
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = accent.glow;
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.arc(tipX, tipY, 4.5 * strokeScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // ESTILO 21: Barras Piramidales / Cristal Biselado
    // -----------------------------------------------------------------------
    drawCrystalBars(ctx, opts) {
      const { W, H, vizX, vizWidth, vizBaselineY, vizMaxH, barCount, accent } = opts;
      const cols = Math.min(barCount, 36);
      const slotW = vizWidth / cols;

      for (let i = 0; i < cols; i++) {
        const bIdx = Math.floor((i / cols) * this.smoothedBars.length);
        const val = this.smoothedBars[bIdx] || 0;
        const h = Math.max(H * 0.014, val * vizMaxH * 1.02);
        const baseW = slotW * (0.68 + val * 0.34);
        const cx = vizX + i * slotW + slotW / 2;
        const topY = vizBaselineY - h;

        ctx.save();
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = (8 + val * 16) * (W / 1920 + 0.35);

        // Faceta izquierda (iluminada)
        const leftGrad = ctx.createLinearGradient(cx - baseW / 2, vizBaselineY, cx, topY);
        leftGrad.addColorStop(0, accent.primary);
        leftGrad.addColorStop(1, accent.bright);
        ctx.fillStyle = leftGrad;
        ctx.beginPath();
        ctx.moveTo(cx - baseW / 2, vizBaselineY);
        ctx.lineTo(cx, topY);
        ctx.lineTo(cx, vizBaselineY);
        ctx.closePath();
        ctx.fill();

        // Faceta derecha (sombreada)
        const rightGrad = ctx.createLinearGradient(cx, topY, cx + baseW / 2, vizBaselineY);
        rightGrad.addColorStop(0, accent.primary);
        rightGrad.addColorStop(1, accent.deep);
        ctx.fillStyle = rightGrad;
        ctx.beginPath();
        ctx.moveTo(cx, vizBaselineY);
        ctx.lineTo(cx, topY);
        ctx.lineTo(cx + baseW / 2, vizBaselineY);
        ctx.closePath();
        ctx.fill();

        // Arista especular central blanca
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx, topY);
        ctx.lineTo(cx, vizBaselineY);
        ctx.stroke();

        ctx.restore();
      }
    }

    // -----------------------------------------------------------------------
    // ESTILO 22: Flama / Fuego Acústico
    // -----------------------------------------------------------------------
    drawAcousticFlame(ctx, opts) {
      const { vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy, timeSec } = opts;
      const pts = 72;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      const flameLayers = [
        { hMul: 1.08, speed: 6.5, cTop: 'rgba(220, 38, 38, 0.05)', cMid: accent.deep, cBot: '#ea580c', alpha: 0.55 },
        { hMul: 0.84, speed: 8.2, cTop: 'rgba(245, 158, 11, 0.08)', cMid: accent.primary, cBot: accent.bright, alpha: 0.72 },
        { hMul: 0.52, speed: 10.5, cTop: accent.bright, cMid: '#fef9c3', cBot: '#ffffff', alpha: 0.8 },
      ];

      flameLayers.forEach((fl, fIdx) => {
        const grad = ctx.createLinearGradient(0, vizBaselineY - vizMaxH * fl.hMul, 0, vizBaselineY);
        grad.addColorStop(0, fl.cTop);
        grad.addColorStop(0.55, fl.cMid);
        grad.addColorStop(1, fl.cBot);

        ctx.save();
        ctx.fillStyle = grad;
        ctx.globalAlpha *= fl.alpha;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = 18;

        ctx.beginPath();
        ctx.moveTo(vizX, vizBaselineY);
        for (let i = 0; i <= pts; i++) {
          const norm = i / pts;
          const x = vizX + norm * vizWidth;
          const env = Math.pow(Math.sin(norm * Math.PI), 0.85);
          const bIdx = Math.min(this.smoothedBars.length - 1, Math.floor(norm * this.smoothedBars.length));
          const val = this.smoothedBars[bIdx] || 0;

          // Lenguas de fuego ondulantes y parpadeantes
          const lick =
            0.55 +
            0.28 * Math.sin(norm * Math.PI * 14 - timeSec * fl.speed + fIdx * 2.1) +
            0.17 * Math.cos(norm * Math.PI * 23 + timeSec * (fl.speed * 1.3));
          const h = vizMaxH * fl.hMul * env * (0.24 + val * 0.85 + energy.midEnergy * 0.25) * Math.max(0.2, lick);
          ctx.lineTo(x, vizBaselineY - h);
        }
        ctx.lineTo(vizX + vizWidth, vizBaselineY);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });

      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // ESTILO 23: Constelación Conectada (Nodos y Redes)
    // -----------------------------------------------------------------------
    drawConstellation(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, timeSec } = opts;
      const count = 34;
      const strokeScale = W / 1920 + 0.35;

      if (this.constellationNodes.length !== count) {
        this.constellationNodes = [];
        for (let i = 0; i < count; i++) {
          this.constellationNodes.push({
            normX: (i + 0.5) / count,
            phase: i * 0.73,
            baseHeight: 0.18 + (i % 5) * 0.14,
          });
        }
      }

      const positions = this.constellationNodes.map((n, idx) => {
        const bIdx = Math.min(this.smoothedBars.length - 1, Math.floor(n.normX * this.smoothedBars.length));
        const val = this.smoothedBars[bIdx] || 0;
        const driftX = Math.sin(timeSec * 1.1 + n.phase) * (vizWidth / count) * 0.45;
        const x = Math.max(vizX, Math.min(vizX + vizWidth, vizX + n.normX * vizWidth + driftX));
        const y = vizBaselineY - Math.max(10, (n.baseHeight * 0.35 + val * 0.92) * vizMaxH);
        return { x, y, val, idx };
      });

      const maxDist = Math.min(vizWidth * 0.16, vizMaxH * 0.95);

      // Líneas finas brillantes entre nodos cercanos
      ctx.save();
      for (let i = 0; i < positions.length; i++) {
        for (let j = i + 1; j < positions.length; j++) {
          const a = positions[i];
          const b = positions[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * (0.35 + (a.val + b.val) * 0.35);
            ctx.strokeStyle = accent.primary;
            ctx.lineWidth = 1.2 * strokeScale;
            ctx.globalAlpha = Math.min(0.85, alpha);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
      ctx.restore();

      // Nodos estelares brillantes
      positions.forEach((p) => {
        const r = (2.4 + p.val * 4.5) * strokeScale;
        ctx.save();
        ctx.fillStyle = p.val > 0.55 ? '#ffffff' : accent.bright;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = (10 + p.val * 16) * strokeScale;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }
  }

  global.DBVideoVisualizer = {
    ReactiveVisualizerEngine,
    VISUALIZER_CATALOG,
    VISUALIZER_SHORT_MAP,
    BAR_COUNT_16_9,
    BAR_COUNT_9_16,
  };
})(window);
