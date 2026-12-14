import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Music,
  Trash2,
  Clock,
  FileText,
  Sparkles,
  CheckCircle2,
  Archive,
  User as UserIcon,
  Users,
  ListFilter,
  Pin,
  PinOff,
} from 'lucide-react';
import type { Song, SongStatus } from '../types';
import { normalizeForSearch } from '../utils/sunoInterpreter';

type OwnershipFilter = 'todas' | 'mias' | 'familia';
type StatusFilter = 'activas' | 'todos' | SongStatus;

interface SongSidebarProps {
  songs: Song[];
  selectedSongId: string | null;
  currentUserEmail: string;
  onSelectSong: (song: Song) => void;
  onNewSong: () => void;
  onOpenIdeasModal?: () => void;
  pendingIdeasCount?: number;
  onDeleteSong: (songId: string) => void;
  loading: boolean;
  isPinnedOpen?: boolean;
  onTogglePin?: () => void;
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
  archivada: {
    label: 'Archivada',
    className: 'bg-stone-200/70 text-slate-600 border-stone-300',
    icon: <Archive className="w-3 h-3" />,
  },
};

function isSameEmail(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b) return false;
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function getShortAuthorName(song: Song): string {
  const name = (song.createdByName || '').trim();
  if (name) {
    const parts = name.split(/\s+/);
    return parts.slice(0, 2).join(' ');
  }
  if (song.createdByEmail) {
    return song.createdByEmail.split('@')[0];
  }
  return 'Familia';
}

function normalizeSongStatus(status: SongStatus | undefined): SongStatus {
  if (status === 'en_suno' || status === 'finalizada' || status === 'archivada') {
    return status;
  }
  return 'borrador';
}

