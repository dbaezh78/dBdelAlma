(function (global) {
  'use strict';

  const VIZ = global.DBVideoVisualizer;
  if (!VIZ || !VIZ.ReactiveVisualizerEngine) return;

  const EXTRA_CATALOG = [
    { id: 'vortexTunnel', label: '24. Túnel / Vórtice de Ondas 3D', short: 'Túnel 3D' },
    { id: 'mobiusLoop', label: '25. Cinta de Möbius / Lazo Infinito Luminoso', short: 'Lazo Infinito' },
    { id: 'stalactiteBars', label: '26. Barras Invertidas / Estalactitas de Luz', short: 'Estalactitas' },
    { id: 'stageLasers', label: '27. Rayos Láser de Escenario (Conciertos)', short: 'Rayos Láser' },
    { id: 'liquidMercury', label: '28. Onda Líquida / Mercurio Brillante', short: 'Mercurio Líquido' },
    { id: 'pianoMarimba', label: '29. Teclas de Piano / Marimba Luminosa', short: 'Piano / Marimba' },
    { id: 'radialMedallion', label: '30. Espectro Circular / Medallón Radial', short: 'Medallón Radial' },
    { id: 'acousticNebula', label: '31. Humo Acústico / Nebulosa Reactiva', short: 'Nebulosa Reactiva' },
    { id: 'fiberOptics', label: '32. Filamentos de Fibra Óptica', short: 'Fibra Óptica' },
    { id: 'isometric3d', label: '33. Barras 3D Isométricas (Perspectiva)', short: 'Barras 3D Iso' },
    { id: 'seismograph', label: '34. Onda Sísmica / Sismógrafo de Precisión', short: 'Sismógrafo' },
    { id: 'plasmaBubble', label: '35. Burbuja / Esfera de Plasma Vibrante', short: 'Esfera Plasma' },
    { id: 'spectralRainbow', label: '36. Arcoíris Espectral Neón (Multi-banda)', short: 'Arcoíris Neón' },
    { id: 'hydraulicPistons', label: '37. Pistones Hidráulicos / Amplificador Mecánico', short: 'Pistones 3D' },
    { id: 'rhythmComets', label: '38. Estrellas Fugaces / Cometas Rítmicos', short: 'Cometas Rítmicos' },
    { id: 'lowPolyMesh', label: '39. Red Geométrica / Malla Poligonal (Low Poly)', short: 'Malla Low Poly' },
    { id: 'mirrorCrystalWave', label: '40. Doble Onda de Cristal Espejada (Ultra Limpia)', short: 'Cristal Espejado' },
  ];

  EXTRA_CATALOG.forEach((item) => {
    VIZ.VISUALIZER_CATALOG.push(item);
    VIZ.VISUALIZER_SHORT_MAP[item.id] = item.short;
  });

  const extraDrawers = {
    // ---------------------------------------------------------------------
    // ESTILO 24: Túnel / Vórtice de Ondas 3D
    // ---------------------------------------------------------------------
    vortexTunnel(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy, timeSec } = opts;
      const cx = vizX + vizWidth / 2;
      const cy = vizBaselineY - vizMaxH * 0.48;
      const rings = 11;
      const pts = 48;
      const strokeScale = W / 1920 + 0.35;

      for (let r = 0; r < rings; r++) {
        // Z avanza hacia el espectador y se reinicia en ciclo continuo
        const z = ((r / rings) + timeSec * (0.28 + energy.bassEnergy * 0.25)) % 1;
        const depthScale = Math.pow(z, 1.55);
        const rx = Math.max(12, vizWidth * 0.46 * depthScale);
        const ry = Math.max(8, vizMaxH * 0.48 * depthScale);
        const alpha = Math.sin(z * Math.PI) * 0.92;

        ctx.save();
        ctx.strokeStyle = z > 0.72 ? accent.bright : accent.primary;
        ctx.lineWidth = (1.1 + z * 2.4) * strokeScale;
        ctx.globalAlpha *= alpha;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = (8 + z * 16) * strokeScale;
        ctx.beginPath();

        for (let i = 0; i <= pts; i++) {
          const angle = (i / pts) * Math.PI * 2;
          const bIdx = Math.floor((Math.abs(Math.sin(angle * 2)) * 0.85) * this.smoothedBars.length);
          const val = this.smoothedBars[bIdx] || 0;
          const deform = 1 + (val * 0.34 + energy.midEnergy * 0.12) * Math.sin(angle * 4 - timeSec * 3 + r);
          const x = cx + Math.cos(angle) * rx * deform;
          const y = cy + Math.sin(angle) * ry * deform;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
    },

    // ---------------------------------------------------------------------
    // ESTILO 25: Cinta de Möbius / Lazo Infinito Luminoso
    // ---------------------------------------------------------------------
    mobiusLoop(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy, timeSec } = opts;
      const cx = vizX + vizWidth / 2;
      const cy = vizBaselineY - vizMaxH * 0.48;
      const rx = vizWidth * 0.42;
      const ry = vizMaxH * 0.44;
      const pts = 120;
      const strokeScale = W / 1920 + 0.38;

      const strands = [
        { phase: 0, width: 4.4, color: accent.deep, alpha: 0.5 },
        { phase: 0.45, width: 3.0, color: accent.primary, alpha: 0.85 },
        { phase: 0.9, width: 2.0, color: accent.bright, alpha: 0.95 },
        { phase: 1.35, width: 1.2, color: '#ffffff', alpha: 0.9 },
      ];

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      strands.forEach((st, sIdx) => {
        ctx.save();
        ctx.strokeStyle = st.color;
        ctx.lineWidth = (st.width + energy.bassEnergy * 2.2) * strokeScale;
        ctx.globalAlpha *= st.alpha;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = 18 * strokeScale;
        ctx.beginPath();

        for (let i = 0; i <= pts; i++) {
          const t = (i / pts) * Math.PI * 2;
          const bIdx = Math.floor(((i / pts) * 0.9) * this.smoothedBars.length);
          const val = this.smoothedBars[bIdx] || 0;
          const pulse = 0.85 + val * 0.35 + energy.bassEnergy * 0.16;
          const denom = 1 + Math.pow(Math.sin(t), 2);
          const lx = (Math.cos(t) / denom) * rx * pulse;
          const ly = ((Math.sin(t) * Math.cos(t)) / denom) * (ry * 2.15) * pulse;
          const twist = Math.sin(t * 3 - timeSec * (2.6 + sIdx * 0.4) + st.phase) * (ry * 0.18 * (0.4 + val));

          const x = cx + lx;
          const y = cy + ly + twist;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      });
      ctx.restore();
    },

    // ---------------------------------------------------------------------
    // ESTILO 26: Barras Invertidas / Estalactitas de Luz
    // ---------------------------------------------------------------------
    stalactiteBars(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, barCount, accent, energy } = opts;
      const topHorizonY = vizBaselineY - vizMaxH * 0.96;

      if (!this._stalactiteDrops) this._stalactiteDrops = [];

      // Horizonte superior luminoso
      ctx.save();
      ctx.strokeStyle = accent.bright;
      ctx.lineWidth = 2.2;
      ctx.shadowColor = accent.glow;
      ctx.shadowBlur = 16 + energy.bassEnergy * 16;
      ctx.beginPath();
      ctx.moveTo(vizX, topHorizonY);
      ctx.lineTo(vizX + vizWidth, topHorizonY);
      ctx.stroke();
      ctx.restore();

      const slotW = vizWidth / barCount;
      const barW = Math.max(3, slotW * 0.65);

      for (let i = 0; i < barCount; i++) {
        const val = this.smoothedBars[i] || 0;
        const h = Math.max(8, val * vizMaxH * 0.88);
        const x = vizX + i * slotW + (slotW - barW) / 2;

        const grad = ctx.createLinearGradient(0, topHorizonY, 0, topHorizonY + h);
        grad.addColorStop(0, accent.bright);
        grad.addColorStop(0.55, accent.primary);
        grad.addColorStop(1, accent.deep);

        ctx.save();
        ctx.fillStyle = grad;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = 10 * (W / 1920 + 0.35);
        // Forma puntiaguda tipo estalactita luminosa
        ctx.beginPath();
        ctx.moveTo(x, topHorizonY);
        ctx.lineTo(x + barW, topHorizonY);
        ctx.lineTo(x + barW * 0.68, topHorizonY + h * 0.82);
        ctx.lineTo(x + barW / 2, topHorizonY + h);
        ctx.lineTo(x + barW * 0.32, topHorizonY + h * 0.82);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Soltar gotas de luz en picos fuertes
        if (val > 0.62 && Math.random() < 0.08 && this._stalactiteDrops.length < 45) {
          this._stalactiteDrops.push({
            x: x + barW / 2,
            y: topHorizonY + h,
            vy: 2.2 + val * 4.2,
            alpha: 1,
            size: Math.max(2.2, barW * 0.32),
          });
        }
      }

      // Animar gotas cayendo
      for (let i = this._stalactiteDrops.length - 1; i >= 0; i--) {
        const d = this._stalactiteDrops[i];
        d.y += d.vy;
        d.vy += 0.25;
        d.alpha -= 0.032;
        if (d.alpha <= 0 || d.y > vizBaselineY + 12) {
          this._stalactiteDrops.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha *= d.alpha;
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    },

    // ---------------------------------------------------------------------
    // ESTILO 27: Rayos Láser de Escenario (Conciertos)
    // ---------------------------------------------------------------------
    stageLasers(ctx, opts) {
      const { vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy, timeSec } = opts;
      const emitters = 7;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (let e = 0; e < emitters; e++) {
        const norm = (e + 0.5) / emitters;
        const ex = vizX + norm * vizWidth;
        const bIdx = Math.floor(norm * (this.smoothedBars.length - 1));
        const val = this.smoothedBars[bIdx] || 0.2;

        // Barrido sincronizado a la percusión
        const sweepAngle =
          -Math.PI / 2 +
          Math.sin(timeSec * (1.8 + (e % 3) * 0.55) + e * 1.1) * (0.48 + energy.bassEnergy * 0.25);
        const beamLen = vizMaxH * (0.85 + val * 0.45 + energy.transientPunch * 0.25);
        const spread = 0.035 + val * 0.065;

        const x1 = ex + Math.cos(sweepAngle - spread) * beamLen;
        const y1 = vizBaselineY + Math.sin(sweepAngle - spread) * beamLen;
        const x2 = ex + Math.cos(sweepAngle + spread) * beamLen;
        const y2 = vizBaselineY + Math.sin(sweepAngle + spread) * beamLen;

        // Cono volumétrico luminoso
        const grad = ctx.createLinearGradient(ex, vizBaselineY, (x1 + x2) / 2, (y1 + y2) / 2);
        grad.addColorStop(0, accent.bright);
        grad.addColorStop(0.35, accent.primary);
        grad.addColorStop(1, 'rgba(0,0,0,0)');

        ctx.save();
        ctx.globalAlpha *= 0.28 + val * 0.52;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(ex, vizBaselineY);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.closePath();
        ctx.fill();

        // Rayo central láser nítido blanco
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6 + val * 1.8;
        ctx.globalAlpha = 0.45 + val * 0.5;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(ex, vizBaselineY);
        ctx.lineTo((x1 + x2) / 2, (y1 + y2) / 2);
        ctx.stroke();

        // Foco emisor en la base
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex, vizBaselineY, 4 + val * 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    },

    // ---------------------------------------------------------------------
    // ESTILO 28: Onda Líquida / Mercurio Brillante
    // ---------------------------------------------------------------------
    liquidMercury(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy, timeSec } = opts;
      const pts = 40;
      const coords = [];

      for (let i = 0; i <= pts; i++) {
        const norm = i / pts;
        const x = vizX + norm * vizWidth;
        const env = Math.pow(Math.sin(norm * Math.PI), 0.7);
        const bIdx = Math.min(this.smoothedBars.length - 1, Math.floor(norm * this.smoothedBars.length));
        const val = this.smoothedBars[bIdx] || 0;
        const swell =
          0.5 +
          0.3 * Math.sin(norm * Math.PI * 4 - timeSec * 2.8) +
          0.2 * Math.cos(norm * Math.PI * 7 + timeSec * 3.9);
        const h = vizMaxH * (0.14 + env * (val * 0.78 + energy.bassEnergy * 0.16) * (0.65 + swell * 0.45));
        coords.push({ x, y: vizBaselineY - h });
      }

      // Curva Bézier suave tipo mercurio fundido
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(vizX, vizBaselineY);
      ctx.lineTo(coords[0].x, coords[0].y);
      for (let i = 0; i < coords.length - 1; i++) {
        const mx = (coords[i].x + coords[i + 1].x) / 2;
        const my = (coords[i].y + coords[i + 1].y) / 2;
        ctx.quadraticCurveTo(coords[i].x, coords[i].y, mx, my);
      }
      ctx.lineTo(coords[coords.length - 1].x, coords[coords.length - 1].y);
      ctx.lineTo(vizX + vizWidth, vizBaselineY);
      ctx.closePath();

      // Degradado metálico tipo cromo/mercurio teñido con el color de acento
      const chromeGrad = ctx.createLinearGradient(0, vizBaselineY - vizMaxH, 0, vizBaselineY);
      chromeGrad.addColorStop(0, '#ffffff');
      chromeGrad.addColorStop(0.22, accent.bright);
      chromeGrad.addColorStop(0.48, '#94a3b8');
      chromeGrad.addColorStop(0.68, accent.primary);
      chromeGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = chromeGrad;
      ctx.shadowColor = accent.glow;
      ctx.shadowBlur = 18;
      ctx.fill();

      // Cresta especular blanca líquida
      ctx.beginPath();
      ctx.moveTo(coords[0].x, coords[0].y);
      for (let i = 0; i < coords.length - 1; i++) {
        const mx = (coords[i].x + coords[i + 1].x) / 2;
        const my = (coords[i].y + coords[i + 1].y) / 2;
        ctx.quadraticCurveTo(coords[i].x, coords[i].y, mx, my);
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.2 * (W / 1920 + 0.4);
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 14;
      ctx.stroke();
      ctx.restore();
    },

    // ---------------------------------------------------------------------
    // ESTILO 29: Teclas de Piano / Marimba Luminosa
    // ---------------------------------------------------------------------
    pianoMarimba(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent } = opts;
      const whiteKeys = 24;
      const keyW = vizWidth / whiteKeys;
      const gap = Math.max(2, keyW * 0.1);
      const baseH = Math.max(24, vizMaxH * 0.42);

      // Teclas blancas / láminas principales de marimba
      for (let i = 0; i < whiteKeys; i++) {
        const bIdx = Math.floor((i / whiteKeys) * (this.smoothedBars.length * 0.9));
        const val = this.smoothedBars[bIdx] || 0;
        const lift = val * (vizMaxH * 0.56);
        const x = vizX + i * keyW + gap / 2;
        const w = keyW - gap;
        const y = vizBaselineY - baseH - lift;

        ctx.save();
        const isLit = val > 0.25;
        ctx.fillStyle = isLit ? accent.bright : 'rgba(241, 245, 249, 0.78)';
        ctx.strokeStyle = isLit ? '#ffffff' : 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 1.2;
        if (isLit) {
          ctx.shadowColor = accent.glow;
          ctx.shadowBlur = 10 + val * 18;
        }
        this.drawRoundedRect(ctx, x, y, w, baseH + lift * 0.45, 5);
        ctx.fill();
        ctx.stroke();

        // Brillo interno en la tecla activa
        if (val > 0.35) {
          ctx.fillStyle = accent.primary;
          ctx.globalAlpha = Math.min(0.75, val);
          this.drawRoundedRect(ctx, x + 2, y + 2, w - 4, Math.max(8, baseH * 0.38), 3);
          ctx.fill();
        }
        ctx.restore();
      }

      // Teclas sostenidas (negras luminosas) siguiendo patrón real de piano (C# D# _ F# G# A# _)
      const blackPattern = [1, 1, 0, 1, 1, 1, 0];
      for (let i = 0; i < whiteKeys - 1; i++) {
        if (!blackPattern[i % 7]) continue;
        const bIdx = Math.min(this.smoothedBars.length - 1, Math.floor(((i + 0.5) / whiteKeys) * this.smoothedBars.length));
        const val = this.smoothedBars[bIdx] || 0;
        const lift = val * (vizMaxH * 0.52);
        const bw = keyW * 0.58;
        const bh = baseH * 0.64;
        const bx = vizX + (i + 1) * keyW - bw / 2;
        const by = vizBaselineY - baseH - lift - bh * 0.18;

        ctx.save();
        ctx.fillStyle = val > 0.42 ? accent.primary : '#18181b';
        ctx.strokeStyle = val > 0.42 ? '#ffffff' : accent.border;
        ctx.lineWidth = 1.2;
        if (val > 0.42) {
          ctx.shadowColor = accent.glow;
          ctx.shadowBlur = 14 * (W / 1920 + 0.4);
        }
        this.drawRoundedRect(ctx, bx, by, bw, bh, 4);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    },

    // ---------------------------------------------------------------------
    // ESTILO 30: Espectro Circular / Medallón Radial
    // ---------------------------------------------------------------------
    radialMedallion(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy, timeSec } = opts;
      const cx = vizX + vizWidth / 2;
      const cy = vizBaselineY - vizMaxH * 0.52;
      const baseR = Math.min(vizWidth * 0.16, vizMaxH * 0.34) * (1 + energy.bassEnergy * 0.14);
      const rays = 64;
      const maxOut = Math.min(vizWidth * 0.18, vizMaxH * 0.32);
      const maxIn = baseR * 0.42;
      const strokeScale = W / 1920 + 0.38;

      // Aro central brillante
      ctx.save();
      ctx.strokeStyle = accent.bright;
      ctx.lineWidth = 2.4 * strokeScale;
      ctx.shadowColor = accent.glow;
      ctx.shadowBlur = 18 + energy.bassEnergy * 18;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
      ctx.stroke();

      // Rayos internos y externos en 360°
      for (let i = 0; i < rays; i++) {
        const angle = (i / rays) * Math.PI * 2 - Math.PI / 2 + timeSec * 0.25;
        const symIdx = Math.floor((Math.abs((i / rays) - 0.5) * 2) * (this.smoothedBars.length * 0.85));
        const val = this.smoothedBars[symIdx] || 0;
        const outLen = Math.max(4, val * maxOut);
        const inLen = Math.max(2, val * maxIn);

        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);

        // Rayo exterior
        ctx.strokeStyle = val > 0.55 ? accent.bright : accent.primary;
        ctx.lineWidth = Math.max(2, (baseR * 2 * Math.PI) / rays * 0.48);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + cosA * (baseR + 3), cy + sinA * (baseR + 3));
        ctx.lineTo(cx + cosA * (baseR + 3 + outLen), cy + sinA * (baseR + 3 + outLen));
        ctx.stroke();

        // Rayo interior sutil
        ctx.save();
        ctx.globalAlpha *= 0.55;
        ctx.strokeStyle = accent.deep;
        ctx.beginPath();
        ctx.moveTo(cx + cosA * (baseR - 3), cy + sinA * (baseR - 3));
        ctx.lineTo(cx + cosA * (baseR - 3 - inLen), cy + sinA * (baseR - 3 - inLen));
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    },

    // ---------------------------------------------------------------------
    // ESTILO 31: Humo Acústico / Nebulosa Reactiva
    // ---------------------------------------------------------------------
    acousticNebula(ctx, opts) {
      const { vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy, timeSec } = opts;
      const clouds = 18;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (let i = 0; i < clouds; i++) {
        const norm = (i + 0.5) / clouds;
        const bIdx = Math.min(this.smoothedBars.length - 1, Math.floor(norm * this.smoothedBars.length));
        const val = this.smoothedBars[bIdx] || 0.2;
        const env = Math.sin(norm * Math.PI);

        const driftX = Math.sin(timeSec * (0.9 + (i % 4) * 0.3) + i) * 28;
        const driftY = Math.cos(timeSec * (1.2 + (i % 3) * 0.25) + i * 1.4) * (vizMaxH * 0.16);
        const cx = vizX + norm * vizWidth + driftX;
        const cy = vizBaselineY - vizMaxH * (0.25 + val * 0.52 * env) + driftY;
        const r = Math.max(24, vizMaxH * (0.34 + val * 0.52 + energy.midEnergy * 0.22));

        const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
        grad.addColorStop(0, i % 3 === 0 ? accent.bright : accent.primary);
        grad.addColorStop(0.45, accent.soft);
        grad.addColorStop(1, 'rgba(0,0,0,0)');

        ctx.save();
        ctx.globalAlpha = 0.14 + val * 0.28 + energy.midEnergy * 0.12;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    },

    // ---------------------------------------------------------------------
    // ESTILO 32: Filamentos de Fibra Óptica
    // ---------------------------------------------------------------------
    fiberOptics(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy, timeSec } = opts;
      const fibers = 12;
      const topY = vizBaselineY - vizMaxH * 0.92;
      const stepY = (vizMaxH * 0.84) / (fibers - 1);
      const strokeScale = W / 1920 + 0.35;

      for (let f = 0; f < fibers; f++) {
        const yBase = topY + f * stepY;
        const bIdx = Math.floor((f / fibers) * (this.smoothedBars.length * 0.85));
        const val = this.smoothedBars[bIdx] || 0;

        // Hilo fino de fibra óptica
        ctx.save();
        ctx.strokeStyle = accent.soft;
        ctx.lineWidth = 1.1 * strokeScale;
        ctx.beginPath();
        const pts = 40;
        for (let i = 0; i <= pts; i++) {
          const norm = i / pts;
          const x = vizX + norm * vizWidth;
          const y = yBase + Math.sin(norm * Math.PI * 3 + timeSec * 2 + f) * (stepY * 0.45 * val);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // 3 pulsos de luz viajando a alta velocidad de izquierda a derecha por cada fibra
        for (let p = 0; p < 3; p++) {
          const speed = 0.35 + (f % 4) * 0.12 + val * 0.45 + energy.trebleEnergy * 0.25;
          const headT = ((timeSec * speed) + p * 0.33 + f * 0.19) % 1;
          const tailLen = 0.08 + val * 0.1;
          const xHead = vizX + headT * vizWidth;
          const xTail = vizX + Math.max(0, headT - tailLen) * vizWidth;
          const yHead = yBase + Math.sin(headT * Math.PI * 3 + timeSec * 2 + f) * (stepY * 0.45 * val);

          const pulseGrad = ctx.createLinearGradient(xTail, yHead, xHead, yHead);
          pulseGrad.addColorStop(0, 'rgba(0,0,0,0)');
          pulseGrad.addColorStop(0.7, accent.primary);
          pulseGrad.addColorStop(1, '#ffffff');

          ctx.strokeStyle = pulseGrad;
          ctx.lineWidth = (2.0 + val * 2.2) * strokeScale;
          ctx.shadowColor = accent.glow;
          ctx.shadowBlur = 12 * strokeScale;
          ctx.beginPath();
          ctx.moveTo(xTail, yHead);
          ctx.lineTo(xHead, yHead);
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(xHead, yHead, (2 + val * 2.2) * strokeScale, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    },

    // ---------------------------------------------------------------------
    // ESTILO 33: Barras 3D Isométricas (Perspectiva)
    // ---------------------------------------------------------------------
    isometric3d(ctx, opts) {
      const { vizX, vizWidth, vizBaselineY, vizMaxH, barCount, accent } = opts;
      const cols = Math.min(barCount, 30);
      const slotW = vizWidth / cols;
      const barW = slotW * 0.62;
      const dx = barW * 0.38;
      const dy = -barW * 0.28;

      for (let i = 0; i < cols; i++) {
        const bIdx = Math.floor((i / cols) * this.smoothedBars.length);
        const val = this.smoothedBars[bIdx] || 0;
        const h = Math.max(12, val * vizMaxH * 0.92);
        const x = vizX + i * slotW + (slotW - barW - dx) / 2;
        const topY = vizBaselineY - h;

        ctx.save();
        // Cara frontal
        const frontGrad = ctx.createLinearGradient(0, topY, 0, vizBaselineY);
        frontGrad.addColorStop(0, accent.primary);
        frontGrad.addColorStop(1, accent.deep);
        ctx.fillStyle = frontGrad;
        ctx.fillRect(x, topY, barW, h);

        // Cara lateral derecha (sombreada)
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.moveTo(x + barW, topY);
        ctx.lineTo(x + barW + dx, topY + dy);
        ctx.lineTo(x + barW + dx, vizBaselineY + dy);
        ctx.lineTo(x + barW, vizBaselineY);
        ctx.closePath();
        ctx.fillStyle = accent.deep;
        ctx.fill();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
        ctx.fill();

        // Cara superior (iluminada brillante)
        ctx.fillStyle = accent.bright;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = 10 + val * 14;
        ctx.beginPath();
        ctx.moveTo(x, topY);
        ctx.lineTo(x + dx, topY + dy);
        ctx.lineTo(x + barW + dx, topY + dy);
        ctx.lineTo(x + barW, topY);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
      }
    },

    // ---------------------------------------------------------------------
    // ESTILO 34: Onda Sísmica / Sismógrafo de Precisión
    // ---------------------------------------------------------------------
    seismograph(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy } = opts;
      const boxH = Math.max(76, vizMaxH * 0.94);
      const boxY = vizBaselineY - boxH;
      const centerY = boxY + boxH / 2;

      if (!this._seismoBuf || this._seismoBuf.length !== 160) {
        this._seismoBuf = new Float32Array(160);
      }

      // Desplazar 2 muestras por frame para alta precisión sísmica
      for (let i = 0; i < this._seismoBuf.length - 2; i++) {
        this._seismoBuf[i] = this._seismoBuf[i + 2];
      }
      const wMid = this.smoothedWave[Math.floor(this.smoothedWave.length * 0.45)] || 0;
      const wHigh = this.smoothedWave[Math.floor(this.smoothedWave.length * 0.72)] || 0;
      const tremor = (energy.bassEnergy * 0.65 + energy.trebleEnergy * 0.45 + energy.transientPunch * 0.5);
      this._seismoBuf[this._seismoBuf.length - 2] = Math.max(-1, Math.min(1, wMid * (0.9 + tremor * 0.9)));
      this._seismoBuf[this._seismoBuf.length - 1] = Math.max(-1, Math.min(1, -wHigh * (0.9 + tremor * 0.95)));

      // Papel/rejilla oscura de precisión
      ctx.save();
      ctx.fillStyle = 'rgba(12, 11, 10, 0.74)';
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1.2;
      this.drawRoundedRect(ctx, vizX, boxY, vizWidth, boxH, 8);
      ctx.fill();
      ctx.stroke();

      // Rejilla milimétrica fina
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 0.8;
      for (let x = vizX + 24; x < vizX + vizWidth; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, boxY);
        ctx.lineTo(x, boxY + boxH);
        ctx.stroke();
      }
      for (let y = boxY + 18; y < boxY + boxH; y += 18) {
        ctx.beginPath();
        ctx.moveTo(vizX, y);
        ctx.lineTo(vizX + vizWidth, y);
        ctx.stroke();
      }

      // Trazo sísmico fino y nítido
      const strokeScale = W / 1920 + 0.35;
      ctx.strokeStyle = accent.bright;
      ctx.lineWidth = 1.65 * strokeScale;
      ctx.shadowColor = accent.glow;
      ctx.shadowBlur = 10 * strokeScale;
      ctx.beginPath();
      for (let i = 0; i < this._seismoBuf.length; i++) {
        const x = vizX + (i / (this._seismoBuf.length - 1)) * vizWidth;
        const y = centerY + this._seismoBuf[i] * (boxH * 0.44);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Aguja/punta roja-blanca registradora en el extremo derecho
      const tipY = centerY + this._seismoBuf[this._seismoBuf.length - 1] * (boxH * 0.44);
      ctx.fillStyle = '#ff4d6d';
      ctx.shadowColor = '#ff4d6d';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(vizX + vizWidth - 2, tipY, 4 * strokeScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },

    // ---------------------------------------------------------------------
    // ESTILO 35: Burbuja / Esfera de Plasma Vibrante
    // ---------------------------------------------------------------------
    plasmaBubble(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy, timeSec } = opts;
      const cx = vizX + vizWidth / 2;
      const cy = vizBaselineY - vizMaxH * 0.52;
      const baseR = Math.min(vizWidth * 0.22, vizMaxH * 0.42);
      const pts = 72;
      const strokeScale = W / 1920 + 0.4;

      const layers = [
        { scale: 1.06, phase: 0, fill: true, alpha: 0.55 },
        { scale: 0.92, phase: 1.4, fill: false, alpha: 0.9 },
      ];

      layers.forEach((ly) => {
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i <= pts; i++) {
          const angle = (i / pts) * Math.PI * 2;
          const bIdx = Math.floor(((i % (pts / 2)) / (pts / 2)) * (this.smoothedBars.length * 0.8));
          const val = this.smoothedBars[bIdx] || 0;
          const wobble =
            Math.sin(angle * 3 + timeSec * 3.1 + ly.phase) * (0.14 + energy.bassEnergy * 0.2) +
            Math.cos(angle * 5 - timeSec * 4.3 + ly.phase) * (0.08 + val * 0.22);
          const r = baseR * ly.scale * (1 + wobble);
          const x = cx + Math.cos(angle) * r;
          const y = cy + Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();

        if (ly.fill) {
          const orbGrad = ctx.createRadialGradient(cx - baseR * 0.3, cy - baseR * 0.3, 6, cx, cy, baseR * 1.3);
          orbGrad.addColorStop(0, '#ffffff');
          orbGrad.addColorStop(0.28, accent.bright);
          orbGrad.addColorStop(0.68, accent.primary);
          orbGrad.addColorStop(1, 'rgba(0,0,0,0.08)');
          ctx.fillStyle = orbGrad;
          ctx.globalAlpha *= ly.alpha;
          ctx.shadowColor = accent.glow;
          ctx.shadowBlur = 24 * strokeScale;
          ctx.fill();
        }

        ctx.strokeStyle = ly.fill ? accent.bright : '#ffffff';
        ctx.lineWidth = (ly.fill ? 2.6 : 1.5) * strokeScale;
        ctx.globalAlpha = ly.alpha;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = 16 * strokeScale;
        ctx.stroke();
        ctx.restore();
      });
    },

    // ---------------------------------------------------------------------
    // ESTILO 36: Arcoíris Espectral Neón (Multi-banda)
    // ---------------------------------------------------------------------
    spectralRainbow(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, timeSec } = opts;
      const pts = 90;
      const strokeScale = W / 1920 + 0.4;
      const bands = [
        { name: 'sub', start: 0.0, end: 0.14, color: '#ff4d6d', yOff: 0.16, freq: 2.2 },
        { name: 'bass', start: 0.14, end: 0.32, color: accent.primary, yOff: 0.34, freq: 3.1 },
        { name: 'mid', start: 0.32, end: 0.54, color: accent.bright, yOff: 0.52, freq: 4.2 },
        { name: 'vocal', start: 0.54, end: 0.76, color: '#34d399', yOff: 0.7, freq: 5.4 },
        { name: 'air', start: 0.76, end: 1.0, color: '#38bdf8', yOff: 0.86, freq: 6.8 },
      ];

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      bands.forEach((bd, idx) => {
        const i0 = Math.floor(bd.start * this.smoothedBars.length);
        const i1 = Math.max(i0 + 1, Math.floor(bd.end * this.smoothedBars.length));
        let sum = 0;
        for (let k = i0; k < Math.min(i1, this.smoothedBars.length); k++) sum += this.smoothedBars[k] || 0;
        const bandAmp = sum / Math.max(1, i1 - i0);
        const baseY = vizBaselineY - vizMaxH * bd.yOff;

        ctx.save();
        ctx.strokeStyle = bd.color;
        ctx.lineWidth = (2.4 + bandAmp * 2.2) * strokeScale;
        ctx.shadowColor = bd.color;
        ctx.shadowBlur = 16 * strokeScale;
        ctx.beginPath();
        for (let i = 0; i <= pts; i++) {
          const norm = i / pts;
          const x = vizX + norm * vizWidth;
          const env = Math.sin(norm * Math.PI);
          const dy =
            Math.sin(norm * Math.PI * bd.freq - timeSec * (3.2 + idx * 0.65) + idx) *
            (vizMaxH * 0.2 * env * (0.2 + bandAmp * 1.15));
          const y = baseY + dy;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      });
      ctx.restore();
    },

    // ---------------------------------------------------------------------
    // ESTILO 37: Pistones Hidráulicos / Amplificador Mecánico
    // ---------------------------------------------------------------------
    hydraulicPistons(ctx, opts) {
      const { vizX, vizWidth, vizBaselineY, vizMaxH, accent } = opts;
      const count = 20;
      const slotW = vizWidth / count;
      const headW = slotW * 0.72;
      const shaftW = headW * 0.34;
      const headH = Math.max(10, vizMaxH * 0.12);

      if (!this._pistonPos || this._pistonPos.length !== count) {
        this._pistonPos = new Float32Array(count);
        this._pistonVel = new Float32Array(count);
      }

      // Base mecánica inferior
      ctx.save();
      ctx.fillStyle = 'rgba(30, 27, 25, 0.9)';
      ctx.strokeStyle = accent.border;
      ctx.lineWidth = 1.5;
      this.drawRoundedRect(ctx, vizX, vizBaselineY - 8, vizWidth, 12, 4);
      ctx.fill();
      ctx.stroke();

      for (let i = 0; i < count; i++) {
        const bIdx = Math.floor((i / count) * (this.smoothedBars.length * 0.9));
        const target = this.smoothedBars[bIdx] || 0;
        // Física de resorte/amortiguación hidráulica
        const force = (target - this._pistonPos[i]) * 0.36;
        this._pistonVel[i] = (this._pistonVel[i] + force) * 0.68;
        this._pistonPos[i] = Math.max(0.05, Math.min(1, this._pistonPos[i] + this._pistonVel[i]));

        const h = this._pistonPos[i] * (vizMaxH - headH);
        const cx = vizX + i * slotW + slotW / 2;
        const headY = vizBaselineY - 8 - h - headH;

        // Vástago metálico cromado
        const shaftGrad = ctx.createLinearGradient(cx - shaftW / 2, 0, cx + shaftW / 2, 0);
        shaftGrad.addColorStop(0, '#52525b');
        shaftGrad.addColorStop(0.5, '#e4e4e7');
        shaftGrad.addColorStop(1, '#3f3f46');
        ctx.fillStyle = shaftGrad;
        ctx.fillRect(cx - shaftW / 2, headY + headH, shaftW, h);

        // Cabezal metálico con tira LED de acento
        const capGrad = ctx.createLinearGradient(0, headY, 0, headY + headH);
        capGrad.addColorStop(0, '#f4f4f5');
        capGrad.addColorStop(0.45, '#71717a');
        capGrad.addColorStop(1, '#27272a');
        ctx.fillStyle = capGrad;
        this.drawRoundedRect(ctx, cx - headW / 2, headY, headW, headH, 4);
        ctx.fill();

        // Luz LED superior del pistón
        ctx.save();
        ctx.fillStyle = this._pistonPos[i] > 0.65 ? accent.bright : accent.primary;
        ctx.shadowColor = accent.glow;
        ctx.shadowBlur = 10 + this._pistonPos[i] * 14;
        ctx.fillRect(cx - headW * 0.38, headY + 2, headW * 0.76, Math.max(2.5, headH * 0.25));
        ctx.restore();
      }
      ctx.restore();
    },

    // ---------------------------------------------------------------------
    // ESTILO 38: Estrellas Fugaces / Cometas Rítmicos
    // ---------------------------------------------------------------------
    rhythmComets(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy } = opts;
      if (!this._comets) this._comets = [];

      // Lanzar cometa en cada acento rítmico o con flujo continuo suave
      if (
        (energy.transientPunch > 0.2 && this._comets.length < 18) ||
        (Math.random() < 0.14 && this._comets.length < 12)
      ) {
        const dir = Math.random() > 0.22 ? 1 : -1;
        this._comets.push({
          t: 0,
          dir,
          speed: 0.018 + energy.bassEnergy * 0.025 + Math.random() * 0.015,
          arcH: vizMaxH * (0.35 + Math.random() * 0.65),
          baseOffset: Math.random() * vizMaxH * 0.2,
          tailLen: 0.16 + energy.bassEnergy * 0.16,
          size: (3 + Math.random() * 3.5) * (W / 1920 + 0.4),
        });
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = this._comets.length - 1; i >= 0; i--) {
        const c = this._comets[i];
        c.t += c.speed;
        if (c.t - c.tailLen > 1.05) {
          this._comets.splice(i, 1);
          continue;
        }

        const segs = 14;
        for (let s = 0; s < segs; s++) {
          const frac0 = s / segs;
          const frac1 = (s + 1) / segs;
          const u0 = c.t - c.tailLen * (1 - frac0);
          const u1 = c.t - c.tailLen * (1 - frac1);
          if (u1 < 0 || u0 > 1) continue;

          const p0 = Math.max(0, Math.min(1, u0));
          const p1 = Math.max(0, Math.min(1, u1));
          const x0 = c.dir > 0 ? vizX + p0 * vizWidth : vizX + (1 - p0) * vizWidth;
          const x1 = c.dir > 0 ? vizX + p1 * vizWidth : vizX + (1 - p1) * vizWidth;
          const y0 = vizBaselineY - c.baseOffset - Math.sin(p0 * Math.PI) * c.arcH;
          const y1 = vizBaselineY - c.baseOffset - Math.sin(p1 * Math.PI) * c.arcH;

          ctx.save();
          ctx.strokeStyle = frac1 > 0.8 ? '#ffffff' : accent.primary;
          ctx.globalAlpha = Math.pow(frac1, 1.8) * Math.sin(Math.min(1, Math.max(0, c.t)) * Math.PI);
          ctx.lineWidth = c.size * (0.3 + frac1 * 0.9);
          ctx.lineCap = 'round';
          ctx.shadowColor = accent.glow;
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
          ctx.restore();
        }

        if (c.t >= 0 && c.t <= 1) {
          const hx = c.dir > 0 ? vizX + c.t * vizWidth : vizX + (1 - c.t) * vizWidth;
          const hy = vizBaselineY - c.baseOffset - Math.sin(c.t * Math.PI) * c.arcH;
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = accent.glow;
          ctx.shadowBlur = 20;
          ctx.beginPath();
          ctx.arc(hx, hy, c.size * 1.15, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    },

    // ---------------------------------------------------------------------
    // ESTILO 39: Red Geométrica / Malla Poligonal (Low Poly)
    // ---------------------------------------------------------------------
    lowPolyMesh(ctx, opts) {
      const { vizX, vizWidth, vizBaselineY, vizMaxH, accent } = opts;
      const cols = 18;
      const topRow = [];
      const midRow = [];
      const botRow = [];

      for (let i = 0; i <= cols; i++) {
        const norm = i / cols;
        const x = vizX + norm * vizWidth;
        const bIdx = Math.min(this.smoothedBars.length - 1, Math.floor(norm * this.smoothedBars.length));
        const val = this.smoothedBars[bIdx] || 0;
        const env = 0.25 + 0.75 * Math.sin(norm * Math.PI);

        topRow.push({ x, y: vizBaselineY - Math.max(12, val * vizMaxH * 1.02 * env), val });
        midRow.push({ x: x + (i % 2 === 0 ? 6 : -6), y: vizBaselineY - Math.max(6, val * vizMaxH * 0.5 * env), val });
        botRow.push({ x, y: vizBaselineY, val: 0 });
      }

      const drawTri = (a, b, c, shade) => {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.lineTo(c.x, c.y);
        ctx.closePath();
        ctx.fillStyle = shade > 0.55 ? accent.primary : accent.deep;
        ctx.globalAlpha *= 0.22 + shade * 0.45;
        ctx.fill();
        ctx.strokeStyle = accent.bright;
        ctx.globalAlpha = 0.35 + shade * 0.5;
        ctx.lineWidth = 1.15;
        ctx.stroke();
        ctx.restore();
      };

      for (let i = 0; i < cols; i++) {
        const v = (topRow[i].val + topRow[i + 1].val) / 2;
        drawTri(topRow[i], topRow[i + 1], midRow[i], v);
        drawTri(topRow[i + 1], midRow[i + 1], midRow[i], v * 0.85);
        drawTri(midRow[i], midRow[i + 1], botRow[i], v * 0.55);
        drawTri(midRow[i + 1], botRow[i + 1], botRow[i], v * 0.4);
      }
    },

    // ---------------------------------------------------------------------
    // ESTILO 40: Doble Onda de Cristal Espejada (Ultra Limpia)
    // ---------------------------------------------------------------------
    mirrorCrystalWave(ctx, opts) {
      const { W, vizX, vizWidth, vizBaselineY, vizMaxH, accent, energy, timeSec } = opts;
      const axisY = vizBaselineY - vizMaxH * 0.48;
      const halfAmp = vizMaxH * 0.46;
      const pts = 96;
      const strokeScale = W / 1920 + 0.4;

      const buildWave = (phaseShift, ampMul) => {
        const arr = [];
        for (let i = 0; i <= pts; i++) {
          const norm = i / pts;
          const x = vizX + norm * vizWidth;
          const env = Math.pow(Math.sin(norm * Math.PI), 1.3);
          const bIdx = Math.min(this.smoothedBars.length - 1, Math.floor(norm * this.smoothedBars.length));
          const wIdx = Math.min(this.smoothedWave.length - 1, Math.floor(norm * this.smoothedWave.length));
          const val = this.smoothedBars[bIdx] || 0;
          const wv = this.smoothedWave[wIdx] || 0;
          const dy =
            env *
            halfAmp *
            ampMul *
            (Math.sin(norm * Math.PI * 3.2 - timeSec * 3.0 + phaseShift) * (0.28 + val * 0.72) +
              wv * (0.45 + energy.midEnergy * 0.25));
          arr.push({ x, y: axisY - dy });
        }
        return arr;
      };

      const waveMain = buildWave(0, 1.0);
      const waveGhost = buildWave(1.35, 0.78);

      // Relleno degradado suave hacia el eje central para ambas ondas
      [
        { pts: waveGhost, alpha: 0.22, stroke: accent.primary, width: 2.0 },
        { pts: waveMain, alpha: 0.42, stroke: '#ffffff', width: 2.8 },
      ].forEach((cfg) => {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(vizX, axisY);
        cfg.pts.forEach((p) => ctx.lineTo(p.x, p.y));
        ctx.lineTo(vizX + vizWidth, axisY);
        ctx.closePath();

        const fillGrad = ctx.createLinearGradient(0, axisY - halfAmp, 0, axisY + halfAmp);
        fillGrad.addColorStop(0, accent.bright);
        fillGrad.addColorStop(0.5, 'rgba(255,255,255,0.02)');
        fillGrad.addColorStop(1, accent.primary);
        ctx.fillStyle = fillGrad;
        ctx.globalAlpha *= cfg.alpha;
        ctx.fill();
        ctx.restore();

        // Trazo cristalino principal y su espejo suave
        for (const mirrored of [false, true]) {
          ctx.save();
          ctx.strokeStyle = mirrored ? accent.primary : cfg.stroke;
          ctx.lineWidth = (mirrored ? cfg.width * 0.7 : cfg.width) * strokeScale;
          ctx.globalAlpha *= mirrored ? 0.36 : 0.96;
          ctx.shadowColor = accent.glow;
          ctx.shadowBlur = (mirrored ? 10 : 18) * strokeScale;
          ctx.beginPath();
          cfg.pts.forEach((p, idx) => {
            const y = mirrored ? axisY + (axisY - p.y) : p.y;
            if (idx === 0) ctx.moveTo(p.x, y);
            else ctx.lineTo(p.x, y);
          });
          ctx.stroke();
          ctx.restore();
        }
      });

      // Línea central ultra limpia
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(vizX, axisY);
      ctx.lineTo(vizX + vizWidth, axisY);
      ctx.stroke();
      ctx.restore();
    },
  };

  VIZ.ReactiveVisualizerEngine.prototype.extraDrawers = extraDrawers;
})(window);
