import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  BookOpen,
  ChevronDown,
  LogOut,
  Music2,
  PanelLeft,
  PanelRight,
  AlertTriangle,
  Settings,
  X,
  Film,
  Pin,
} from 'lucide-react';
import { auth, googleProvider, isAllowedEmail } from './firebase';
import {
  createCustomTag,
  createSong,
  deleteCustomTag,
  deleteSong,
  subscribeToCustomTags,
  subscribeToSongs,
  updateSong,
} from './services/firestoreService';
import {
  applyPreferencesToDocument,
  getActiveLyricFontDisplayName,
  loadLocalPreferences,
  saveLocalPreferences,
  saveUserPreferencesCloud,
  subscribeToUserPreferences,
} from './services/preferencesService';
import {
  cleanAlbumName,
  DEFAULT_ALBUM_NAME,
  loadLocalSongIdeasAsync,
  loadLocalSongIdeasSync,
  saveLocalSongIdeas,
  saveSongIdeasCloud,
  subscribeToSongIdeas,
} from './services/songIdeasService';
import { migrateDraftKaraokeMedia } from './services/karaokeStorageService';
import { BUILTIN_SUNO_TAGS } from './data/sunoCatalog';
import type {
  Song,
  SongDraft,
  SongIdeaItem,
  SunoTag,
  SunoTagCategory,
  UserPreferences,
} from './types';
import { AuthGate } from './components/AuthGate';
import { SongSidebar } from './components/SongSidebar';
import { SongEditor } from './components/SongEditor';
import { SunoTagPanel } from './components/SunoTagPanel';
import { SunoGuideModal } from './components/SunoGuideModal';
import { SettingsModal } from './components/SettingsModal';
import { SongIdeasModal } from './components/SongIdeasModal';
import type { ColoredLyricsEditorHandle } from './components/ColoredLyricsEditor';

const EMPTY_DRAFT: SongDraft = {
  title: '',
  stylePrompt: '',
  styleNotes: '',
  lyrics: '',
  excludeStyles: '',
  status: 'borrador',
  sunoUrl: '',
  notes: '',
  stanzaComments: [],
  lyricsTimestamps: [],
  syncedLyricsLrc: '',
};

function songToDraft(song: Song): SongDraft {
  return {
    title: song.title,
    stylePrompt: song.stylePrompt,
    styleNotes: song.styleNotes,
    lyrics: song.lyrics,
    excludeStyles: song.excludeStyles,
    status: song.status,
    sunoUrl: song.sunoUrl,
    notes: song.notes,
    stanzaComments: song.stanzaComments ?? [],
    lyricsTimestamps: song.lyricsTimestamps ?? [],
    syncedLyricsLrc: song.syncedLyricsLrc ?? '',
  };
}

function isSongOwner(song: Song | null | undefined, userEmail: string | null | undefined): boolean {
  if (!song || !userEmail) return false;
  return song.createdByEmail.trim().toLowerCase() === userEmail.trim().toLowerCase();
}

function buildCopyTitle(originalTitle: string, user: User): string {
  const rawName = (user.displayName || user.email?.split('@')[0] || 'Usuario').trim();
  const shortName = rawName.split(/\s+/).slice(0, 2).join(' ');
  const baseTitle = (originalTitle || 'Sin título')
    .replace(/\s*\(Copia de [^)]+\)\s*$/i, '')
    .trim();
  return `${baseTitle || 'Canción'} (Copia de ${shortName})`.slice(0, 200);
}

