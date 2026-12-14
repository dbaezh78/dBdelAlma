import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Eraser,
  Film,
  Image as ImageIcon,
  Maximize2,
  Mic2,
  Minimize2,
  Music,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Timer,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { LyricTimestampLine } from '../types';
import {
  applyImportedTimestamps,
  exportToLrc,
  exportToSrt,
  findActiveKaraokeLine,
  formatClockTime,
  formatLrcTimestamp,
  parseLrcOrSrt,
  reconcileTimestampsWithLyrics,
} from '../utils/lrcSync';
import {
  loadLocalKaraokeMedia,
  saveKaraokeHandoffForVideoGenerator,
  saveLocalKaraokeMedia,
} from '../services/karaokeStorageService';

interface KaraokeSyncPanelProps {
  songKey: string;
  songTitle: string;
  lyrics: string;
  lyricsTimestamps: LyricTimestampLine[];
  isReadOnlyForeignSong?: boolean;
  onUpdateSyncedLyrics: (nextTimestamps: LyricTimestampLine[], nextLrc: string) => void;
}

export const KaraokeSyncPanel: React.FC<KaraokeSyncPanelProps> = ({
  songKey,
  songTitle,
  lyrics,
  lyricsTimestamps,
  isReadOnlyForeignSong = false,
  onUpdateSyncedLyrics,
}) => {
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioFileName, setAudioFileName] = useState('');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  const [coverBlob, setCoverBlob] = useState<Blob | null>(null);
  const [coverFileName, setCoverFileName] = useState('');
  const [coverUrl, setCoverUrl] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<0.75 | 1>(1);
  const [volume, setVolume] = useState(0.9);
  const [muted, setMuted] = useState(false);

  const [cursorIndex, setCursorIndex] = useState(0);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [sendingToVideo, setSendingToVideo] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    tone: 'success' | 'info' | 'error';
  } | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);
  const coverFileInputRef = useRef<HTMLInputElement | null>(null);
  const lrcFileInputRef = useRef<HTMLInputElement | null>(null);
  const rowRefs = useRef<Record<number, HTMLDivElement | null>>({});

  // Reconciliar líneas limpias de la letra actual con los timestamps guardados
  const lines = useMemo(
    () => reconcileTimestampsWithLyrics(lyrics, lyricsTimestamps),
    [lyrics, lyricsTimestamps]
  );

  const syncedCount = useMemo(
    () => lines.filter((l) => typeof l.timeSec === 'number').length,
    [lines]
  );

  // Mantener el cursor dentro de límites válidos
  useEffect(() => {
    if (lines.length === 0) {
      setCursorIndex(0);
    } else if (cursorIndex >= lines.length) {
      setCursorIndex(lines.length - 1);
    }
  }, [lines.length, cursorIndex]);

  // Auto-limpiar mensajes temporales
  useEffect(() => {
    if (!statusNotice) return;
    const t = window.setTimeout(() => setStatusNotice(null), 5500);
    return () => window.clearTimeout(t);
  }, [statusNotice]);

  // Cargar audio y portada locales desde IndexedDB cuando cambia la canción
  useEffect(() => {
    let active = true;
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);

    void loadLocalKaraokeMedia(songKey).then((rec) => {
      if (!active) return;
      if (rec?.audioBlob) {
        setAudioBlob(rec.audioBlob);
        setAudioFileName(rec.audioFileName || 'audio.mp3');
      } else {
        setAudioBlob(null);
        setAudioFileName('');
      }
      if (rec?.coverBlob) {
        setCoverBlob(rec.coverBlob);
        setCoverFileName(rec.coverFileName || 'portada.jpg');
      } else {
        setCoverBlob(null);
        setCoverFileName('');
      }
      // Si la canción en Firestore aún no tenía timestamps pero IndexedDB local sí, hidratarlos
      if (
        !isReadOnlyForeignSong &&
        lyricsTimestamps.length === 0 &&
        rec?.lyricsTimestamps &&
        rec.lyricsTimestamps.length > 0
      ) {
        const reconciled = reconcileTimestampsWithLyrics(lyrics, rec.lyricsTimestamps);
        const lrc = exportToLrc(songTitle, reconciled);
        onUpdateSyncedLyrics(reconciled, lrc);
      }
    });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [songKey]);

  // Crear y revocar ObjectURL para audio
  useEffect(() => {
    if (!audioBlob) {
      setAudioUrl(null);
      return;
    }
    const url = URL.createObjectURL(audioBlob);
    setAudioUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [audioBlob]);

  // Crear y revocar ObjectURL para portada
  useEffect(() => {
    if (!coverBlob) {
      setCoverUrl(null);
      return;
    }
    const url = URL.createObjectURL(coverBlob);
    setCoverUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [coverBlob]);

  // Aplicar velocidad y volumen al elemento <audio>
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.playbackRate = playbackRate;
  }, [playbackRate, audioUrl]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = muted ? 0 : volume;
  }, [volume, muted, audioUrl]);

  // Actualización fluida (~60fps) de currentTime mientras suena el audio para efecto karaoke progresivo
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const tick = () => {
      const el = audioRef.current;
      if (el) {
        setCurrentTime(el.currentTime);
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const commitTimestamps = useCallback(
    (nextLines: LyricTimestampLine[]) => {
      if (isReadOnlyForeignSong) return;
      const lrc = exportToLrc(songTitle, nextLines);
      onUpdateSyncedLyrics(nextLines, lrc);
      void saveLocalKaraokeMedia({
        songKey,
        audioBlob,
        audioFileName,
        coverBlob,
        coverFileName,
        lyricsTimestamps: nextLines,
        syncedLyricsLrc: lrc,
        updatedAt: Date.now(),
      }).catch(() => {});
    },
    [
      audioBlob,
      audioFileName,
      coverBlob,
      coverFileName,
      isReadOnlyForeignSong,
      onUpdateSyncedLyrics,
      songKey,
      songTitle,
    ]
  );

  const handleUploadAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAudioBlob(file);
    setAudioFileName(file.name);
    setCurrentTime(0);
    setIsPlaying(false);
    try {
      await saveLocalKaraokeMedia({
        songKey,
        audioBlob: file,
        audioFileName: file.name,
        coverBlob,
        coverFileName,
        lyricsTimestamps: lines,
        syncedLyricsLrc: exportToLrc(songTitle, lines),
        updatedAt: Date.now(),
      });
      setStatusNotice({
        text: `Audio "${file.name}" vinculado localmente en este navegador (sin saturar Firestore).`,
        tone: 'success',
      });
    } catch (err) {
      setStatusNotice({
        text: `Audio cargado en memoria (aviso IndexedDB: ${
          err instanceof Error ? err.message : String(err)
        }).`,
        tone: 'info',
      });
    } finally {
      if (audioFileInputRef.current) audioFileInputRef.current.value = '';
    }
  };

  const handleRemoveAudio = async () => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlaying(false);
    setAudioBlob(null);
    setAudioFileName('');
    setCurrentTime(0);
    setDuration(0);
    await saveLocalKaraokeMedia({
      songKey,
      audioBlob: null,
      audioFileName: '',
      coverBlob,
      coverFileName,
      lyricsTimestamps: lines,
      syncedLyricsLrc: exportToLrc(songTitle, lines),
      updatedAt: Date.now(),
    }).catch(() => {});
    setStatusNotice({ text: 'Audio desvinculado de esta canción.', tone: 'info' });
  };

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCoverBlob(file);
    setCoverFileName(file.name);
    await saveLocalKaraokeMedia({
      songKey,
      audioBlob,
      audioFileName,
      coverBlob: file,
      coverFileName: file.name,
      lyricsTimestamps: lines,
      syncedLyricsLrc: exportToLrc(songTitle, lines),
      updatedAt: Date.now(),
    }).catch(() => {});
    setStatusNotice({
      text: `Portada "${file.name}" lista para el fondo del Modo Karaoke.`,
      tone: 'success',
    });
    if (coverFileInputRef.current) coverFileInputRef.current.value = '';
  };

  const togglePlayPause = useCallback(async () => {
    const el = audioRef.current;
    if (!el || !audioUrl) {
      setStatusNotice({
        text: 'Primero adjunta un archivo de audio (.mp3, .wav o .m4a) para reproducir.',
        tone: 'info',
      });
      return;
    }
    if (el.paused) {
      try {
        await el.play();
        setIsPlaying(true);
      } catch {
        setStatusNotice({
          text: 'El navegador bloqueó la reproducción automática; pulsa Play nuevamente.',
          tone: 'error',
        });
      }
    } else {
      el.pause();
      setIsPlaying(false);
    }
  }, [audioUrl]);

  const seekTo = useCallback(
    (targetSec: number) => {
      const el = audioRef.current;
      const clamped = Math.max(0, Math.min(duration || targetSec, targetSec));
      if (el) {
        el.currentTime = clamped;
      }
      setCurrentTime(clamped);
    },
    [duration]
  );

  // Marcar línea actual en 1 clic (o Espacio / Enter)
  const handleMarkCurrentLine = useCallback(() => {
    if (isReadOnlyForeignSong || lines.length === 0) return;
    const el = audioRef.current;
    const stampSec = Math.round((el ? el.currentTime : currentTime) * 100) / 100;
    const next = lines.map((line, idx) =>
      idx === cursorIndex ? { ...line, timeSec: stampSec } : line
    );
    commitTimestamps(next);
    const nextIdx = Math.min(lines.length - 1, cursorIndex + 1);
    setCursorIndex(nextIdx);
    const rowEl = rowRefs.current[nextIdx];
    if (rowEl) {
      rowEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [commitTimestamps, currentTime, cursorIndex, isReadOnlyForeignSong, lines]);

  // Atajo Espacio / Enter para marcar línea rápidamente mientras está en la pestaña Karaoke
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (fullscreenOpen) {
        if (e.key === 'Escape') {
          setFullscreenOpen(false);
        } else if (e.code === 'Space') {
          e.preventDefault();
          void togglePlayPause();
        }
        return;
      }

      if (isReadOnlyForeignSong || lines.length === 0 || !audioUrl) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName || '';
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        tag === 'BUTTON' ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        handleMarkCurrentLine();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    audioUrl,
    fullscreenOpen,
    handleMarkCurrentLine,
    isReadOnlyForeignSong,
    lines.length,
    togglePlayPause,
  ]);

  const handleAdjustLineTime = (idx: number, deltaSec: number) => {
    if (isReadOnlyForeignSong) return;
    const next = lines.map((line, i) => {
      if (i !== idx) return line;
      const base = typeof line.timeSec === 'number' ? line.timeSec : currentTime;
      const adjusted = Math.max(0, Math.round((base + deltaSec) * 100) / 100);
      return { ...line, timeSec: adjusted };
    });
    commitTimestamps(next);
  };

  const handleClearSingleLine = (idx: number) => {
    if (isReadOnlyForeignSong) return;
    const next = lines.map((line, i) => (i === idx ? { ...line, timeSec: null } : line));
    commitTimestamps(next);
  };

  const handleClearFromCursor = () => {
    if (isReadOnlyForeignSong) return;
    const next = lines.map((line, i) => (i >= cursorIndex ? { ...line, timeSec: null } : line));
    commitTimestamps(next);
    setStatusNotice({
      text: `Se limpiaron las marcas desde la línea ${cursorIndex + 1} en adelante.`,
      tone: 'info',
    });
  };

  const handleClearAllMarks = () => {
    if (isReadOnlyForeignSong || syncedCount === 0) return;
    if (!window.confirm('¿Limpiar todos los tiempos marcados de esta canción?')) return;
    const next = lines.map((line) => ({ ...line, timeSec: null }));
    commitTimestamps(next);
    setCursorIndex(0);
    setStatusNotice({ text: 'Se limpiaron todas las marcas de tiempo.', tone: 'info' });
  };

  const handleImportLrcOrSrt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const imported = parseLrcOrSrt(raw);
      if (imported.length === 0) {
        setStatusNotice({
          text: 'No se encontraron marcas de tiempo válidas en el archivo (.LRC o .SRT).',
          tone: 'error',
        });
        return;
      }
      const merged = applyImportedTimestamps(lines, imported);
      commitTimestamps(merged);
      setStatusNotice({
        text: `Se importaron ${imported.length} marcas de tiempo desde "${file.name}".`,
        tone: 'success',
      });
    } catch (err) {
      setStatusNotice({
        text: `No se pudo leer el archivo: ${err instanceof Error ? err.message : String(err)}`,
        tone: 'error',
      });
    } finally {
      if (lrcFileInputRef.current) lrcFileInputRef.current.value = '';
    }
  };

  const triggerDownloadText = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      if (a.parentNode) document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1500);
  };

  const safeBaseFilename = (songTitle || 'cancion_dBdelAlma')
    .replace(/[\\/:*?"<>|]/g, '')
    .trim()
    .replace(/\s+/g, '_');

  const handleExportLrc = () => {
    if (syncedCount === 0) {
      setStatusNotice({
        text: 'Marca al menos una línea antes de exportar el archivo .LRC.',
        tone: 'info',
      });
      return;
    }
    const content = exportToLrc(songTitle, lines);
    triggerDownloadText(content, `${safeBaseFilename}.lrc`, 'text/plain');
    setStatusNotice({
      text: `Archivo "${safeBaseFilename}.lrc" descargado (${syncedCount} líneas).`,
      tone: 'success',
    });
  };

  const handleExportSrt = () => {
    if (syncedCount === 0) {
      setStatusNotice({
        text: 'Marca al menos una línea antes de exportar el archivo .SRT.',
        tone: 'info',
      });
      return;
    }
    const content = exportToSrt(lines, duration);
    triggerDownloadText(content, `${safeBaseFilename}.srt`, 'application/x-subrip');
    setStatusNotice({
      text: `Subtítulos "${safeBaseFilename}.srt" descargados (${syncedCount} líneas).`,
      tone: 'success',
    });
  };

  const handleSendToVideoGenerator = async () => {
    setSendingToVideo(true);
    try {
      const lrc = exportToLrc(songTitle, lines);
      await saveKaraokeHandoffForVideoGenerator({
        songTitle: songTitle || 'Mi Canción del Alma',
        audioBlob,
        audioFileName,
        coverBlob,
        coverFileName,
        lyricsTimestamps: lines,
        syncedLyricsLrc: lrc,
      });
      window.open('./modulo/index.html?fromKaraoke=1', '_blank', 'noopener');
      setStatusNotice({
        text: 'Audio y letra sincronizada enviados al Generador de Videos (se abrió en una pestaña nueva).',
        tone: 'success',
      });
    } catch (err) {
      setStatusNotice({
        text: `No se pudo enviar al Generador de Videos: ${
          err instanceof Error ? err.message : String(err)
        }`,
        tone: 'error',
      });
    } finally {
      setSendingToVideo(false);
    }
  };

  const karaokeState = useMemo(
    () => findActiveKaraokeLine(lines, currentTime, duration),
    [lines, currentTime, duration]
  );

  // Abrir / cerrar pantalla completa del navegador de forma opcional
  const handleToggleFullscreen = () => {
    setFullscreenOpen((prev) => {
      const next = !prev;
      if (!next && document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
      return next;
    });
  };

  return (
    <div className="p-4 sm:p-5 space-y-4">
      {/* Elemento HTML5 Audio oculto pero persistente entre vista normal y pantalla completa */}
      <audio
        ref={audioRef}
        src={audioUrl || undefined}
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          setDuration(Number.isFinite(el.duration) ? el.duration : 0);
          el.playbackRate = playbackRate;
          el.volume = muted ? 0 : volume;
        }}
        onTimeUpdate={(e) => {
          if (!isPlaying) setCurrentTime(e.currentTarget.currentTime);
        }}
        onEnded={() => setIsPlaying(false)}
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
      />

      {/* 1. Tarjeta del Reproductor y Vinculación de Audio */}
      <div className="rounded-2xl border border-stone-200 bg-stone-50/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <Music className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-stone-900 truncate">
                {audioFileName || 'Sin audio vinculado todavía'}
              </p>
              <p className="text-[11px] text-stone-500">
                {audioBlob
                  ? `${(audioBlob.size / (1024 * 1024)).toFixed(2)} MB • Guardado en IndexedDB local`
                  : 'Adjunta tu pista MP3, WAV o M4A desde tu PC para sincronizar y cantar en karaoke'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <label className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs transition flex items-center gap-1.5 cursor-pointer">
              <input
                ref={audioFileInputRef}
                type="file"
                accept=".mp3,.wav,.m4a,.ogg,audio/*"
                onChange={handleUploadAudio}
                className="hidden"
              />
              <Upload className="w-3.5 h-3.5" />
              {audioBlob ? 'Cambiar audio' : 'Adjuntar Audio (MP3/WAV)'}
            </label>

            <label
              className="px-2.5 py-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-100 text-stone-700 text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
              title="Imagen de portada opcional para difuminar como fondo en Modo Karaoke Pantalla Completa"
            >
              <input
                ref={coverFileInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadCover}
                className="hidden"
              />
              <ImageIcon className="w-3.5 h-3.5 text-amber-600" />
              {coverFileName ? 'Portada ✓' : 'Portada (Opcional)'}
            </label>

            {audioBlob && (
              <button
                type="button"
                onClick={handleRemoveAudio}
                className="p-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                title="Quitar audio local de esta canción"
                aria-label="Quitar audio"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Controles del reproductor */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => seekTo(currentTime - 5)}
              disabled={!audioUrl}
              className="p-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-100 disabled:opacity-40 text-stone-700 transition cursor-pointer"
              title="Retroceder 5 segundos"
              aria-label="Retroceder 5 segundos"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void togglePlayPause()}
              disabled={!audioUrl}
              className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              {isPlaying ? 'Pausa' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => seekTo(currentTime + 5)}
              disabled={!audioUrl}
              className="p-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-100 disabled:opacity-40 text-stone-700 transition cursor-pointer"
              title="Adelantar 5 segundos"
              aria-label="Adelantar 5 segundos"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Barra de progreso arrastrable + reloj */}
          <div className="flex-1 min-w-[180px] flex items-center gap-2.5">
            <span className="font-mono text-[11px] font-bold text-stone-700 w-10 text-right shrink-0">
              {formatClockTime(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.05}
              value={Math.min(currentTime, duration || 100)}
              disabled={!audioUrl || duration <= 0}
              onChange={(e) => seekTo(Number(e.target.value))}
              className="flex-1 accent-amber-600 cursor-pointer"
              aria-label="Progreso de reproducción"
            />
            <span className="font-mono text-[11px] text-stone-500 w-10 shrink-0">
              {formatClockTime(duration)}
            </span>
          </div>

          {/* Velocidad 0.75x / 1x */}
          <div className="inline-flex rounded-xl border border-stone-200 bg-white p-0.5 shrink-0">
            {([0.75, 1] as const).map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => setPlaybackRate(rate)}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold font-mono transition cursor-pointer ${
                  playbackRate === rate
                    ? 'bg-amber-100 text-amber-950'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
                title={`Velocidad ${rate}x`}
              >
                {rate}x
              </button>
            ))}
          </div>

          {/* Volumen de música */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="p-1.5 rounded-lg hover:bg-stone-200/70 text-stone-600 cursor-pointer"
              title={muted ? 'Activar sonido' : 'Silenciar'}
              aria-label={muted ? 'Activar sonido' : 'Silenciar'}
            >
              {muted || volume === 0 ? (
                <VolumeX className="w-4 h-4 text-rose-500" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={muted ? 0 : volume}
              onChange={(e) => {
                setMuted(false);
                setVolume(Number(e.target.value));
              }}
              className="w-20 accent-amber-600 cursor-pointer"
              aria-label="Volumen de música"
            />
          </div>
        </div>
      </div>

      {/* 2. Barra de Acción Rápida: Marcar línea + Karaoke Pantalla Completa + LRC/SRT + Video */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {!isReadOnlyForeignSong && (
            <button
              type="button"
              onClick={handleMarkCurrentLine}
              disabled={lines.length === 0}
              className="px-4 py-2.5 rounded-2xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white text-xs sm:text-sm font-extrabold shadow-sm transition flex items-center gap-2 cursor-pointer"
              title="Asigna el tiempo actual del audio a la línea seleccionada y avanza a la siguiente (atajo: Espacio o Enter)"
            >
              <Timer className="w-4 h-4" />
              <span>Marcar línea actual</span>
              <span className="hidden sm:inline px-1.5 py-0.5 rounded-md bg-white/20 text-[10px] font-mono">
                Espacio / Enter
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleFullscreen}
            disabled={lines.length === 0}
            className="px-4 py-2.5 rounded-2xl bg-stone-900 hover:bg-stone-800 disabled:opacity-40 text-amber-300 text-xs sm:text-sm font-extrabold shadow-sm transition flex items-center gap-2 cursor-pointer"
          >
            <Mic2 className="w-4 h-4" />
            <span>Modo Karaoke Pantalla Completa</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!isReadOnlyForeignSong && (
            <label className="px-2.5 py-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-100 text-stone-700 text-[11px] font-semibold flex items-center gap-1 cursor-pointer">
              <input
                ref={lrcFileInputRef}
                type="file"
                accept=".lrc,.srt,.txt,text/plain"
                onChange={handleImportLrcOrSrt}
                className="hidden"
              />
              <Upload className="w-3.5 h-3.5 text-amber-600" />
              Importar .LRC/.SRT
            </label>
          )}

          <button
            type="button"
            onClick={handleExportLrc}
            disabled={syncedCount === 0}
            className="px-2.5 py-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-100 disabled:opacity-40 text-stone-700 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" />
            .LRC
          </button>

          <button
            type="button"
            onClick={handleExportSrt}
            disabled={syncedCount === 0}
            className="px-2.5 py-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-100 disabled:opacity-40 text-stone-700 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-sky-600" />
            .SRT
          </button>

          <button
            type="button"
            onClick={() => void handleSendToVideoGenerator()}
            disabled={sendingToVideo || (!audioBlob && syncedCount === 0)}
            className="px-2.5 py-1.5 rounded-xl border border-sky-300 bg-sky-50 hover:bg-sky-100 disabled:opacity-40 text-sky-900 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            title="Envía el audio y la letra sincronizada directamente al Generador de Videos"
          >
            <Film className="w-3.5 h-3.5" />
            Enviar a Videos
          </button>
        </div>
      </div>

      {statusNotice && (
        <div
          role="status"
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold border ${
            statusNotice.tone === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : statusNotice.tone === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          {statusNotice.text}
        </div>
      )}

      {/* 3. Lista Sincronizable Línea por Línea */}
      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden">
        <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-stone-800">
              Líneas cantables ({syncedCount} / {lines.length} sincronizadas)
            </span>
            <span className="text-[11px] text-stone-500">
              Las etiquetas <code className="font-mono">[...]</code> de Suno se ignoran automáticamente.
            </span>
          </div>

          {!isReadOnlyForeignSong && syncedCount > 0 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleClearFromCursor}
                className="px-2 py-1 rounded-lg border border-stone-200 bg-white hover:bg-amber-50 text-stone-600 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                title="Limpia las marcas desde la línea seleccionada hacia abajo para repetir un tramo"
              >
                <Eraser className="w-3 h-3" />
                Limpiar desde aquí
              </button>
              <button
                type="button"
                onClick={handleClearAllMarks}
                className="px-2 py-1 rounded-lg border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold cursor-pointer"
              >
                Limpiar todo
              </button>
            </div>
          )}
        </div>

        {lines.length === 0 ? (
          <div className="p-8 text-center text-xs text-stone-500">
            Escribe primero la letra en <strong>Por secciones</strong> o{' '}
            <strong>Canción completa</strong> para sincronizarla con tu audio.
          </div>
        ) : (
          <div className="max-h-[420px] overflow-y-auto divide-y divide-stone-100">
            {lines.map((line, idx) => {
              const isCursor = idx === cursorIndex;
              const isLivePlayingLine = isPlaying && karaokeState.activeIndex === idx;
              const hasTime = typeof line.timeSec === 'number';
              return (
                <div
                  key={`${idx}-${line.text.slice(0, 24)}`}
                  ref={(el) => {
                    rowRefs.current[idx] = el;
                  }}
                  onClick={() => setCursorIndex(idx)}
                  className={`px-3.5 py-2 flex flex-wrap sm:flex-nowrap items-center gap-2.5 cursor-pointer transition ${
                    isLivePlayingLine
                      ? 'bg-amber-100/80 border-l-4 border-l-amber-500'
                      : isCursor
                      ? 'bg-amber-50/70 border-l-4 border-l-amber-400'
                      : 'hover:bg-stone-50'
                  }`}
                >
                  <span className="w-6 text-[10px] font-mono text-stone-400 text-right shrink-0">
                    {idx + 1}
                  </span>

                  <span
                    className={`px-2 py-0.5 rounded-lg font-mono text-[11px] font-bold shrink-0 ${
                      hasTime
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-stone-100 text-stone-400 border border-stone-200'
                    }`}
                  >
                    {hasTime ? formatLrcTimestamp(line.timeSec ?? 0) : '[--:--.--]'}
                  </span>

                  <p className="lyric-editor-canvas flex-1 min-w-0 text-stone-900 leading-snug">
                    {line.text}
                  </p>

                  <div
                    className="flex items-center gap-1 shrink-0 ml-auto"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {hasTime && audioUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          seekTo(line.timeSec ?? 0);
                          if (audioRef.current?.paused) {
                            void togglePlayPause();
                          }
                        }}
                        className="p-1 rounded-lg border border-stone-200 bg-white hover:bg-amber-50 text-stone-600 cursor-pointer"
                        title="Saltar audio a esta línea"
                        aria-label="Saltar audio a esta línea"
                      >
                        <Play className="w-3 h-3 fill-current" />
                      </button>
                    )}

                    {!isReadOnlyForeignSong && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleAdjustLineTime(idx, -0.2)}
                          disabled={!hasTime}
                          className="px-1.5 py-0.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 disabled:opacity-35 font-mono text-[10px] font-bold text-stone-600 cursor-pointer"
                          title="Adelantar tiempo -0.2s"
                        >
                          -0.2s
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdjustLineTime(idx, 0.2)}
                          disabled={!hasTime}
                          className="px-1.5 py-0.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 disabled:opacity-35 font-mono text-[10px] font-bold text-stone-600 cursor-pointer"
                          title="Retrasar tiempo +0.2s"
                        >
                          +0.2s
                        </button>
                        {hasTime && (
                          <button
                            type="button"
                            onClick={() => handleClearSingleLine(idx)}
                            className="p-1 rounded-lg border border-stone-200 bg-white hover:bg-rose-50 text-stone-400 hover:text-rose-600 cursor-pointer"
                            title="Quitar marca de esta línea"
                            aria-label="Quitar marca"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. PANTALLA COMPLETA: MODO KARAOKE EN VIVO */}
      {fullscreenOpen && (
        <div className="fixed inset-0 z-50 bg-stone-950 text-white flex flex-col overflow-hidden">
          {/* Fondo de portada difuminada o gradiente estudio oscuro */}
          {coverUrl ? (
            <div
              className="absolute inset-0 bg-cover bg-center scale-110 blur-2xl opacity-35 pointer-events-none"
              style={{ backgroundImage: `url(${coverUrl})` }}
            />
          ) : null}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at 50% 42%, rgba(245, 158, 11, 0.16) 0%, rgba(12, 10, 9, 0.86) 55%, rgba(6, 5, 5, 0.97) 100%)',
            }}
          />

          {/* Barra superior Karaoke */}
          <div className="relative z-10 px-6 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-black/30 backdrop-blur-md">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center shrink-0">
                <Mic2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold tracking-tight truncate">
                  {songTitle || 'Modo Karaoke — dB del Alma'}
                </h2>
                <p className="text-[11px] text-amber-200/80">
                  {karaokeState.mode === 'synced'
                    ? `✨ Sincronizado LRC (${syncedCount} líneas marcadas)`
                    : '⏩ Auto-Scroll continuo sincronizado con la duración del audio'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!document.fullscreenElement) {
                    void document.documentElement.requestFullscreen?.().catch(() => {});
                  } else {
                    void document.exitFullscreen?.().catch(() => {});
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                title="Pantalla completa del navegador"
              >
                {document.fullscreenElement ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">Pantalla</span>
              </button>
              <button
                type="button"
                onClick={handleToggleFullscreen}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-rose-600/80 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
                Salir
              </button>
            </div>
          </div>

          {/* Escenario central de letras Karaoke */}
          <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 sm:px-12 text-center select-none overflow-hidden">
            {lines.length === 0 ? (
              <p className="text-stone-400 text-sm">No hay líneas de letra para mostrar.</p>
            ) : (
              <div className="w-full max-w-4xl space-y-6">
                {/* Línea anterior (arriba) */}
                <div className="min-h-[2.2rem] flex items-center justify-center">
                  {karaokeState.activeIndex > 0 && (
                    <p
                      className="text-lg sm:text-2xl text-white/35 transition-all duration-300"
                      style={{ fontFamily: 'var(--lyric-font-family)' }}
                    >
                      {lines[karaokeState.activeIndex - 1]?.text}
                    </p>
                  )}
                </div>

                {/* Línea actual cantada: iluminada, agrandada y con barrido dorado progresivo */}
                <div className="min-h-[4.5rem] flex items-center justify-center py-2">
                  {karaokeState.activeIndex >= 0 ? (
                    <p
                      className="text-3xl sm:text-5xl font-extrabold leading-tight transition-transform duration-300 scale-[1.03]"
                      style={{
                        fontFamily: 'var(--lyric-font-family)',
                        backgroundImage: `linear-gradient(90deg, #fde047 0%, #f59e0b ${Math.round(
                          karaokeState.lineProgress * 100
                        )}%, rgba(255, 255, 255, 0.92) ${Math.min(
                          100,
                          Math.round(karaokeState.lineProgress * 100) + 12
                        )}%, rgba(255, 255, 255, 0.55) 100%)`,
                        WebkitBackgroundClip: 'text',
                        backgroundClip: 'text',
                        color: 'transparent',
                        filter: 'drop-shadow(0 0 22px rgba(245, 184, 65, 0.45))',
                      }}
                    >
                      {lines[karaokeState.activeIndex]?.text}
                    </p>
                  ) : (
                    <p className="text-xl sm:text-2xl font-bold text-amber-300/80 animate-pulse">
                      ♪ Introducción musical... Prepárate para cantar ♪
                    </p>
                  )}
                </div>

                {/* Próximas 3 líneas abajo para lectura anticipada */}
                <div className="space-y-3 pt-2">
                  {[1, 2, 3].map((offset) => {
                    const nextIdx =
                      karaokeState.activeIndex < 0 ? offset - 1 : karaokeState.activeIndex + offset;
                    const upcoming = lines[nextIdx];
                    if (!upcoming) return null;
                    const opacityClass =
                      offset === 1
                        ? 'text-white/75 text-xl sm:text-2xl'
                        : offset === 2
                        ? 'text-white/45 text-lg sm:text-xl'
                        : 'text-white/25 text-base sm:text-lg';
                    return (
                      <p
                        key={nextIdx}
                        className={`${opacityClass} transition-all duration-300`}
                        style={{ fontFamily: 'var(--lyric-font-family)' }}
                      >
                        {upcoming.text}
                      </p>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Barra inferior de transporte en Pantalla Completa */}
          <div className="relative z-10 px-6 py-4 border-t border-white/10 bg-black/45 backdrop-blur-md">
            <div className="max-w-4xl mx-auto flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => seekTo(currentTime - 5)}
                  disabled={!audioUrl}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white cursor-pointer"
                  title="Retroceder 5s"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void togglePlayPause()}
                  disabled={!audioUrl}
                  className="px-5 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-stone-950 font-extrabold text-sm flex items-center gap-2 cursor-pointer"
                >
                  {isPlaying ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4 fill-current" />
                  )}
                  {isPlaying ? 'Pausa' : 'Cantar / Play'}
                </button>
                <button
                  type="button"
                  onClick={() => seekTo(currentTime + 5)}
                  disabled={!audioUrl}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white cursor-pointer"
                  title="Adelantar 5s"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 min-w-[180px] flex items-center gap-3">
                <span className="font-mono text-xs text-amber-200 w-11 text-right">
                  {formatClockTime(currentTime)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  step={0.05}
                  value={Math.min(currentTime, duration || 100)}
                  disabled={!audioUrl || duration <= 0}
                  onChange={(e) => seekTo(Number(e.target.value))}
                  className="flex-1 accent-amber-400 cursor-pointer"
                />
                <span className="font-mono text-xs text-stone-400 w-11">
                  {formatClockTime(duration)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {([0.75, 1] as const).map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setPlaybackRate(rate)}
                    className={`px-2 py-1 rounded-lg font-mono text-xs font-bold cursor-pointer ${
                      playbackRate === rate
                        ? 'bg-amber-500 text-stone-950'
                        : 'bg-white/10 text-stone-300 hover:bg-white/20'
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    setMuted(false);
                    setVolume(Number(e.target.value));
                  }}
                  className="w-20 accent-amber-400 cursor-pointer"
                  aria-label="Volumen de música"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
