import React, { useEffect, useRef, useState } from 'react';
import { Cloud, MessageSquarePlus, Pencil, Trash2, X, Check, CornerDownRight } from 'lucide-react';
import type { StanzaComment } from '../types';
import type { StanzaTargetInfo } from '../utils/stanzaComments';

export interface AltContextMenuState {
  clientX: number;
  clientY: number;
  target: StanzaTargetInfo;
  existingStanzaComment: StanzaComment | null;
  existingLineComment: StanzaComment | null;
}

interface AltContextMenuProps {
  menu: AltContextMenuState | null;
  onClose: () => void;
  onAddComment: (lineIndex: number, stanzaLabel: string, anchorText: string) => void;
  onViewComment: (comment: StanzaComment) => void;
  onEditComment: (comment: StanzaComment) => void;
  onDeleteComment: (commentId: string) => void;
}

export const AltContextMenu: React.FC<AltContextMenuProps> = ({
  menu,
  onClose,
  onAddComment,
  onViewComment,
  onEditComment,
  onDeleteComment,
}) => {
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [menu, onClose]);

  if (!menu) return null;

  const menuWidth = 272;
  const menuHeight = 190;
  const left = Math.max(12, Math.min(menu.clientX, window.innerWidth - menuWidth - 12));
  const top = Math.max(12, Math.min(menu.clientY, window.innerHeight - menuHeight - 12));

  const { target, existingStanzaComment, existingLineComment } = menu;
  const isDifferentLine = target.clickedLine !== target.stanzaStartLine;

  return (
    <div
      ref={menuRef}
      style={{ top, left }}
      className="fixed z-50 w-[272px] bg-white rounded-2xl shadow-2xl border border-stone-200/90 overflow-hidden animate-in fade-in zoom-in-95 duration-100"
    >
      <div className="px-3.5 py-2.5 bg-sky-50/90 border-b border-sky-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Cloud className="w-4 h-4 text-[#0095d5] fill-sky-100 shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-stone-900 truncate">{target.stanzaLabel}</p>
            <p className="text-[10px] text-stone-500">
              Línea {target.clickedLine + 1} • Comentario privado (no va a Suno)
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-0.5 rounded-md text-stone-400 hover:text-stone-700 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-1.5 space-y-0.5">
        {existingStanzaComment ? (
          <>
            <button
              type="button"
              onClick={() => {
                onViewComment(existingStanzaComment);
                onClose();
              }}
              className="w-full text-left px-3 py-2 rounded-xl hover:bg-sky-50 text-xs font-semibold text-stone-800 flex items-center gap-2.5 transition cursor-pointer"
            >
              <Cloud className="w-4 h-4 text-[#0095d5] fill-sky-100" />
              Ver comentario de esta estrofa
            </button>
            <button
              type="button"
              onClick={() => {
                onEditComment(existingStanzaComment);
                onClose();
              }}
              className="w-full text-left px-3 py-2 rounded-xl hover:bg-amber-50 text-xs font-semibold text-stone-800 flex items-center gap-2.5 transition cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-amber-600" />
              Editar comentario
            </button>
            <button
              type="button"
              onClick={() => {
                onDeleteComment(existingStanzaComment.id);
                onClose();
              }}
              className="w-full text-left px-3 py-2 rounded-xl hover:bg-rose-50 text-xs font-semibold text-rose-700 flex items-center gap-2.5 transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-600" />
              Eliminar comentario
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              onAddComment(target.stanzaStartLine, target.stanzaLabel, target.stanzaAnchorText);
              onClose();
            }}
            className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-sky-50 text-xs font-bold text-stone-900 flex items-center gap-2.5 transition cursor-pointer"
          >
            <MessageSquarePlus className="w-4 h-4 text-[#0095d5]" />
            Agregar comentario a esta estrofa
          </button>
        )}

        {isDifferentLine && !existingLineComment && (
          <button
            type="button"
            onClick={() => {
              const lineLabel = target.clickedAnchorText
                ? `Línea ${target.clickedLine + 1}: "${target.clickedAnchorText.slice(0, 32)}${
                    target.clickedAnchorText.length > 32 ? '…' : ''
                  }"`
                : `Línea ${target.clickedLine + 1}`;
              onAddComment(target.clickedLine, lineLabel, target.clickedAnchorText);
              onClose();
            }}
            className="w-full text-left px-3 py-2 rounded-xl hover:bg-stone-100 text-xs font-medium text-stone-700 flex items-center gap-2.5 transition cursor-pointer"
          >
            <CornerDownRight className="w-3.5 h-3.5 text-stone-500" />
            Comentar solo la línea {target.clickedLine + 1}
          </button>
        )}

        {isDifferentLine && existingLineComment && existingLineComment.id !== existingStanzaComment?.id && (
          <button
            type="button"
            onClick={() => {
              onViewComment(existingLineComment);
              onClose();
            }}
            className="w-full text-left px-3 py-2 rounded-xl hover:bg-sky-50 text-xs font-semibold text-stone-700 flex items-center gap-2.5 transition cursor-pointer"
          >
            <Cloud className="w-3.5 h-3.5 text-[#0095d5]" />
            Ver comentario de la línea {target.clickedLine + 1}
          </button>
        )}
      </div>
    </div>
  );
};

