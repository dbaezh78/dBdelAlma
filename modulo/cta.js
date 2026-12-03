(function (global) {
  'use strict';

  const CTA_DURATION = 4.8; // Segundos totales del ciclo completo (bajar + animar + subir)
  const FIRST_TRIGGER_SEC = 20.0;

  const CTA_TEXTS = {
    es: {
      like: 'Me gusta',
      liked: 'Te gusta',
      subscribe: 'Suscribirse',
      subscribed: 'Suscrito',
    },
    en: {
      like: 'Like',
      liked: 'Liked',
      subscribe: 'Subscribe',
      subscribed: 'Subscribed',
    },
  };

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function easeOutCubic(t) {
    const x = clamp01(t);
    return 1 - Math.pow(1 - x, 3);
  }

  function easeInCubic(t) {
    const x = clamp01(t);
    return x * x * x;
  }

  function easeOutBack(t) {
    const x = clamp01(t);
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  /**
   * Dibuja un ícono vectorial nítido de "Pulgar arriba (Like)" centrado en (0, 0).
   */
  function drawThumbIcon(ctx, size, fillColor, strokeColor, filled = true) {
    const s = size / 24;
    ctx.save();
    ctx.scale(s, s);
    ctx.translate(-12, -12);

    // Puño / base izquierda
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(2, 10, 4.2, 11, 1.4) : ctx.rect(2, 10, 4.2, 11);
    if (filled) {
      ctx.fillStyle = fillColor;
      ctx.fill();
    } else if (strokeColor) {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Mano + pulgar
    ctx.beginPath();
    ctx.moveTo(8, 10.5);
    ctx.lineTo(11.6, 3.3);
    ctx.quadraticCurveTo(12.3, 2, 13.8, 2.3);
    ctx.quadraticCurveTo(15.3, 2.8, 14.9, 5.1);
    ctx.lineTo(14.1, 9.2);
    ctx.lineTo(19.5, 9.2);
    ctx.quadraticCurveTo(22, 9.2, 21.7, 11.7);
    ctx.lineTo(20.4, 18.6);
    ctx.quadraticCurveTo(20, 21, 17.5, 21);
    ctx.lineTo(9.4, 21);
    ctx.quadraticCurveTo(8, 21, 8, 19.5);
    ctx.closePath();

    if (filled) {
      ctx.fillStyle = fillColor;
      ctx.fill();
    }
    if (strokeColor) {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = filled ? 0.8 : 2;
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * Dibuja una campanita vectorial centrada en (0, 0) con ondas sonoras opcionales.
   */
  function drawBellIcon(ctx, size, color, active, ringWavePhase) {
    const s = size / 24;
    ctx.save();
    ctx.scale(s, s);
    ctx.translate(-12, -12);

    // Cuerpo de la campana
    ctx.beginPath();
    ctx.moveTo(12, 3);
    ctx.bezierCurveTo(8, 3, 6.2, 6, 6.2, 9.8);
    ctx.lineTo(6.2, 14.2);
    ctx.lineTo(4.2, 16.8);
    ctx.quadraticCurveTo(3.8, 17.6, 4.8, 17.6);
    ctx.lineTo(19.2, 17.6);
    ctx.quadraticCurveTo(20.2, 17.6, 19.8, 16.8);
    ctx.lineTo(17.8, 14.2);
    ctx.lineTo(17.8, 9.8);
    ctx.bezierCurveTo(17.8, 6, 16, 3, 12, 3);
    ctx.closePath();

    if (active) {
      ctx.fillStyle = color;
      ctx.fill();
    } else {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Badajo inferior
    ctx.beginPath();
    ctx.arc(12, 19.6, 2.1, 0, Math.PI);
    ctx.fillStyle = color;
    ctx.fill();

    // Ondas sonoras laterales cuando la campanita suena
    if (active && ringWavePhase > 0) {
      const alpha = Math.sin(clamp01(ringWavePhase) * Math.PI);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.globalAlpha *= alpha;

      const spread = 1 + ringWavePhase * 2.4;
      // Izquierda
      ctx.beginPath();
      ctx.arc(4.2 - spread * 0.7, 11, 3.6, Math.PI * 0.72, Math.PI * 1.28);
      ctx.stroke();
      // Derecha
      ctx.beginPath();
      ctx.arc(19.8 + spread * 0.7, 11, 3.6, -Math.PI * 0.28, Math.PI * 0.28);
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * Dibuja un check ✓ pequeño centrado en (0, 0).
   */
  function drawCheckIcon(ctx, size, color) {
    const r = size * 0.42;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, size * 0.14);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.75, 0);
    ctx.lineTo(-r * 0.15, r * 0.6);
    ctx.lineTo(r * 0.8, -r * 0.55);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Dibuja partículas radiales de destello al hacer clic (0..1).
   */
  function drawBurstParticles(ctx, cx, cy, radius, progress, color) {
    if (progress <= 0 || progress >= 1) return;
    const p = easeOutCubic(progress);
    const alpha = 1 - progress;
    const rays = 8;

    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(1.8, radius * 0.08);
    ctx.lineCap = 'round';

    for (let i = 0; i < rays; i++) {
      const angle = (i / rays) * Math.PI * 2 + 0.25;
      const r0 = radius * (0.45 + p * 0.55);
      const r1 = radius * (0.75 + p * 0.85);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0);
      ctx.lineTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Dibuja una onda circular expansiva de clic (0..1).
   */
  function drawClickRipple(ctx, cx, cy, maxR, progress, color) {
    if (progress <= 0 || progress >= 1) return;
    const p = easeOutCubic(progress);
    ctx.save();
    ctx.globalAlpha *= (1 - p) * 0.75;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, maxR * 0.09 * (1 - p * 0.5));
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * (0.25 + p * 0.75), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Determina si el Call-to-Action debe estar activo en este instante y devuelve su tiempo local `localT` (0..CTA_DURATION).
   * - 1ra aparición: exactamente a los 20s (00:20)
   * - 2da aparición: faltando ~14s para el final (y antes del Outro)
   * - O durante una prueba manual ("Probar Animación Ahora") en vista previa.
   */
  function getActiveLocalTime(params) {
    const {
      enabled,
      elapsedSec,
      totalDurSec,
      outroDuration,
      isActiveAudio,
      isExporting,
      manualTestAgeSec,
    } = params;

    if (!enabled) return null;

    // 1) Prueba manual instantánea (solo fuera de exportación MP4)
    if (!isExporting && manualTestAgeSec !== null && manualTestAgeSec >= 0 && manualTestAgeSec <= CTA_DURATION) {
      return manualTestAgeSec;
    }

    if (!isActiveAudio || totalDurSec <= 0) return null;

    // 2) Primera aparición: exactamente al segundo 20.0
    const t1 = FIRST_TRIGGER_SEC;
    if (totalDurSec >= t1 + 2.5 && elapsedSec >= t1 && elapsedSec <= t1 + CTA_DURATION) {
      return elapsedSec - t1;
    }

    // 3) Segunda aparición: ~13.5 a 15s antes del final (y siempre terminando antes del Outro)
    const outroSafeLead = Math.max(14.0, (outroDuration || 3) + CTA_DURATION + 3.0);
    const t2 = totalDurSec - outroSafeLead;
    // Evitar solapar con la primera aparición si el fragmento es corto
    const minT2 = t1 + CTA_DURATION + 3.0;
    if (t2 >= minT2 && elapsedSec >= t2 && elapsedSec <= t2 + CTA_DURATION) {
      return elapsedSec - t2;
    }

    return null;
  }

  /**
   * Calcula el progreso de entrada/salida (0 = oculto detrás de la insignia, 1 = totalmente visible abajo).
   */
  function getSlideProgress(localT, enterStart = 0, enterDur = 0.45, exitStart = 4.32, exitDur = 0.48) {
    if (localT < enterStart) return 0;
    if (localT < enterStart + enterDur) {
      return easeOutBack((localT - enterStart) / enterDur);
    }
    if (localT < exitStart) return 1;
    if (localT < exitStart + exitDur) {
      return 1 - easeInCubic((localT - exitStart) / exitDur);
    }
    return 0;
  }

  /**
   * Dibuja el Call-to-Action animado emergiendo desde detrás de la cápsula de la insignia.
   * Debe llamarse JUSTO ANTES de dibujar la insignia (para quedar detrás de ella al salir y entrar).
   */
  function drawAnimatedCTA(ctx, opts) {
    const {
      localT,
      style,
      lang,
      badgeRect, // { pillX, pillY, pillW, pillH }
      W,
      H,
      isVertical,
      accent,
    } = opts;

    if (localT === null || localT < 0 || localT > CTA_DURATION) return;

    const labels = CTA_TEXTS[lang] || CTA_TEXTS.es;
    const badgeBottom = badgeRect.pillY + badgeRect.pillH;
    const badgeRight = badgeRect.pillX + badgeRect.pillW;
    const gapBelowBadge = Math.max(8, Math.round(badgeRect.pillH * 0.16));
    const ctaH = Math.round(badgeRect.pillH * (isVertical ? 0.72 : 0.74));
    const fontSize = Math.max(12, Math.round(ctaH * 0.42));
    const iconSize = Math.round(ctaH * 0.54);

    // Clip estrictamente por debajo de la mitad inferior de la cápsula de la insignia
    // para que emerja y se esconda limpiamente desde detrás de ella
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, badgeRect.pillY + badgeRect.pillH * 0.45, W, H);
    ctx.clip();

    const drawOpts = {
      localT,
      labels,
      badgeRect,
      badgeBottom,
      badgeRight,
      gapBelowBadge,
      ctaH,
      fontSize,
      iconSize,
      W,
      H,
      isVertical,
      accent,
    };

    switch (style) {
      case 'dualBell':
        drawStyleDualBell(ctx, drawOpts);
        break;
      case 'glassNeon':
        drawStyleGlassNeon(ctx, drawOpts);
        break;
      case 'minimalFloat':
        drawStyleMinimalFloat(ctx, drawOpts);
        break;
      case 'goldRibbon':
        drawStyleGoldRibbon(ctx, drawOpts);
        break;
      case 'cascadePills':
        drawStyleCascadePills(ctx, drawOpts);
        break;
      case 'classicCard':
      default:
        drawStyleClassicCard(ctx, drawOpts);
        break;
    }

    ctx.restore();
  }

  // =========================================================================
  // ESTILO 1: Clásico Tipo Tarjeta (Blanca -> Like azul -> Giro elástico -> Rojo Suscribirse -> Gris Suscrito)
  // =========================================================================
  function drawStyleClassicCard(ctx, o) {
    const { localT, labels, badgeRect, badgeBottom, gapBelowBadge, ctaH, fontSize, iconSize } = o;
    const slide = getSlideProgress(localT);
    if (slide <= 0.001) return;

    const restY = badgeBottom + gapBelowBadge;
    const hiddenY = badgeBottom - ctaH - 4;
    const y = hiddenY + (restY - hiddenY) * slide;

    const isSubscribePhase = localT >= 2.35;
    const liked = localT >= 1.1;
    const subscribed = localT >= 3.25;

    // Rebote / giro elástico al transformarse de Like a Suscribirse (2.15..2.55s)
    let morphScaleX = 1;
    let morphScaleY = 1;
    if (localT >= 2.15 && localT < 2.55) {
      const mp = (localT - 2.15) / 0.4;
      morphScaleY = Math.max(0.12, Math.abs(Math.cos(mp * Math.PI)));
      morphScaleX = 1 + Math.sin(mp * Math.PI) * 0.08;
    }

    // Presión de clic al dar Like (1.05..1.35s) o al Suscribirse (3.20..3.50s)
    let clickBounce = 1;
    if (localT >= 1.05 && localT < 1.38) {
      const cp = (localT - 1.05) / 0.33;
      clickBounce = 1 - Math.sin(cp * Math.PI) * 0.08;
    } else if (localT >= 3.2 && localT < 3.52) {
      const cp = (localT - 3.2) / 0.32;
      clickBounce = 1 - Math.sin(cp * Math.PI) * 0.1;
    }

    const text = isSubscribePhase
      ? subscribed
        ? labels.subscribed
        : labels.subscribe
      : liked
      ? labels.liked
      : labels.like;

    ctx.save();
    ctx.font = `700 ${fontSize}px "Montserrat", "Plus Jakarta Sans", sans-serif`;
    const textW = ctx.measureText(text).width;
    const padX = Math.round(ctaH * 0.48);
    const iconGap = Math.round(ctaH * 0.24);
    const hasIcon = !isSubscribePhase || subscribed;
    const pillW = Math.max(
      Math.round(badgeRect.pillW * 0.72),
      Math.round(padX * 2 + textW + (hasIcon ? iconSize + iconGap : 0))
    );
    const cx = badgeRect.pillX + badgeRect.pillW - pillW / 2;
    const cy = y + ctaH / 2;

    ctx.translate(cx, cy);
    ctx.scale(morphScaleX * clickBounce, morphScaleY * clickBounce);
    ctx.globalAlpha *= clamp01(slide * 1.4);

    // Fondo de la pastilla
    let bgColor = '#ffffff';
    let textColor = '#1f2937';
    if (isSubscribePhase) {
      bgColor = subscribed ? '#27272a' : '#dc2626';
      textColor = '#ffffff';
    } else if (liked) {
      textColor = '#1d4ed8';
    }

    ctx.save();
    ctx.fillStyle = bgColor;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    drawRoundedRect(ctx, -pillW / 2, -ctaH / 2, pillW, ctaH, ctaH / 2);
    ctx.fill();
    if (isSubscribePhase && subscribed) {
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();

    // Contenido centrado dentro de la pastilla
    const contentW = textW + (hasIcon ? iconSize + iconGap : 0);
    let drawX = -contentW / 2;

    if (!isSubscribePhase) {
      const iconX = drawX + iconSize / 2;
      const likeAnimP = clamp01((localT - 1.1) / 0.45);
      const thumbScale = liked ? 1 + Math.sin(likeAnimP * Math.PI) * 0.34 : 1;
      const thumbRot = liked ? -Math.sin(likeAnimP * Math.PI) * 0.36 : 0;

      ctx.save();
      ctx.translate(iconX, 0);
      ctx.rotate(thumbRot);
      ctx.scale(thumbScale, thumbScale);
      drawThumbIcon(ctx, iconSize, liked ? '#2563eb' : '#64748b', null, true);
      ctx.restore();

      if (liked) {
        drawBurstParticles(ctx, iconX, 0, iconSize * 0.72, likeAnimP, '#3b82f6');
      }
      drawX += iconSize + iconGap;
    } else if (subscribed) {
      const checkX = drawX + iconSize * 0.45;
      const subAnimP = clamp01((localT - 3.25) / 0.45);
      ctx.save();
      ctx.translate(checkX, 0);
      drawCheckIcon(ctx, iconSize * 0.85, '#4ade80');
      ctx.restore();
      drawClickRipple(ctx, checkX, 0, ctaH * 0.55, subAnimP, '#ffffff');
      drawX += iconSize + iconGap;
    }

    ctx.fillStyle = textColor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, drawX, 1);

    ctx.restore();
  }

  // =========================================================================
  // ESTILO 2: Barra Dual Con Campanita (YouTube Moderno)
  // =========================================================================
  function drawStyleDualBell(ctx, o) {
    const { localT, labels, badgeRect, badgeBottom, gapBelowBadge, ctaH, fontSize, iconSize, accent } = o;
    const slide = getSlideProgress(localT);
    if (slide <= 0.001) return;

    const restY = badgeBottom + gapBelowBadge;
    const hiddenY = badgeBottom - ctaH - 4;
    const y = hiddenY + (restY - hiddenY) * slide;

    const liked = localT >= 1.15;
    const subscribed = localT >= 2.3;
    const bellActive = localT >= 3.1;

    const likeText = liked ? labels.liked : labels.like;
    const subText = subscribed ? labels.subscribed : labels.subscribe;
    const smallFont = Math.round(fontSize * 0.88);
    const smallIcon = Math.round(iconSize * 0.9);

    ctx.save();
    ctx.font = `700 ${smallFont}px "Montserrat", "Plus Jakarta Sans", sans-serif`;
    const likeW = smallIcon + 8 + ctx.measureText(likeText).width;
    const subBtnPadX = Math.round(ctaH * 0.34);
    const subBtnW = subBtnPadX * 2 + ctx.measureText(subText).width + (subscribed ? smallIcon * 0.7 : 0);
    const bellBoxW = Math.round(ctaH * 0.86);
    const padX = Math.round(ctaH * 0.34);
    const gap = Math.round(ctaH * 0.26);

    const barW = padX * 2 + likeW + gap + subBtnW + gap * 0.7 + bellBoxW;
    const x = badgeRect.pillX + badgeRect.pillW - barW;
    const cy = y + ctaH / 2;

    ctx.globalAlpha *= clamp01(slide * 1.4);

    // Barra oscura translúcida con borde dorado/acento brillante
    ctx.save();
    ctx.fillStyle = 'rgba(14, 13, 15, 0.88)';
    ctx.strokeStyle = accent.border;
    ctx.lineWidth = 1.8;
    ctx.shadowColor = accent.glow;
    ctx.shadowBlur = 16;
    drawRoundedRect(ctx, x, y, barW, ctaH, ctaH / 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 1) Sección Like
    const likeAnimP = clamp01((localT - 1.15) / 0.5);
    const thumbCx = x + padX + smallIcon / 2;
    ctx.save();
    ctx.translate(thumbCx, cy);
    if (liked) {
      const sc = 1 + Math.sin(likeAnimP * Math.PI) * 0.32;
      ctx.scale(sc, sc);
      ctx.rotate(-Math.sin(likeAnimP * Math.PI) * 0.28);
    }
    drawThumbIcon(ctx, smallIcon, liked ? accent.primary : '#9ca3af', null, true);
    ctx.restore();
    if (liked) {
      drawBurstParticles(ctx, thumbCx, cy, smallIcon * 0.75, likeAnimP, accent.bright);
    }

    ctx.fillStyle = liked ? accent.bright : '#e5e7eb';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(likeText, x + padX + smallIcon + 8, cy + 1);

    // 2) Botón Suscribirse / Suscrito
    const subX = x + padX + likeW + gap;
    const subH = Math.round(ctaH * 0.72);
    const subY = cy - subH / 2;
    const subAnimP = clamp01((localT - 2.3) / 0.35);
    const subScale = subscribed ? 1 - Math.sin(subAnimP * Math.PI) * 0.1 : 1;

    ctx.save();
    ctx.translate(subX + subBtnW / 2, cy);
    ctx.scale(subScale, subScale);
    ctx.fillStyle = subscribed ? '#27272a' : '#dc2626';
    drawRoundedRect(ctx, -subBtnW / 2, -subH / 2, subBtnW, subH, subH / 2);
    ctx.fill();
    if (subscribed) {
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const subLabelOffset = subscribed ? smallIcon * 0.28 : 0;
    if (subscribed) {
      ctx.save();
      ctx.translate(-ctx.measureText(subText).width / 2 - smallIcon * 0.18, 0);
      drawCheckIcon(ctx, smallIcon * 0.7, accent.primary);
      ctx.restore();
    }
    ctx.fillText(subText, subLabelOffset, 1);
    ctx.restore();

    if (subscribed) {
      drawClickRipple(ctx, subX + subBtnW / 2, cy, subH * 0.8, subAnimP, '#ffffff');
    }

    // 3) Campanita con vibración y ondas sonoras
    const bellCx = subX + subBtnW + gap * 0.7 + bellBoxW / 2;
    const bellAnimP = clamp01((localT - 3.1) / 0.85);
    const bellAngle = bellActive ? Math.sin(bellAnimP * Math.PI * 6) * (1 - bellAnimP) * 0.42 : 0;

    ctx.save();
    ctx.fillStyle = bellActive ? accent.soft : 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.arc(bellCx, cy, subH / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(bellCx, cy);
    ctx.rotate(bellAngle);
    if (bellActive) {
      ctx.shadowColor = accent.glow;
      ctx.shadowBlur = 14;
    }
    drawBellIcon(ctx, smallIcon * 0.95, bellActive ? accent.bright : '#a1a1aa', bellActive, bellAnimP);
    ctx.restore();

    ctx.restore();
  }

  // =========================================================================
  // ESTILO 3: Cristal Neón / Glassmorphism (Borde luminoso al color de acento)
  // =========================================================================
  function drawStyleGlassNeon(ctx, o) {
    const { localT, labels, badgeRect, badgeBottom, gapBelowBadge, ctaH, fontSize, iconSize, accent } = o;
    const slide = getSlideProgress(localT);
    if (slide <= 0.001) return;

    const restY = badgeBottom + gapBelowBadge;
    const hiddenY = badgeBottom - ctaH - 4;
    const y = hiddenY + (restY - hiddenY) * slide;

    const liked = localT >= 1.2;
    const subscribed = localT >= 2.65;
    const likeText = liked ? labels.liked : labels.like;
    const subText = subscribed ? labels.subscribed : labels.subscribe;

    const smallFont = Math.round(fontSize * 0.9);
    const smallIcon = Math.round(iconSize * 0.9);

    ctx.save();
    ctx.font = `700 ${smallFont}px "Montserrat", "Plus Jakarta Sans", sans-serif`;
    const likePartW = smallIcon + 8 + ctx.measureText(likeText).width;
    const subPartW = Math.round(ctaH * 0.65) + ctx.measureText(subText).width + (subscribed ? smallIcon * 0.65 : 0);
    const padX = Math.round(ctaH * 0.42);
    const dividerGap = Math.round(ctaH * 0.36);

    const cardW = padX * 2 + likePartW + dividerGap * 2 + subPartW;
    const x = badgeRect.pillX + badgeRect.pillW - cardW;
    const cy = y + ctaH / 2;

    ctx.globalAlpha *= clamp01(slide * 1.4);

    // Cristal glassmorphic con resplandor neón en el borde
    ctx.save();
    const glassGrad = ctx.createLinearGradient(x, y, x + cardW, y + ctaH);
    glassGrad.addColorStop(0, 'rgba(22, 20, 28, 0.72)');
    glassGrad.addColorStop(1, 'rgba(10, 10, 14, 0.58)');
    ctx.fillStyle = glassGrad;
    ctx.strokeStyle = accent.primary;
    ctx.lineWidth = 2;
    ctx.shadowColor = accent.glow;
    ctx.shadowBlur = 22;
    drawRoundedRect(ctx, x, y, cardW, ctaH, ctaH * 0.34);
    ctx.fill();
    ctx.stroke();

    // Brillo especular superior tipo vidrio
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(x + ctaH * 0.35, y + 2);
    ctx.lineTo(x + cardW - ctaH * 0.35, y + 2);
    ctx.stroke();
    ctx.restore();

    // Pulgar neón
    const thumbCx = x + padX + smallIcon / 2;
    const likeP = clamp01((localT - 1.2) / 0.45);
    ctx.save();
    ctx.translate(thumbCx, cy);
    if (liked) {
      const sc = 1 + Math.sin(likeP * Math.PI) * 0.3;
      ctx.scale(sc, sc);
      ctx.shadowColor = accent.glow;
      ctx.shadowBlur = 18;
    }
    drawThumbIcon(
      ctx,
      smallIcon,
      accent.bright,
      liked ? accent.bright : accent.primary,
      liked
    );
    ctx.restore();
    if (liked) drawBurstParticles(ctx, thumbCx, cy, smallIcon * 0.8, likeP, accent.bright);

    ctx.fillStyle = liked ? accent.bright : '#f5f5f4';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    if (liked) {
      ctx.shadowColor = accent.glow;
      ctx.shadowBlur = 12;
    }
    ctx.fillText(likeText, x + padX + smallIcon + 8, cy + 1);
    ctx.shadowBlur = 0;

    // Separador vertical luminoso
    const divX = x + padX + likePartW + dividerGap;
    ctx.strokeStyle = accent.border;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(divX, y + ctaH * 0.24);
    ctx.lineTo(divX, y + ctaH * 0.76);
    ctx.stroke();

    // Botón Suscribirse neón
    const subX = divX + dividerGap;
    const subH = Math.round(ctaH * 0.68);
    const subP = clamp01((localT - 2.65) / 0.4);
    ctx.save();
    ctx.fillStyle = subscribed ? accent.primary : 'rgba(255,255,255,0.06)';
    ctx.strokeStyle = subscribed ? accent.bright : accent.primary;
    ctx.lineWidth = 1.6;
    ctx.shadowColor = accent.glow;
    ctx.shadowBlur = subscribed ? 18 : 8;
    drawRoundedRect(ctx, subX, cy - subH / 2, subPartW, subH, subH / 2);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = subscribed ? '#0c0a09' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (subscribed) {
      ctx.save();
      ctx.translate(subX + subPartW / 2 - ctx.measureText(subText).width / 2 - smallIcon * 0.2, cy);
      drawCheckIcon(ctx, smallIcon * 0.68, '#0c0a09');
      ctx.restore();
    }
    ctx.fillText(subText, subX + subPartW / 2 + (subscribed ? smallIcon * 0.26 : 0), cy + 1);
    ctx.restore();
    if (subscribed) drawClickRipple(ctx, subX + subPartW / 2, cy, subH * 0.85, subP, accent.bright);

    ctx.restore();
  }

  // =========================================================================
  // ESTILO 4: Pulso Minimalista Flotante (Sin fondo pesado)
  // =========================================================================
  function drawStyleMinimalFloat(ctx, o) {
    const { localT, labels, badgeRect, badgeBottom, gapBelowBadge, ctaH, fontSize, iconSize, accent } = o;
    const slide1 = getSlideProgress(localT, 0, 0.45, 4.28, 0.48);
    const slide2 = getSlideProgress(localT, 0.25, 0.45, 4.2, 0.48);
    if (slide1 <= 0.001 && slide2 <= 0.001) return;

    const restY = badgeBottom + gapBelowBadge;
    const hiddenY = badgeBottom - ctaH * 0.8;
    const liked = localT >= 1.25;
    const subscribed = localT >= 2.7;

    const likeText = liked ? labels.liked : labels.like;
    const subText = subscribed ? labels.subscribed : labels.subscribe;
    const fSize = Math.round(fontSize * 0.96);
    const iSize = Math.round(iconSize * 0.95);

    ctx.save();
    ctx.font = `700 ${fSize}px "Montserrat", "Plus Jakarta Sans", sans-serif`;
    const likeW = iSize + 8 + ctx.measureText(likeText).width;
    const subW = (subscribed ? iSize * 0.75 + 6 : 0) + ctx.measureText(subText).width;
    const dotGap = Math.round(ctaH * 0.48);
    const totalW = likeW + dotGap + subW;
    const startX = badgeRect.pillX + badgeRect.pillW - totalW;

    // Parte 1: Like flotante limpio con sombra paralela
    if (slide1 > 0.001) {
      const y1 = hiddenY + (restY - hiddenY) * slide1 + ctaH * 0.45;
      const likeP = clamp01((localT - 1.25) / 0.45);
      const pulse = liked ? 1 + Math.sin(likeP * Math.PI) * 0.22 : 1;

      ctx.save();
      ctx.globalAlpha *= clamp01(slide1 * 1.3);
      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 3;

      ctx.save();
      ctx.translate(startX + iSize / 2, y1);
      ctx.scale(pulse, pulse);
      drawThumbIcon(ctx, iSize, liked ? '#38bdf8' : '#ffffff', null, true);
      ctx.restore();
      if (liked) drawBurstParticles(ctx, startX + iSize / 2, y1, iSize * 0.8, likeP, '#7dd3fc');

      ctx.fillStyle = liked ? '#bae6fd' : '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(likeText, startX + iSize + 8, y1 + 1);
      ctx.restore();
    }

    // Parte 2: Separador + Suscribirse flotante en cascada
    if (slide2 > 0.001) {
      const y2 = hiddenY + (restY - hiddenY) * slide2 + ctaH * 0.45;
      const subP = clamp01((localT - 2.7) / 0.45);
      const subX = startX + likeW + dotGap;

      ctx.save();
      ctx.globalAlpha *= clamp01(slide2 * 1.3);
      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 3;

      // Punto luminoso separador
      ctx.fillStyle = accent.primary;
      ctx.beginPath();
      ctx.arc(startX + likeW + dotGap / 2, y2, Math.max(2.5, fSize * 0.14), 0, Math.PI * 2);
      ctx.fill();

      let textX = subX;
      if (subscribed) {
        ctx.save();
        ctx.translate(subX + iSize * 0.35, y2);
        drawCheckIcon(ctx, iSize * 0.78, accent.bright);
        ctx.restore();
        drawClickRipple(ctx, subX + iSize * 0.35, y2, iSize * 0.9, subP, accent.bright);
        textX += iSize * 0.75 + 6;
      }

      ctx.fillStyle = subscribed ? accent.bright : '#f87171';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(subText, textX, y2 + 1);
      ctx.restore();
    }

    ctx.restore();
  }

  // =========================================================================
  // ESTILO 5: Cinta Elegante Dorada (Estilo Gala / Bolero-Bachata)
  // =========================================================================
  function drawStyleGoldRibbon(ctx, o) {
    const { localT, labels, badgeRect, badgeBottom, gapBelowBadge, ctaH, fontSize, iconSize } = o;
    const slide = getSlideProgress(localT);
    if (slide <= 0.001) return;

    const restY = badgeBottom + gapBelowBadge;
    const hiddenY = badgeBottom - ctaH - 4;
    const y = hiddenY + (restY - hiddenY) * slide;

    const liked = localT >= 1.25;
    const subscribed = localT >= 2.7;
    const likeText = liked ? labels.liked : labels.like;
    const subText = subscribed ? labels.subscribed : labels.subscribe;

    const smallFont = Math.round(fontSize * 0.9);
    const smallIcon = Math.round(iconSize * 0.88);
    const goldPrimary = '#f5b841';
    const goldBright = '#fef08a';

    ctx.save();
    ctx.font = `700 ${smallFont}px "Playfair Display", "Montserrat", serif`;
    const likeW = smallIcon + 8 + ctx.measureText(likeText).width;
    const subW = (subscribed ? smallIcon * 0.8 + 6 : 0) + ctx.measureText(subText).width;
    const padX = Math.round(ctaH * 0.56);
    const midGap = Math.round(ctaH * 0.6);
    const ribbonW = padX * 2 + likeW + midGap + subW;
    const x = badgeRect.pillX + badgeRect.pillW - ribbonW;
    const cy = y + ctaH / 2;

    ctx.globalAlpha *= clamp01(slide * 1.4);

    // Cinta oscura metálica con extremos en ángulo elegante y ribete dorado
    const notch = Math.round(ctaH * 0.28);
    ctx.save();
    const ribGrad = ctx.createLinearGradient(x, y, x + ribbonW, y + ctaH);
    ribGrad.addColorStop(0, '#1c1510');
    ribGrad.addColorStop(0.5, '#0f0c0a');
    ribGrad.addColorStop(1, '#22180e');
    ctx.fillStyle = ribGrad;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 5;

    ctx.beginPath();
    ctx.moveTo(x + notch, y);
    ctx.lineTo(x + ribbonW - notch, y);
    ctx.lineTo(x + ribbonW, cy);
    ctx.lineTo(x + ribbonW - notch, y + ctaH);
    ctx.lineTo(x + notch, y + ctaH);
    ctx.lineTo(x, cy);
    ctx.closePath();
    ctx.fill();

    // Doble ribete dorado
    ctx.strokeStyle = goldPrimary;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Destello dorado que cruza la cinta al marcar Like o Suscrito
    const flash1 = localT >= 1.25 && localT < 1.85 ? (localT - 1.25) / 0.6 : -1;
    const flash2 = localT >= 2.7 && localT < 3.3 ? (localT - 2.7) / 0.6 : -1;
    const activeFlash = flash2 >= 0 ? flash2 : flash1;
    if (activeFlash >= 0) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x + notch, y);
      ctx.lineTo(x + ribbonW - notch, y);
      ctx.lineTo(x + ribbonW, cy);
      ctx.lineTo(x + ribbonW - notch, y + ctaH);
      ctx.lineTo(x + notch, y + ctaH);
      ctx.lineTo(x, cy);
      ctx.closePath();
      ctx.clip();

      const sweepX = x - ribbonW * 0.25 + activeFlash * ribbonW * 1.5;
      const shimmer = ctx.createLinearGradient(sweepX - 55, y, sweepX + 55, y + ctaH);
      shimmer.addColorStop(0, 'rgba(254, 240, 138, 0)');
      shimmer.addColorStop(0.5, 'rgba(254, 240, 138, 0.45)');
      shimmer.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = shimmer;
      ctx.fillRect(x, y, ribbonW, ctaH);
      ctx.restore();
    }

    // Icono Like dorado
    const thumbCx = x + padX + smallIcon / 2;
    const likeP = clamp01((localT - 1.25) / 0.45);
    ctx.save();
    ctx.translate(thumbCx, cy);
    if (liked) {
      const sc = 1 + Math.sin(likeP * Math.PI) * 0.28;
      ctx.scale(sc, sc);
      ctx.shadowColor = 'rgba(245, 184, 65, 0.9)';
      ctx.shadowBlur = 14;
    }
    drawThumbIcon(ctx, smallIcon, liked ? goldBright : '#a8a29e', null, true);
    ctx.restore();

    ctx.fillStyle = liked ? goldBright : '#e7e5e4';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(likeText, x + padX + smallIcon + 8, cy + 1);

    // Rombo decorativo dorado al centro
    const diaX = x + padX + likeW + midGap / 2;
    const diaR = Math.max(3, ctaH * 0.1);
    ctx.fillStyle = goldPrimary;
    ctx.beginPath();
    ctx.moveTo(diaX, cy - diaR);
    ctx.lineTo(diaX + diaR, cy);
    ctx.lineTo(diaX, cy + diaR);
    ctx.lineTo(diaX - diaR, cy);
    ctx.closePath();
    ctx.fill();

    // Suscribirse / Suscrito dorado
    let subTextX = x + padX + likeW + midGap;
    if (subscribed) {
      ctx.save();
      ctx.translate(subTextX + smallIcon * 0.35, cy);
      drawCheckIcon(ctx, smallIcon * 0.72, goldBright);
      ctx.restore();
      subTextX += smallIcon * 0.8 + 6;
    }

    ctx.fillStyle = subscribed ? goldBright : '#ffffff';
    if (subscribed) {
      ctx.shadowColor = 'rgba(245, 184, 65, 0.85)';
      ctx.shadowBlur = 12;
    }
    ctx.fillText(subText, subTextX, cy + 1);
    ctx.restore();
  }

  // =========================================================================
  // ESTILO 6: Píldoras Independientes en Cascada (Like primero, luego Suscribirse 3D)
  // =========================================================================
  function drawStyleCascadePills(ctx, o) {
    const { localT, labels, badgeRect, badgeBottom, gapBelowBadge, ctaH, fontSize, iconSize } = o;
    const slideLike = getSlideProgress(localT, 0.0, 0.45, 4.3, 0.48);
    const slideSub = getSlideProgress(localT, 0.5, 0.45, 4.18, 0.48);
    if (slideLike <= 0.001 && slideSub <= 0.001) return;

    const restY = badgeBottom + gapBelowBadge;
    const hiddenY = badgeBottom - ctaH - 4;
    const liked = localT >= 1.25;
    const subscribed = localT >= 2.65;

    const likeText = liked ? labels.liked : labels.like;
    const subText = subscribed ? labels.subscribed : labels.subscribe;
    const smallFont = Math.round(fontSize * 0.88);
    const smallIcon = Math.round(iconSize * 0.88);
    const padX = Math.round(ctaH * 0.4);
    const gapBetween = Math.round(ctaH * 0.24);

    ctx.save();
    ctx.font = `700 ${smallFont}px "Montserrat", "Plus Jakarta Sans", sans-serif`;

    const likePillW = Math.round(padX * 2 + smallIcon + 7 + ctx.measureText(likeText).width);
    const subPillW = Math.round(
      padX * 2 + ctx.measureText(subText).width + (subscribed ? smallIcon * 0.75 + 6 : 0)
    );
    const totalW = likePillW + gapBetween + subPillW;
    const leftX = badgeRect.pillX + badgeRect.pillW - totalW;

    // Píldora 1: Like (baja primero y rebota azul)
    if (slideLike > 0.001) {
      const yLike = hiddenY + (restY - hiddenY) * slideLike;
      const likeP = clamp01((localT - 1.25) / 0.4);
      const bounce = liked ? 1 + Math.sin(likeP * Math.PI) * 0.12 : 1;
      const cx = leftX + likePillW / 2;
      const cy = yLike + ctaH / 2;

      ctx.save();
      ctx.globalAlpha *= clamp01(slideLike * 1.4);
      ctx.translate(cx, cy);
      ctx.scale(bounce, bounce);

      // Sombra 3D inferior
      ctx.fillStyle = liked ? '#1d4ed8' : '#cbd5e1';
      drawRoundedRect(ctx, -likePillW / 2, -ctaH / 2 + 4, likePillW, ctaH, ctaH / 2);
      ctx.fill();

      // Cara principal
      ctx.fillStyle = liked ? '#2563eb' : '#ffffff';
      drawRoundedRect(ctx, -likePillW / 2, -ctaH / 2, likePillW, ctaH, ctaH / 2);
      ctx.fill();

      const thumbX = -likePillW / 2 + padX + smallIcon / 2;
      ctx.save();
      ctx.translate(thumbX, 0);
      drawThumbIcon(ctx, smallIcon, liked ? '#ffffff' : '#475569', null, true);
      ctx.restore();
      if (liked) drawBurstParticles(ctx, thumbX, 0, smallIcon * 0.72, likeP, '#93c5fd');

      ctx.fillStyle = liked ? '#ffffff' : '#1e293b';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(likeText, -likePillW / 2 + padX + smallIcon + 7, 1);
      ctx.restore();
    }

    // Píldora 2: Suscribirse (baja 0.5s después con efecto presión 3D al hacer clic)
    if (slideSub > 0.001) {
      const ySub = hiddenY + (restY - hiddenY) * slideSub;
      const subX = leftX + likePillW + gapBetween;
      const pressWindow = localT >= 2.55 && localT < 2.85 ? Math.sin(((localT - 2.55) / 0.3) * Math.PI) : 0;
      const pressOffsetY = pressWindow * 4;
      const depthShadow = Math.max(0, 4 - pressOffsetY);
      const cx = subX + subPillW / 2;
      const cy = ySub + ctaH / 2;

      ctx.save();
      ctx.globalAlpha *= clamp01(slideSub * 1.4);
      ctx.translate(cx, cy);

      // Base 3D fija
      ctx.fillStyle = subscribed ? '#18181b' : '#991b1b';
      drawRoundedRect(ctx, -subPillW / 2, -ctaH / 2 + 4, subPillW, ctaH, ctaH / 2);
      ctx.fill();

      // Botón superior que se hunde al presionar
      ctx.translate(0, 4 - depthShadow - 4);
      ctx.fillStyle = subscribed ? '#3f3f46' : '#ef4444';
      drawRoundedRect(ctx, -subPillW / 2, -ctaH / 2, subPillW, ctaH, ctaH / 2);
      ctx.fill();

      let tx = -subPillW / 2 + padX;
      if (subscribed) {
        ctx.save();
        ctx.translate(tx + smallIcon * 0.35, 0);
        drawCheckIcon(ctx, smallIcon * 0.7, '#4ade80');
        ctx.restore();
        tx += smallIcon * 0.75 + 6;
      }

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(subText, tx, 1);
      ctx.restore();
    }

    ctx.restore();
  }

  global.DBVideoCTA = {
    CTA_DURATION,
    FIRST_TRIGGER_SEC,
    getActiveLocalTime,
    drawAnimatedCTA,
  };
})(window);