export const SongSidebar: React.FC<SongSidebarProps> = ({
  songs,
  selectedSongId,
  currentUserEmail,
  onSelectSong,
  onNewSong,
  onOpenIdeasModal,
  pendingIdeasCount = 0,
  onDeleteSong,
  loading,
  isPinnedOpen = true,
  onTogglePin,
}) => {
  const [search, setSearch] = useState('');
  const [ownerFilter, setOwnerFilter] = useState<OwnershipFilter>('todas');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('activas');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const counts = useMemo(() => {
    let mine = 0;
    let family = 0;
    for (const s of songs) {
      if (isSameEmail(s.createdByEmail, currentUserEmail)) {
        mine += 1;
      } else {
        family += 1;
      }
    }
    return { all: songs.length, mine, family };
  }, [songs, currentUserEmail]);

  const ownerScopedSongs = useMemo(() => {
    return songs.filter((song) => {
      const isMine = isSameEmail(song.createdByEmail, currentUserEmail);
      if (ownerFilter === 'mias' && !isMine) return false;
      if (ownerFilter === 'familia' && isMine) return false;
      return true;
    });
  }, [songs, currentUserEmail, ownerFilter]);

  const statusCounts = useMemo(() => {
    let borrador = 0;
    let en_suno = 0;
    let finalizada = 0;
    let archivada = 0;
    for (const song of ownerScopedSongs) {
      const st = normalizeSongStatus(song.status);
      if (st === 'en_suno') {
        en_suno += 1;
      } else if (st === 'finalizada') {
        finalizada += 1;
      } else if (st === 'archivada') {
        archivada += 1;
      } else {
        borrador += 1;
      }
    }
    return {
      activas: borrador + en_suno + finalizada,
      all: ownerScopedSongs.length,
      borrador,
      en_suno,
      finalizada,
      archivada,
    };
  }, [ownerScopedSongs]);

  const filteredSongs = useMemo(() => {
    const q = normalizeForSearch(search);
    return ownerScopedSongs.filter((song) => {
      const st = normalizeSongStatus(song.status);
      if (statusFilter === 'activas' && st === 'archivada') {
        return false;
      }
      if (statusFilter !== 'activas' && statusFilter !== 'todos' && st !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        normalizeForSearch(song.title).includes(q) ||
        normalizeForSearch(song.stylePrompt).includes(q) ||
        normalizeForSearch(song.lyrics).includes(q) ||
        normalizeForSearch(song.createdByName).includes(q) ||
        normalizeForSearch(song.createdByEmail).includes(q)
      );
    });
  }, [ownerScopedSongs, statusFilter, search]);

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
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-stone-900">Canciones</h2>
            <p className="text-[11px] text-stone-500">
              {songs.length} en el espacio familiar
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {onTogglePin && (
              <button
                type="button"
                onClick={onTogglePin}
                title={isPinnedOpen ? 'Ocultar panel' : 'Mostrar panel'}
                aria-label={isPinnedOpen ? 'Ocultar panel de canciones' : 'Mostrar panel de canciones'}
                className="panel-pin-btn hidden lg:inline-flex items-center justify-center w-7 h-7 rounded-xl transition cursor-pointer shrink-0"
              >
                {isPinnedOpen ? (
                  <Pin className="w-3.5 h-3.5" />
                ) : (
                  <PinOff className="w-3.5 h-3.5" />
                )}
              </button>
            )}
            <button
              onClick={onNewSong}
              className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-xs transition flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nueva
            </button>
          </div>
        </div>

        {onOpenIdeasModal && (
          <button
            type="button"
            onClick={onOpenIdeasModal}
            className="w-full px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-amber-50 hover:border-amber-300 text-stone-700 hover:text-amber-900 text-xs font-semibold transition flex items-center justify-between gap-2 cursor-pointer"
            title="Importar y gestionar tu lista de canciones por trabajar desde un archivo .TXT"
          >
            <span className="flex items-center gap-1.5 truncate">
              <FileText className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="truncate">Lista de Ideas (.TXT)</span>
            </span>
            {pendingIdeasCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold font-mono shrink-0">
                {pendingIdeasCount}
              </span>
            )}
          </button>
        )}

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar canción, letra o autor..."
            className="w-full pl-8 pr-3 py-2 text-xs bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition"
          />
        </div>

        {/* Filtro familiar: Todas / Mías / De la familia */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-stone-100 border border-stone-200/70">
          {(
            [
              { id: 'todas', label: 'Todas', count: counts.all },
              { id: 'mias', label: 'Mías', count: counts.mine },
              { id: 'familia', label: 'Familia', count: counts.family },
            ] as const
          ).map((tab) => {
            const active = ownerFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setOwnerFilter(tab.id)}
                className={`px-1.5 py-1 rounded-lg text-[10.5px] font-bold transition cursor-pointer flex items-center justify-center gap-1 ${
                  active
                    ? 'bg-white text-stone-900 shadow-2xs'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[9.5px] px-1 rounded-full ${
                    active ? 'bg-amber-100 text-amber-900' : 'bg-stone-200/70 text-stone-500'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Filtro por estado de la canción */}
        <div className="relative">
          <ListFilter className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            aria-label="Filtrar por estado de la canción"
            className="w-full pl-8 pr-3 py-1.5 text-xs font-semibold bg-stone-50 text-stone-700 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition cursor-pointer"
          >
            <option value="activas">Activas (sin archivadas) ({statusCounts.activas})</option>
            <option value="todos">Todos los estados ({statusCounts.all})</option>
            <option value="borrador">Borrador ({statusCounts.borrador})</option>
            <option value="en_suno">En Suno ({statusCounts.en_suno})</option>
            <option value="finalizada">Finalizada ({statusCounts.finalizada})</option>
            <option value="archivada">Archivada ({statusCounts.archivada})</option>
          </select>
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
              {songs.length === 0 ? 'Aún no hay canciones' : 'No hay canciones en este estado'}
            </p>
            <p className="text-[11px] text-stone-400 leading-relaxed">
              {songs.length === 0
                ? 'Empieza a escribir en el editor y haz clic en Guardar para verla aquí.'
                : statusFilter === 'activas' && statusCounts.archivada > 0 && !search.trim()
                ? `Tienes ${statusCounts.archivada} ${
                    statusCounts.archivada === 1 ? 'canción archivada' : 'canciones archivadas'
                  }. Cambia el filtro a "Archivada" o "Todos los estados" para verlas.`
                : ownerFilter === 'familia' && statusCounts.all === 0 && !search.trim()
                ? 'Aún no hay canciones de otros miembros de la familia.'
                : 'Prueba cambiando el estado, la pestaña o el texto de búsqueda.'}
            </p>
            {songs.length > 0 &&
              (statusFilter === 'activas' &&
              statusCounts.archivada > 0 &&
              ownerFilter === 'todas' &&
              !search.trim() ? (
                <button
                  type="button"
                  onClick={() => setStatusFilter('todos')}
                  className="mt-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-stone-100 hover:bg-stone-200/70 text-stone-700 border border-stone-200 transition cursor-pointer"
                >
                  Ver todos los estados
                </button>
              ) : (
                (statusFilter !== 'activas' ||
                  ownerFilter !== 'todas' ||
                  search.trim() !== '') && (
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter('activas');
                      setOwnerFilter('todas');
                      setSearch('');
                    }}
                    className="mt-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-stone-100 hover:bg-stone-200/70 text-stone-700 border border-stone-200 transition cursor-pointer"
                  >
                    Limpiar filtros
                  </button>
                )
              ))}
          </div>
        ) : (
          filteredSongs.map((song) => {
            const isSelected = song.id === selectedSongId;
            const normalizedStatus = normalizeSongStatus(song.status);
            const status = STATUS_BADGE[normalizedStatus];
            const isArchived = normalizedStatus === 'archivada';
            const isMine = isSameEmail(song.createdByEmail, currentUserEmail);
            const authorShort = getShortAuthorName(song);

            return (
              <div
                key={song.id}
                onClick={() => onSelectSong(song)}
                className={`group rounded-2xl p-3 border transition cursor-pointer ${
                  isSelected
                    ? 'bg-amber-50/70 border-amber-300 shadow-xs'
                    : isArchived
                    ? 'bg-white border-transparent hover:bg-stone-50 hover:border-stone-200/80 opacity-80 hover:opacity-100'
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
                  {isMine &&
                    (confirmDeleteId === song.id ? (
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
                    ))}
                </div>

                {/* Etiqueta de autor / propietario */}
                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                  {isMine ? (
                    <span
                      className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200/70"
                      title={`Creada por ti (${song.createdByEmail})`}
                    >
                      <UserIcon className="w-2.5 h-2.5" />
                      Mía
                    </span>
                  ) : (
                    <span
                      className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-sky-50 text-[#007fb8] border border-sky-200/80 max-w-full"
                      title={`Autor: ${song.createdByName || authorShort} (${song.createdByEmail}) — Solo lectura (puedes crear tu copia)`}
                    >
                      <Users className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">De {authorShort}</span>
                    </span>
                  )}
                </div>

                {song.stylePrompt && (
                  <p className="text-[11px] text-stone-500 line-clamp-1 mt-1.5 font-mono">
                    {song.stylePrompt}
                  </p>
                )}

                <div className="flex items-center justify-between mt-2 gap-2">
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