export interface CommentModalState {
  mode: 'view' | 'create' | 'edit';
  commentId?: string;
  lineIndex: number;
  stanzaLabel: string;
  anchorText: string;
  text: string;
  authorEmail?: string;
  updatedAtMs?: number;
}

interface CloudCommentModalProps {
  state: CommentModalState | null;
  onClose: () => void;
  onSwitchToEdit: () => void;
  onSubmit: (text: string) => void;
  onDelete: (commentId: string) => void;
}

export const CloudCommentModal: React.FC<CloudCommentModalProps> = ({
  state,
  onClose,
  onSwitchToEdit,
  onSubmit,
  onDelete,
}) => {
  const [inputText, setInputText] = useState(state?.text ?? '');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setInputText(state?.text ?? '');
    if (state && (state.mode === 'create' || state.mode === 'edit')) {
      requestAnimationFrame(() => {
        textareaRef.current?.focus();
      });
    }
  }, [state]);

  useEffect(() => {
    if (!state) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [state, onClose]);

  if (!state) return null;

  const formattedDate = state.updatedAtMs
    ? new Date(state.updatedAtMs).toLocaleDateString('es-DO', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  const handleSave = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = inputText.trim();
    if (!cleaned) return;
    onSubmit(cleaned);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/35 backdrop-blur-[1px] p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-sky-200/90 overflow-hidden"
      >
        {/* Cloud header */}
        <div className="px-5 py-4 bg-gradient-to-r from-sky-50 via-white to-amber-50/50 border-b border-sky-100 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-sky-100 text-[#0095d5] flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5 fill-sky-200/80" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-stone-900 truncate">
                {state.stanzaLabel}
              </p>
              <p className="text-[11px] text-stone-500">
                Línea {state.lineIndex + 1} • Nota privada de estrofa
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition cursor-pointer"
            aria-label="Cerrar comentario"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        {state.mode === 'view' ? (
          <div className="p-5 space-y-4">
            <div className="rounded-2xl bg-sky-50/50 border border-sky-100 p-4 text-sm text-stone-800 leading-relaxed whitespace-pre-wrap">
              {state.text}
            </div>

            {(state.authorEmail || formattedDate) && (
              <p className="text-[11px] text-stone-400 flex items-center justify-between">
                <span>{state.authorEmail}</span>
                <span>{formattedDate}</span>
              </p>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              {state.commentId && (
                <button
                  type="button"
                  onClick={() => onDelete(state.commentId!)}
                  className="px-3 py-2 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Eliminar
                </button>
              )}

              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={onSwitchToEdit}
                  className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Editar
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold transition cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="p-5 space-y-3.5">
            {state.anchorText && (
              <div className="text-[11px] text-stone-500 bg-stone-50 border border-stone-200/80 rounded-xl px-3 py-2 line-clamp-2 italic">
                “{state.anchorText}”
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5">
                {state.mode === 'create'
                  ? 'Escribe tu comentario para esta estrofa:'
                  : 'Edita tu comentario:'}
              </label>
              <textarea
                ref={textareaRef}
                rows={4}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault();
                    handleSave();
                  }
                }}
                placeholder="Ej: Aquí quiero que la voz entre más suave y romántica, o recordar probar otra melodía en Suno..."
                className="w-full px-3.5 py-2.5 text-sm bg-stone-50 border border-stone-300 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-[#0095d5] focus:bg-white transition resize-none"
                maxLength={2000}
              />
              <p className="text-[10px] text-stone-400 mt-1">
                Este comentario queda guardado como una nubecita en dBdelAlma y <strong>no</strong>{' '}
                se incluye cuando copias la letra para Suno. (Ctrl+Enter para guardar)
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-stone-600 hover:bg-stone-100 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!inputText.trim()}
                className="px-4 py-2 rounded-xl bg-[#0095d5] hover:bg-[#007fb8] disabled:opacity-45 text-white text-xs font-bold shadow-xs transition flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Guardar comentario
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
