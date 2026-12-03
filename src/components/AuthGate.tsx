import React from 'react';
import { ShieldAlert, LogOut, Music2, Sparkles, Lock, Film } from 'lucide-react';
import { ALLOWED_EMAILS } from '../firebase';

interface AuthGateProps {
  loading: boolean;
  unauthorizedEmail: string | null;
  authError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  loading,
  unauthorizedEmail,
  authError,
  onSignIn,
  onSignOut,
}) => {
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50 px-4">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-600/10 border border-amber-600/20 flex items-center justify-center animate-pulse">
            <Music2 className="w-6 h-6 text-amber-700" />
          </div>
          <p className="text-sm font-medium text-stone-600">Cargando estudio dBdelAlma...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-stone-100 via-amber-50/40 to-stone-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl shadow-stone-900/5 border border-stone-200/80 overflow-hidden">
        {/* Header banner */}
        <div className="bg-stone-900 text-white px-7 py-8 relative overflow-hidden">
          <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-amber-500/20 blur-2xl" />
          <div className="relative flex items-center gap-3 mb-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500 text-stone-950 flex items-center justify-center shadow-lg shadow-amber-500/25">
              <Music2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">dBdelAlma</h1>
              <p className="text-xs text-amber-300 font-medium tracking-wide uppercase">
                Estudio de Composición para Suno
              </p>
            </div>
          </div>
          <p className="relative text-sm text-stone-300 leading-relaxed">
            Tu libreta musical en la nube para escribir letras en español, dominar las etiquetas de
            Suno y guardar cada canción en <span className="text-white font-semibold">dB-Mcloud</span>.
          </p>
        </div>

        {/* Body */}
        <div className="p-7 space-y-5">
          {unauthorizedEmail ? (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-bold text-rose-900">Acceso restringido</p>
                  <p className="text-rose-800 mt-1">
                    La cuenta <span className="font-mono font-semibold">{unauthorizedEmail}</span> no
                    está autorizada para entrar a dBdelAlma.
                  </p>
                  <p className="text-rose-700 text-xs mt-2">
                    Solo las cuentas familiares autorizadas por David Báez pueden acceder.
                  </p>
                </div>
              </div>
              <button
                onClick={onSignOut}
                className="w-full py-2.5 px-4 rounded-xl bg-white border border-rose-300 text-rose-800 text-sm font-semibold hover:bg-rose-100/60 transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Probar con otra cuenta de Google
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-2.5 text-sm text-stone-600">
                <div className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Escribe tus letras libremente y traduce cada etiqueta de Suno al español.</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Acceso privado exclusivo con cuenta de Google autorizada.</span>
                </div>
              </div>

              {authError && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 leading-relaxed">
                  <p className="font-bold mb-1">No se pudo iniciar sesión:</p>
                  <p>{authError}</p>
                </div>
              )}

              <button
                onClick={onSignIn}
                className="w-full py-3.5 px-5 rounded-2xl bg-stone-900 hover:bg-stone-800 active:scale-[0.99] text-white font-semibold text-sm shadow-md shadow-stone-900/10 transition flex items-center justify-center gap-3 cursor-pointer"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 5.04c1.94 0 3.51.68 4.75 1.81l3.48-3.48C18.08 1.38 15.27 0 12 0 7.31 0 3.25 2.69 1.28 6.61l4.08 3.17C6.33 6.86 8.94 5.04 12 5.04z"
                  />
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.7 2.87c2.16-1.99 3.72-4.92 3.72-8.69z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.36 14.22c-.24-.72-.38-1.49-.38-2.22s.14-1.5.38-2.22L1.28 6.61C.47 8.23 0 10.06 0 12s.47 3.77 1.28 5.39l4.08-3.17z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.7-2.87c-1.08.72-2.45 1.16-4.23 1.16-3.06 0-5.67-1.82-6.64-4.74l-4.08 3.17C3.25 21.31 7.31 24 12 24z"
                  />
                </svg>
                Entrar con Google
              </button>

              <a
                href="./modulo/index.html"
                className="w-full py-2.5 px-4 rounded-xl bg-sky-50 hover:bg-sky-100/80 border border-sky-200/90 text-sky-900 font-semibold text-xs transition flex items-center justify-center gap-2"
                title="Abrir directamente el Generador de Videos Musicales y Visualizador de Audio (funciona 100% en tu navegador)"
              >
                <Film className="w-4 h-4 text-sky-700" />
                <span>Abrir Generador de Videos Musicales</span>
              </a>

              <div className="pt-3 border-t border-stone-100">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 mb-1.5">
                  Cuentas autorizadas ({ALLOWED_EMAILS.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {ALLOWED_EMAILS.map((email) => (
                    <span
                      key={email}
                      className="text-[11px] font-mono bg-stone-100 text-stone-600 px-2 py-0.5 rounded-md"
                    >
                      {email}
                    </span>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
