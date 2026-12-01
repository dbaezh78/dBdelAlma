import React, { useState } from 'react';
import {
  Plus,
  Search,
  Music,
  Trash2,
  Clock,
  FileText,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import type { Song, SongStatus } from '../types';
import { normalizeForSearch } from '../utils/sunoInterpreter';

interface SongSidebarProps {
  songs: Song[];
  selectedSongId: string | null;
  onSelectSong: (song: Song) => void;
  onNewSong: () => void;
  onDeleteSong: (songId: string) => void;
  loading: boolean;
}

const STATUS_BADGE: Record<
  SongStatus,
  { label: string; className: string; icon: React.ReactNode }
> = {
  borrador: {
    label: 'Borrador',
    className: 'bg-stone-100 text-stone-700 border-stone-200',
    icon: <FileText className="w-3 h-3" />,
  },
  en_suno: {
    label: 'En Suno',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: <Sparkles className="w-3 h-3" />,
  },
  finalizada: {
    label: 'Finalizada',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    icon: <CheckCircle2 className="w-3 h-3" />,
  },
};

export const SongSidebar: React.FC<SongSidebarProps> = ({
  songs,
  selectedSongId,
  onSelectSong,
  onNewSong,
  onDeleteSong,
  loading,
}) => {
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredSongs = songs.filter((song) => {
    if (!search.trim()) return true;
    const q = normalizeForSearch(search);
    return (
      normalizeForSearch(song.title).includes(q) ||
      normalizeForSearch(song.stylePrompt).includes(q) ||
      normalizeForSearch(song.lyrics).includes(q)
    );
  });

  const formatDate = (song: Song) => {
    if (!song.updatedAt) return 'Reciente';
    try {
      const date = song.updatedAt.toDate();
      return date.toLocaleDateString('es-DO', {
        day: 'numeric',
        month: 'short',
      });
    } catch {
      return 'Reciente';
    }
  };

  return (
    <aside className="flex flex-col h-full bg-white border-r border-stone-200/90">
      <div className="p-4 border-b border-stone-200/80 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-stone-900">Mis Canciones</h2>
            <p className="text-[11px] text-stone-500">
              {songs.length} {songs.length === 1 ? 'canción guardada' : 'canciones guardadas'}
            </p>
          </div>
          <button
            onClick={onNewSong}
            className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-xs transition flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Nueva
          </button>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar canción o letra..."
            className="w-full pl-8 pr-3 py-2 text-xs bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
        {loading ? (
          <div className="p-4 text-center text-xs text-stone-400">Cargando canciones...</div>
        ) : filteredSongs.length === 0 ? (
          <div className="p-6 text-center space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-stone-100 text-stone-400 flex items-center justify-center mx-auto">
              <Music className="w-5 h-5" />
            </div>
            <p className="text-xs font-semibold text-stone-600">
              {songs.length === 0 ? 'Aún no hay canciones' : 'Sin resultados'}
            </p>
            <p className="text-[11px] text-stone-400 leading-relaxed">
              {songs.length === 0
                ? 'Empieza a escribir en el editor y haz clic en Guardar para verla aquí.'
                : 'Prueba con otra palabra.'}
            </p>
          </div>
        ) : (
          filteredSongs.map((song) => {
            const isSelected = song.id === selectedSongId;
            const status = STATUS_BADGE[song.status] ?? STATUS_BADGE.borrador;

            return (
              <div
                key={song.id}
                onClick={() => onSelectSong(song)}
                className={`group rounded-2xl p-3 border transition cursor-pointer ${
                  isSelected
                    ? 'bg-amber-50/70 border-amber-300 shadow-xs'
                    : 'bg-white border-transparent hover:bg-stone-50 hover:border-stone-200/80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3
                    className={`text-sm font-semibold line-clamp-1 ${
                      isSelected ? 'text-amber-950' : 'text-stone-800'
                    }`}
                  >
                    {song.title || 'Sin título'}
                  </h3>
                  {confirmDeleteId === song.id ? (
                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => {
                          onDeleteSong(song.id);
                          setConfirmDeleteId(null);
                        }}
                        className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                      >
                        Borrar
                      </button>
                      <button
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-stone-200 text-stone-700 hover:bg-stone-300 cursor-pointer"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDeleteId(song.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                      title="Eliminar canción"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {song.stylePrompt && (
                  <p className="text-[11px] text-stone-500 line-clamp-1 mt-1 font-mono">
                    {song.stylePrompt}
                  </p>
                )}

                <div className="flex items-center justify-between mt-2.5 gap-2">
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${status.className}`}
                  >
                    {status.icon}
                    {status.label}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] text-stone-400">
                    <Clock className="w-3 h-3" />
                    {formatDate(song)}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