function readPanelOpenPref(storageKey: string): boolean {
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (saved === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export default function App() {
  // Auth state
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [unauthorizedEmail, setUnauthorizedEmail] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // User Preferences (tema, tipografía y tamaño exclusivo para la letra)
  const [preferences, setPreferences] = useState<UserPreferences>(() => {
    const initial = loadLocalPreferences();
    applyPreferencesToDocument(initial);
    return initial;
  });

  // Firestore data state
  const [songs, setSongs] = useState<Song[]>([]);
  const [songsLoading, setSongsLoading] = useState(true);
  const [customTags, setCustomTags] = useState<SunoTag[]>([]);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);

  // Lista de Ideas (.TXT) por trabajar (sincronizada en Firebase + respaldo local)
  const [songIdeas, setSongIdeas] = useState<SongIdeaItem[]>([]);
  const [showIdeasModal, setShowIdeasModal] = useState(false);
  const [openDetailsSignal, setOpenDetailsSignal] = useState(0);
  const songIdeasRef = useRef<SongIdeaItem[]>([]);
  songIdeasRef.current = songIdeas;

  // Editor state
  const [selectedSongId, setSelectedSongId] = useState<string | null>(null);
  const [draft, setDraft] = useState<SongDraft>(EMPTY_DRAFT);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [saving, setSaving] = useState(false);
  const [duplicatingCopy, setDuplicatingCopy] = useState(false);

  // UI state
  const [showGuide, setShowGuide] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<'none' | 'songs' | 'tags'>('none');
  const [leftPanelOpen, setLeftPanelOpen] = useState<boolean>(() =>
    readPanelOpenPref('leftPanelOpen')
  );
  const [rightPanelOpen, setRightPanelOpen] = useState<boolean>(() =>
    readPanelOpenPref('rightPanelOpen')
  );
  const [toast, setToast] = useState<string | null>(null);
  const [prefillNewTag, setPrefillNewTag] = useState<{
    tagEn: string;
    labelEs: string;
    descriptionEs: string;
    category: SunoTagCategory;
  } | null>(null);

  const editorRef = useRef<ColoredLyricsEditorHandle | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3400);
  }, []);

  // Aplicar tema, fuente y tamaño de letra al documento en cada cambio
  useEffect(() => {
    applyPreferencesToDocument(preferences);
  }, [preferences]);

  // Recordar estado de los paneles laterales (chincheta) en localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem('leftPanelOpen', String(leftPanelOpen));
    } catch {
      // Ignorar si localStorage no está disponible
    }
  }, [leftPanelOpen]);

  useEffect(() => {
    try {
      window.localStorage.setItem('rightPanelOpen', String(rightPanelOpen));
    } catch {
      // Ignorar si localStorage no está disponible
    }
  }, [rightPanelOpen]);

  // Cerrar menú desplegable de perfil al hacer clic fuera o presionar Escape
  useEffect(() => {
    if (!profileMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileMenuOpen(false);
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [profileMenuOpen]);

  // Auth listener with email whitelist enforcement
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setAuthLoading(false);
        return;
      }

      if (!isAllowedEmail(firebaseUser.email)) {
        const blockedEmail = firebaseUser.email ?? 'Cuenta desconocida';
        setUnauthorizedEmail(blockedEmail);
        setUser(null);
        setAuthLoading(false);
        await signOut(auth).catch(() => {});
        return;
      }

      setUnauthorizedEmail(null);
      setAuthError(null);
      setUser(firebaseUser);
      setAuthLoading(false);
    });

    return () => unsub();
  }, []);

  // Cargar y sincronizar preferencias del usuario (localStorage + Firestore)
  useEffect(() => {
    if (!user?.email) return;
    const localPrefs = loadLocalPreferences(user.email);
    setPreferences(localPrefs);
    applyPreferencesToDocument(localPrefs);

    const unsubPrefs = subscribeToUserPreferences(user.uid, (cloudPrefs) => {
      const localNow = loadLocalPreferences(user.email);
      const mergedPrefs: UserPreferences = {
        ...cloudPrefs,
        customLyricFontFamily: localNow.customLyricFontFamily || '',
      };
      setPreferences(mergedPrefs);
      saveLocalPreferences(mergedPrefs, user.email);
      applyPreferencesToDocument(mergedPrefs);
    });

    return () => unsubPrefs();
  }, [user]);

  const handleChangePreferences = useCallback(
    (next: UserPreferences) => {
      setPreferences(next);
      saveLocalPreferences(next, user?.email);
      applyPreferencesToDocument(next);
      if (user?.uid && user?.email) {
        void saveUserPreferencesCloud(user.uid, user.email, next);
      }
    },
    [user]
  );

  // Subscribe to Firestore collections under dBdelAlma/workspace/*
  useEffect(() => {
    if (!user) {
      setSongs([]);
      setCustomTags([]);
      return;
    }

    setSongsLoading(true);
    setFirestoreError(null);

    const unsubSongs = subscribeToSongs(
      (loadedSongs) => {
        setSongs(loadedSongs);
        setSongsLoading(false);
        setFirestoreError(null);
      },
      (err) => {
        setSongsLoading(false);
        if (err.message.toLowerCase().includes('permission')) {
          setFirestoreError(
            'Firestore bloqueó el acceso (permission-denied). Asegúrate de copiar y publicar el archivo firestore.rules en la Consola de Firebase (proyecto db-mcloud → Firestore → Reglas).'
          );
        } else {
          setFirestoreError(`Error conectando con Firestore: ${err.message}`);
        }
      }
    );

    const unsubTags = subscribeToCustomTags(
      (loadedTags) => {
        setCustomTags(loadedTags);
      },
      () => {
        // Error already surfaced via songs listener if permission-denied
      }
    );

    return () => {
      unsubSongs();
      unsubTags();
    };
  }, [user]);

  // Cargar y sincronizar Lista de Ideas (.TXT) del usuario (localStorage/IndexedDB + Firestore)
  useEffect(() => {
    if (!user?.uid) {
      setSongIdeas([]);
      return;
    }

    let cancelled = false;
    const syncLocal = loadLocalSongIdeasSync(user.uid);
    if (syncLocal.length > 0) {
      setSongIdeas(syncLocal);
    }

    void loadLocalSongIdeasAsync(user.uid).then((asyncLocal) => {
      if (!cancelled && asyncLocal.length > 0 && songIdeasRef.current.length === 0) {
        setSongIdeas(asyncLocal);
      }
    });

    const unsubIdeas = subscribeToSongIdeas(
      user.uid,
      (cloudIdeas) => {
        if (cancelled) return;
        if (cloudIdeas === null) {
          // Primer uso en la nube: si hay ideas guardadas localmente, subirlas automáticamente
          if (songIdeasRef.current.length > 0) {
            void saveSongIdeasCloud(user.uid, songIdeasRef.current).catch(() => {});
          }
          return;
        }
        setSongIdeas(cloudIdeas);
        void saveLocalSongIdeas(user.uid, cloudIdeas);
      },
      (err) => {
        console.warn('Error sincronizando Lista de Ideas en Firestore:', err);
      }
    );

    return () => {
      cancelled = true;
      unsubIdeas();
    };
  }, [user?.uid]);

  const pendingIdeasCount = useMemo(
    () => songIdeas.filter((it) => !it.done).length,
    [songIdeas]
  );

  const handleChangeSongIdeas = useCallback(
    (nextIdeas: SongIdeaItem[]) => {
      setSongIdeas(nextIdeas);
      void saveLocalSongIdeas(user?.uid, nextIdeas);
      if (user?.uid) {
        void saveSongIdeasCloud(user.uid, nextIdeas).catch((err) => {
          console.warn('No se pudo guardar Lista de Ideas en Firestore:', err);
        });
      }
    },
    [user?.uid]
  );

  // Combine custom tags (first) + built-in Suno catalog
  const allTags = useMemo(() => [...customTags, ...BUILTIN_SUNO_TAGS], [customTags]);

  // Determinar canción seleccionada y si pertenece a otro miembro de la familia
  const selectedSong = useMemo(
    () => (selectedSongId ? songs.find((s) => s.id === selectedSongId) ?? null : null),
    [selectedSongId, songs]
  );

  const isForeignSong = useMemo(
    () => Boolean(selectedSong && user?.email && !isSongOwner(selectedSong, user.email)),
    [selectedSong, user?.email]
  );

  const activeLyricFontName = useMemo(
    () => getActiveLyricFontDisplayName(preferences),
    [preferences]
  );

  const handleSignIn = async () => {
    setAuthError(null);
    setUnauthorizedEmail(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') {
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        const currentHost = window.location.hostname;
        setAuthError(
          `El dominio "${currentHost}" no está autorizado en Firebase Auth. Ve a Consola de Firebase → db-mcloud → Authentication → Settings → Dominios autorizados y agrega "${currentHost}" (solo el dominio, sin https:// ni rutas).`
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'El navegador bloqueó la ventana emergente de Google. Permite ventanas emergentes (popups) para este sitio y vuelve a intentarlo.'
        );
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'El inicio de sesión con Google aún no está guardado/habilitado en Firebase Console. Haz clic en el botón azul "Guardar" en Authentication → Sign-in method → Google.'
        );
      } else {
        setAuthError(
          err instanceof Error ? err.message : 'No se pudo completar el inicio de sesión.'
        );
      }
    }
  };

  const handleSignOut = async () => {
    setProfileMenuOpen(false);
    await signOut(auth);
    setUnauthorizedEmail(null);
    setSelectedSongId(null);
    setDraft(EMPTY_DRAFT);
    setHasUnsavedChanges(false);
  };

  const handleSelectSong = (song: Song) => {
    if (
      hasUnsavedChanges &&
      !isForeignSong &&
      song.id !== selectedSongId &&
      !window.confirm('Tienes cambios sin guardar. ¿Quieres cambiar de canción sin guardar?')
    ) {
      return;
    }
    setSelectedSongId(song.id);
    setDraft(songToDraft(song));
    setHasUnsavedChanges(false);
    setMobilePanel('none');
  };

  const handleNewSong = () => {
    if (
      hasUnsavedChanges &&
      !isForeignSong &&
      !window.confirm('Tienes cambios sin guardar. ¿Quieres empezar una canción nueva?')
    ) {
      return;
    }
    setSelectedSongId(null);
    setDraft(EMPTY_DRAFT);
    setHasUnsavedChanges(false);
    setMobilePanel('none');
    showToast('Lienzo listo para una nueva canción');
  };

  const handleWorkOnIdeaNow = useCallback(
    (idea: SongIdeaItem) => {
      if (
        hasUnsavedChanges &&
        !isForeignSong &&
        !window.confirm(
          'Tienes cambios sin guardar en la canción actual. ¿Abrir una canción nueva con esta idea?'
        )
      ) {
        return;
      }

      const albumLabel = cleanAlbumName(idea.album);
      const hasRealAlbum = albumLabel !== DEFAULT_ALBUM_NAME;
      const desc = (idea.description || '').trim();
      const combinedNotes =
        hasRealAlbum && desc
          ? `Álbum: ${albumLabel} — ${desc}`
          : hasRealAlbum
          ? `Álbum: ${albumLabel}`
          : desc;

      const nextDraft: SongDraft = {
        ...EMPTY_DRAFT,
        title: idea.title,
        notes: combinedNotes,
      };

      setSelectedSongId(null);
      setDraft(nextDraft);
      setHasUnsavedChanges(true);
      setMobilePanel('none');
      setShowIdeasModal(false);
      if (combinedNotes) {
        setOpenDetailsSignal((n) => n + 1);
      }

      if (!idea.done) {
        const now = Date.now();
        const updatedIdeas = songIdeasRef.current.map((it) =>
          it.id === idea.id ? { ...it, done: true, updatedAt: now } : it
        );
        handleChangeSongIdeas(updatedIdeas);
      }

      showToast(`¡Listo para escribir "${idea.title}"! Marcada como trabajada.`);
    },
    [handleChangeSongIdeas, hasUnsavedChanges, isForeignSong, showToast]
  );

  const handleDraftChange = (updated: SongDraft) => {
    if (isForeignSong) return;
    setDraft(updated);
    setHasUnsavedChanges(true);
  };

  // Crea una copia independiente editable a nombre del usuario actual sin tocar la original
  const handleDuplicateAsMyCopy = useCallback(async () => {
    if (!user?.email) return;
    setDuplicatingCopy(true);
    setFirestoreError(null);
    try {
      const copyTitle = buildCopyTitle(draft.title || selectedSong?.title || 'Sin título', user);
      const copyDraft: SongDraft = {
        ...draft,
        title: copyTitle,
      };
      const newId = await createSong(copyDraft, {
        email: user.email,
        displayName: user.displayName || user.email.split('@')[0],
      });
      setSelectedSongId(newId);
      setDraft(copyDraft);
      setHasUnsavedChanges(false);
      showToast(`¡Copia "${copyTitle}" creada a tu nombre! Ya puedes editarla libremente.`);
    } catch (err) {
      console.error('Error creando copia de canción familiar:', err);
      const msg = err instanceof Error ? err.message : 'Error al crear la copia';
      setFirestoreError(`No se pudo crear tu copia: ${msg}`);
    } finally {
      setDuplicatingCopy(false);
    }
  }, [draft, selectedSong?.title, showToast, user]);

  const handleSaveSong = useCallback(async () => {
    if (!user?.email) return;

    // Protección absoluta: si por cualquier motivo se intenta guardar una canción de otro miembro,
    // crear automáticamente una copia independiente a nombre del usuario actual.
    const existingSong = selectedSongId ? songs.find((s) => s.id === selectedSongId) : null;
    if (existingSong && !isSongOwner(existingSong, user.email)) {
      await handleDuplicateAsMyCopy();
      return;
    }

    setSaving(true);
    setFirestoreError(null);
    try {
      if (selectedSongId && existingSong) {
        const hadComments = (existingSong.stanzaComments?.length ?? 0) > 0;
        const hadSynced =
          (existingSong.lyricsTimestamps?.length ?? 0) > 0 ||
          Boolean(existingSong.syncedLyricsLrc);
        await updateSong(selectedSongId, draft, user.email, hadComments, hadSynced);
        setHasUnsavedChanges(false);
        showToast('Canción actualizada en dBdelAlma');
      } else {
        const newId = await createSong(draft, {
          email: user.email,
          displayName: user.displayName || user.email.split('@')[0],
        });
        await migrateDraftKaraokeMedia('unsaved_draft', newId);
        setSelectedSongId(newId);
        setHasUnsavedChanges(false);
        showToast('¡Canción guardada en dBdelAlma!');
      }
    } catch (err) {
      const mode = selectedSongId && existingSong ? 'update' : 'create';
      console.error('Error guardando canción en Firestore:', {
        mode,
        songId: selectedSongId,
        status: draft.status,
        userEmail: user.email,
        existingCreatedByEmail: existingSong?.createdByEmail ?? null,
        titleLen: draft.title.length,
        lyricsLen: draft.lyrics.length,
        stylePromptLen: draft.stylePrompt.length,
        sunoUrl: draft.sunoUrl,
        commentsCount: draft.stanzaComments?.length ?? 0,
        err,
      });
      const msg = err instanceof Error ? err.message : 'Error al guardar';
      if (msg.toLowerCase().includes('permission')) {
        setFirestoreError(
          `No se pudo guardar [${mode}${selectedSongId ? ` / ${selectedSongId}` : ''} • estado: ${draft.status}] (Missing or insufficient permissions). Publica las reglas actualizadas de firestore.rules en Firebase Console → db-mcloud → Firestore Database → Reglas.`
        );
      } else {
        setFirestoreError(`No se pudo guardar: ${msg}`);
      }
    } finally {
      setSaving(false);
    }
  }, [draft, handleDuplicateAsMyCopy, selectedSongId, showToast, songs, user]);

  // Keyboard shortcut Ctrl+S / Cmd+S to save
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (user) {
          handleSaveSong();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSaveSong, user]);

  const handleDeleteSong = async (songId: string) => {
    const target = songs.find((s) => s.id === songId);
    if (target && !isSongOwner(target, user?.email)) {
      showToast('Solo el autor puede eliminar su canción original.');
      return;
    }
    try {
      await deleteSong(songId);
      if (selectedSongId === songId) {
        setSelectedSongId(null);
        setDraft(EMPTY_DRAFT);
        setHasUnsavedChanges(false);
      }
      showToast('Canción eliminada');
    } catch (err) {
      setFirestoreError(
        err instanceof Error ? `No se pudo eliminar: ${err.message}` : 'Error al eliminar'
      );
    }
  };

  // Insert a Suno tag cleanly at the exact cursor position in the colored editor
  const insertTextAtCursor = useCallback(
    (snippet: string, feedbackLabel?: string, options?: { inline?: boolean }) => {
      if (isForeignSong) {
        showToast('Esta canción es de otro miembro de la familia. Pulsa "Editar como mi copia" para editarla.');
        return;
      }
      if (editorRef.current) {
        editorRef.current.insertAtCursor(snippet, options);
      } else {
        const currentLyrics = draft.lyrics;
        const nextLyrics = currentLyrics
          ? `${currentLyrics.trimEnd()}\n${snippet}\n`
          : `${snippet}\n`;
        setDraft((prev) => ({ ...prev, lyrics: nextLyrics }));
        setHasUnsavedChanges(true);
      }
      setMobilePanel('none');
      showToast(feedbackLabel ? `Insertado: ${feedbackLabel}` : `Insertado: ${snippet}`);
    },
    [draft.lyrics, isForeignSong, showToast]
  );

  const handleInsertTag = (tag: SunoTag) => {
    const isInlinePause =
      tag.category === 'pausas' &&
      /^\[(pause|short pause|beat rest|brief silence|soft breath)\]$/i.test(tag.tagEn.trim());
    insertTextAtCursor(tag.tagEn, `${tag.labelEs} → ${tag.tagEn}`, { inline: isInlinePause });
  };

  const handleCreateCustomTag = async (payload: {
    labelEs: string;
    tagEn: string;
    descriptionEs: string;
    category: SunoTagCategory;
    keywords: string[];
  }) => {
    if (!user?.email) return;
    await createCustomTag(payload, user.email);
    showToast(`Etiqueta "${payload.labelEs}" guardada en dBdelAlma`);
  };

  const handleDeleteCustomTag = async (tagId: string) => {
    if (!window.confirm('¿Eliminar esta etiqueta personalizada?')) return;
    await deleteCustomTag(tagId);
    showToast('Etiqueta eliminada');
  };

  if (authLoading || !user) {
    return (
      <AuthGate
        loading={authLoading}
        unauthorizedEmail={unauthorizedEmail}
        authError={authError}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <div className="app-shell h-screen flex flex-col bg-stone-50 overflow-hidden">
      {/* Top Studio Header */}
      <header className="app-header h-14 bg-stone-900 text-white px-4 flex items-center justify-between gap-3 shrink-0 z-20">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobilePanel(mobilePanel === 'songs' ? 'none' : 'songs')}
            className="lg:hidden p-2 rounded-xl hover:bg-white/10 text-stone-300 cursor-pointer"
            title="Ver canciones"
          >
            <PanelLeft className="w-4 h-4" />
          </button>

          <div className="w-8 h-8 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center shadow-sm">
            <Music2 className="w-4.5 h-4.5" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm tracking-tight">dBdelAlma</span>
              <span className="hidden sm:inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-amber-300">
                dB-Mcloud
              </span>
            </div>
            <p className="text-[10px] text-stone-400 hidden sm:block">
              Estudio de Letras y Etiquetas para Suno
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="./modulo/index.html"
            className="px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-sky-200 text-xs font-semibold transition flex items-center gap-1.5"
            title="Abrir el Generador de Videos Musicales y Visualizador de Audio"
          >
            <Film className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Generador de Videos</span>
            <span className="sm:hidden">Videos</span>
          </a>

          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-amber-200 text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">¿Cómo funciona Suno?</span>
            <span className="sm:hidden">Guía Suno</span>
          </button>

          <button
            type="button"
            onClick={() => setMobilePanel(mobilePanel === 'tags' ? 'none' : 'tags')}
            className="lg:hidden px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <PanelRight className="w-3.5 h-3.5" />
            Etiquetas
          </button>

          {/* Menú desplegable interactivo en la foto de perfil (Ajustes + Cerrar sesión) */}
          <div ref={profileMenuRef} className="relative pl-2 ml-1 border-l border-white/10">
            <button
              type="button"
              onClick={() => setProfileMenuOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={profileMenuOpen}
              title="Cuenta, Ajustes y Salir"
              className={`flex items-center gap-2 px-2 py-1 rounded-xl transition cursor-pointer ${
                profileMenuOpen ? 'bg-white/15' : 'hover:bg-white/10'
              }`}
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName ?? 'Usuario'}
                  className="w-7 h-7 rounded-full border border-white/25 object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center text-xs font-bold border border-amber-400/30">
                  {(user.displayName || user.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <div className="hidden md:block text-left leading-tight max-w-[150px]">
                <p className="text-xs font-semibold truncate text-white">
                  {user.displayName || 'David'}
                </p>
                <p className="text-[10px] text-stone-400 truncate">{user.email}</p>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 text-stone-300 transition-transform ${
                  profileMenuOpen ? 'rotate-180 text-amber-300' : ''
                }`}
              />
            </button>

            {profileMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 rounded-2xl bg-white border border-stone-200 shadow-2xl overflow-hidden z-50"
              >
                <div className="px-4 py-3 bg-stone-50 border-b border-stone-200/80">
                  <p className="text-xs font-bold text-stone-900 truncate">
                    {user.displayName || 'Usuario'}
                  </p>
                  <p className="text-[11px] text-stone-500 truncate font-mono">{user.email}</p>
                </div>

                <div className="p-1.5 space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setShowSettings(true);
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-stone-100 text-xs font-semibold text-stone-800 flex items-center gap-2.5 transition cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-amber-600 shrink-0" />
                    <div>
                      <p className="leading-tight">Ajustes / Settings</p>
                      <p className="text-[10px] font-normal text-stone-500">
                        Tema oscuro, fuente y tamaño de letra
                      </p>
                    </div>
                  </button>

                  <div className="my-1 border-t border-stone-200/80" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleSignOut}
                    className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-rose-50 text-xs font-semibold text-rose-700 flex items-center gap-2.5 transition cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>Cerrar sesión (Salir)</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Firestore setup/error banner if needed */}
      {firestoreError && (
        <div className="bg-amber-50 border-b border-amber-300 px-4 py-2.5 flex items-start justify-between gap-3 text-xs text-amber-950 shrink-0">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{firestoreError}</p>
          </div>
          <button
            onClick={() => setFirestoreError(null)}
            className="p-1 rounded hover:bg-amber-200/60 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main 3-Column Studio Workspace */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Left: Song Library (Desktop collapsible via Pin, Mobile drawer) */}
        <div
          className={`${
            mobilePanel === 'songs'
              ? 'fixed inset-y-14 left-0 z-30 w-72 shadow-2xl'
              : 'hidden'
          } lg:block lg:static shrink-0 h-full transition-[width,opacity] duration-200 ease-out overflow-hidden ${
            leftPanelOpen
              ? 'lg:w-64 xl:w-72 lg:opacity-100'
              : 'lg:w-0 lg:opacity-0 lg:pointer-events-none'
          }`}
        >
          <div className="w-72 lg:w-64 xl:w-72 h-full">
            <SongSidebar
              songs={songs}
              selectedSongId={selectedSongId}
              currentUserEmail={user.email ?? ''}
              onSelectSong={handleSelectSong}
              onNewSong={handleNewSong}
              onOpenIdeasModal={() => setShowIdeasModal(true)}
              pendingIdeasCount={pendingIdeasCount}
              onDeleteSong={handleDeleteSong}
              loading={songsLoading}
              isPinnedOpen={leftPanelOpen}
              onTogglePin={() => setLeftPanelOpen((prev) => !prev)}
            />
          </div>
        </div>

        {/* Pestaña lateral compacta izquierda cuando Canciones está oculto */}
        {!leftPanelOpen && (
          <button
            type="button"
            onClick={() => setLeftPanelOpen(true)}
            title="Mostrar panel"
            aria-label="Mostrar panel de Canciones"
            className="panel-edge-tab panel-edge-tab-left hidden lg:flex items-center justify-center gap-1.5 absolute left-0 top-1/2 -translate-y-1/2 z-20 px-1.5 py-3 rounded-r-xl transition cursor-pointer"
          >
            <Pin className="w-3.5 h-3.5 shrink-0" />
            <span className="panel-edge-tab-label text-[11px] font-bold tracking-wide">
              Canciones
            </span>
          </button>
        )}

        {/* Center: Song Document Editor (expands automatically when side panels collapse) */}
        <SongEditor
          songKey={selectedSongId ?? 'unsaved_draft'}
          draft={draft}
          onChange={handleDraftChange}
          onSave={handleSaveSong}
          saving={saving}
          hasUnsavedChanges={hasUnsavedChanges}
          isNewSong={selectedSongId === null}
          isReadOnlyForeignSong={isForeignSong}
          songAuthorName={selectedSong?.createdByName || ''}
          songAuthorEmail={selectedSong?.createdByEmail || ''}
          onDuplicateAsMyCopy={handleDuplicateAsMyCopy}
          duplicatingCopy={duplicatingCopy}
          lyricFontLabel={activeLyricFontName}
          lyricFontSize={preferences.lyricFontSize}
          onChangeLyricFontSize={(nextSize) =>
            handleChangePreferences({ ...preferences, lyricFontSize: nextSize })
          }
          onChangeLyricFontFamily={(fontName) => {
            const lower = fontName.trim().toLowerCase();
            const matchedPreset =
              lower === 'mv boli'
                ? 'mvboli'
                : lower === 'inter'
                ? 'inter'
                : lower === 'georgia'
                ? 'georgia'
                : lower === 'playfair display'
                ? 'playfair'
                : lower === 'jetbrains mono'
                ? 'jetbrains'
                : lower === 'caveat'
                ? 'caveat'
                : null;
            if (matchedPreset) {
              handleChangePreferences({
                ...preferences,
                lyricFont: matchedPreset,
                customLyricFontFamily: '',
              });
            } else {
              handleChangePreferences({
                ...preferences,
                customLyricFontFamily: fontName,
              });
            }
          }}
          onResetLyricFontFamily={() =>
            handleChangePreferences({
              ...preferences,
              lyricFont: 'mvboli',
              customLyricFontFamily: '',
            })
          }
          userEmail={user.email ?? ''}
          editorRef={editorRef}
          allTags={allTags}
          onQuickInsertText={(snippet, options) => insertTextAtCursor(snippet, undefined, options)}
          onSaveDetectedTagAsCustom={(payload) => {
            setPrefillNewTag(payload);
            setMobilePanel('tags');
            setRightPanelOpen(true);
          }}
          leftPanelOpen={leftPanelOpen}
          rightPanelOpen={rightPanelOpen}
          onOpenIdeasModal={() => setShowIdeasModal(true)}
          pendingIdeasCount={pendingIdeasCount}
          openDetailsSignal={openDetailsSignal}
        />

        {/* Pestaña lateral compacta derecha cuando Etiquetas está oculto */}
        {!rightPanelOpen && (
          <button
            type="button"
            onClick={() => setRightPanelOpen(true)}
            title="Mostrar panel"
            aria-label="Mostrar panel de Etiquetas"
            className="panel-edge-tab panel-edge-tab-right hidden lg:flex items-center justify-center gap-1.5 absolute right-0 top-1/2 -translate-y-1/2 z-20 px-1.5 py-3 rounded-l-xl transition cursor-pointer"
          >
            <Pin className="w-3.5 h-3.5 shrink-0" />
            <span className="panel-edge-tab-label text-[11px] font-bold tracking-wide">
              Etiquetas
            </span>
          </button>
        )}

        {/* Right: Searchable Suno Tags & Instructions Panel (Desktop collapsible via Pin, Mobile drawer) */}
        <div
          className={`${
            mobilePanel === 'tags'
              ? 'fixed inset-y-14 right-0 z-30 w-80 sm:w-96 shadow-2xl'
              : 'hidden'
          } lg:block lg:static shrink-0 h-full transition-[width,opacity] duration-200 ease-out overflow-hidden ${
            rightPanelOpen
              ? 'lg:w-80 xl:w-96 lg:opacity-100'
              : 'lg:w-0 lg:opacity-0 lg:pointer-events-none'
          }`}
        >
          <div className="w-80 sm:w-96 lg:w-80 xl:w-96 h-full">
            <SunoTagPanel
              allTags={allTags}
              onInsertTag={handleInsertTag}
              onCreateCustomTag={handleCreateCustomTag}
              onDeleteCustomTag={handleDeleteCustomTag}
              prefillNewTag={prefillNewTag}
              onClearPrefill={() => setPrefillNewTag(null)}
              isPinnedOpen={rightPanelOpen}
              onTogglePin={() => setRightPanelOpen((prev) => !prev)}
            />
          </div>
        </div>

        {/* Mobile backdrop */}
        {mobilePanel !== 'none' && (
          <div
            className="lg:hidden fixed inset-0 top-14 bg-stone-950/40 z-20"
            onClick={() => setMobilePanel('none')}
          />
        )}
      </div>

      {/* Suno Guide Modal */}
      <SunoGuideModal isOpen={showGuide} onClose={() => setShowGuide(false)} />

      {/* Settings Modal (Temas, Tipografía y Tamaño exclusivo de la letra) */}
      <SettingsModal
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        preferences={preferences}
        onChangePreferences={handleChangePreferences}
        userEmail={user.email ?? ''}
      />

      {/* Lista de Ideas (.TXT) — Canciones por trabajar */}
      <SongIdeasModal
        isOpen={showIdeasModal}
        onClose={() => setShowIdeasModal(false)}
        ideas={songIdeas}
        onChangeIdeas={handleChangeSongIdeas}
        onWorkNow={handleWorkOnIdeaNow}
        userEmail={user.email ?? ''}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-stone-900 text-white text-xs font-semibold px-4 py-2.5 rounded-2xl shadow-xl border border-white/10 max-w-md truncate">
          {toast}
        </div>
      )}
    </div>
  );
}
