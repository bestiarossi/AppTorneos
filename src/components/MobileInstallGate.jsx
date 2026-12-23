import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  Sparkles,
  Zap,
} from 'lucide-react';

function detectDeviceInfo() {
  if (typeof window === 'undefined') {
    return {
      isMobile: false,
      isStandalone: false,
      isIos: false,
      isIosChrome: false,
      isIosSafari: false,
      isInAppBrowser: false,
    };
  }

  const ua = window.navigator.userAgent || '';
  const isStandalone = Boolean(
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.matchMedia?.('(display-mode: fullscreen)')?.matches ||
      window.navigator.standalone === true
  );

  const isIos =
    /iPhone|iPad|iPod/i.test(ua) ||
    (window.navigator.platform === 'MacIntel' &&
      window.navigator.maxTouchPoints > 1);
  const isIosChrome = isIos && /CriOS/i.test(ua);
  const isIosSafari =
    isIos && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  const isCoarseSmall =
    window.matchMedia?.('(max-width: 768px) and (pointer: coarse)')?.matches ||
    false;
  const isMobile = isIos || isAndroid || /Mobile/i.test(ua) || isCoarseSmall;

  const isInAppBrowser =
    /FBAN|FBAV|Instagram|WhatsApp|Line\/|MicroMessenger|TikTok|Snapchat|Twitter|X-Twitter/i.test(
      ua
    );

  return {
    isMobile,
    isStandalone,
    isIos,
    isIosChrome,
    isIosSafari,
    isInAppBrowser,
  };
}

export function shouldShowMobileInstallGate() {
  if (typeof window === 'undefined') return false;
  try {
    if (window.sessionStorage.getItem('torneoclub-install-dismissed') === '1') {
      return false;
    }
  } catch {
    // ignore storage errors
  }
  const info = detectDeviceInfo();
  return info.isMobile && !info.isStandalone;
}

export default function MobileInstallGate({
  inviteCode = null,
  onContinueInBrowser,
}) {
  const [device] = useState(detectDeviceInfo);
  const [deferredPrompt, setDeferredPrompt] = useState(
    () => (typeof window !== 'undefined' ? window.__deferredPwaPrompt || null : null)
  );
  const [installing, setInstalling] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    if (window.__deferredPwaPrompt && !deferredPrompt) {
      setDeferredPrompt(window.__deferredPwaPrompt);
    }

    function handlePromptReady() {
      if (window.__deferredPwaPrompt) {
        setDeferredPrompt(window.__deferredPwaPrompt);
      }
    }

    function handleBeforeInstallPrompt(e) {
      e.preventDefault();
      window.__deferredPwaPrompt = e;
      setDeferredPrompt(e);
    }

    function handleAppInstalled() {
      window.__deferredPwaPrompt = null;
      setDeferredPrompt(null);
      setInstalled(true);
      window.setTimeout(() => {
        onContinueInBrowser?.();
      }, 900);
    }

    window.addEventListener('pwa-prompt-ready', handlePromptReady);
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('pwa-prompt-ready', handlePromptReady);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [deferredPrompt, onContinueInBrowser]);

  async function handleInstallClick() {
    const promptEvent = deferredPrompt || window.__deferredPwaPrompt;
    if (promptEvent) {
      setInstalling(true);
      try {
        promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice?.outcome === 'accepted') {
          window.__deferredPwaPrompt = null;
          setDeferredPrompt(null);
          setInstalled(true);
        }
      } catch {
        setShowGuide(true);
      } finally {
        setInstalling(false);
      }
      return;
    }

    // En iOS (Chrome/Safari/otros) o navegadores Android sin prompt automático,
    // desplegamos los pasos exactos para ese navegador.
    setShowGuide(true);
  }

  function handleDismiss() {
    try {
      window.sessionStorage.setItem('torneoclub-install-dismissed', '1');
    } catch {
      // ignore
    }
    onContinueInBrowser?.();
  }

  const iosShareHint = device.isIosChrome
    ? 'Tocá el ícono Compartir arriba a la izquierda en Chrome.'
    : device.isIosSafari
    ? 'Tocá los 3 puntitos (⋯) abajo a la derecha en Safari y luego Compartir.'
    : 'Tocá el botón Compartir en la barra de tu navegador.';

  const iosStepTwo = device.isIosChrome
    ? 'Tocá "Ver más", bajá y tocá "Agregar a la pantalla de inicio".'
    : 'Tocá "Ver más", bajá y tocá "Agregar a inicio".';

  return (
    <div className="relative flex min-h-[100dvh] w-full flex-col justify-between overflow-x-hidden px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      {/* Encabezado / aviso de invitación */}
      <div className="flex flex-col items-center text-center">
        {inviteCode && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-emerald-300/80 bg-emerald-50 px-3.5 py-1.5 text-xs font-extrabold text-emerald-800 shadow-2xs dark:border-[#CCFF00]/35 dark:bg-[#CCFF00]/12 dark:text-[#CCFF00] classic:border-[#C85A38]/40 classic:bg-[#C85A38]/12 classic:text-[#8E391F]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Te invitaron a un torneo · Código {inviteCode}</span>
          </motion.div>
        )}

        {/* Logo oficial grande con glow animado */}
        <motion.div
          initial={{ scale: 0.82, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 24 }}
          className="relative mt-2 mb-5"
        >
          <motion.div
            animate={{ scale: [1, 1.12, 1], opacity: [0.35, 0.55, 0.35] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -inset-4 rounded-[2rem] bg-gradient-to-tr from-emerald-500/40 via-teal-400/30 to-sky-500/40 blur-2xl dark:from-[#CCFF00]/35 dark:via-emerald-400/25 dark:to-blue-500/35 classic:from-[#C85A38]/40 classic:via-[#D99B38]/30 classic:to-[#184234]/35"
          />
          <div className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-[1.75rem] border-2 border-white/80 bg-white shadow-2xl dark:border-white/15 dark:bg-[#141923] classic:border-[#184234]/20 classic:bg-[#FFFDF8]">
            <img
              src="/icons/icon.svg?v=2"
              alt="AppTorneos"
              className="h-full w-full object-cover"
            />
          </div>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.06 }}
          className="text-3xl font-black tracking-tight text-slate-900 dark:text-white classic:text-[#132E25]"
        >
          Instalá AppTorneos
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12 }}
          className="mt-2 max-w-sm text-sm leading-relaxed font-medium text-slate-600 dark:text-slate-300 classic:text-[#3B574C]"
        >
          Agregala a tu celular antes de crear tu cuenta para usarla a pantalla
          completa, más rápida y como una app nativa.
        </motion.p>

        {/* 3 pills de ventajas */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18 }}
          className="mt-5 grid w-full max-w-sm grid-cols-3 gap-2"
        >
          <div className="flex flex-col items-center gap-1 rounded-2xl border border-slate-200/80 bg-white/80 px-2 py-2.5 backdrop-blur-xs dark:border-white/10 dark:bg-white/[0.04] classic:border-[#184234]/15 classic:bg-white/75">
            <Smartphone className="h-4 w-4 text-emerald-600 dark:text-[#CCFF00] classic:text-[#C85A38]" />
            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 classic:text-[#132E25]">
              Full Screen
            </span>
          </div>
          <div className="flex flex-col items-center gap-1 rounded-2xl border border-slate-200/80 bg-white/80 px-2 py-2.5 backdrop-blur-xs dark:border-white/10 dark:bg-white/[0.04] classic:border-[#184234]/15 classic:bg-white/75">
            <Zap className="h-4 w-4 text-emerald-600 dark:text-[#CCFF00] classic:text-[#C85A38]" />
            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 classic:text-[#132E25]">
              Instantánea
            </span>
          </div>
          <div className="flex flex-col items-center gap-1 rounded-2xl border border-slate-200/80 bg-white/80 px-2 py-2.5 backdrop-blur-xs dark:border-white/10 dark:bg-white/[0.04] classic:border-[#184234]/15 classic:bg-white/75">
            <Download className="h-4 w-4 text-emerald-600 dark:text-[#CCFF00] classic:text-[#C85A38]" />
            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 classic:text-[#132E25]">
              No ocupa nada
            </span>
          </div>
        </motion.div>
      </div>

      {/* Botón principal SIEMPRE visible en cualquier navegador (iPhone o Android) */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.22 }}
        className="mx-auto my-6 w-full max-w-sm space-y-3.5"
      >
        {installed ? (
          <div className="flex flex-col items-center gap-2 rounded-3xl border border-emerald-300 bg-emerald-50 p-6 text-center dark:border-emerald-500/40 dark:bg-emerald-500/15">
            <CheckCircle2 className="h-10 w-10 text-emerald-600 dark:text-[#CCFF00]" />
            <p className="text-base font-black text-emerald-900 dark:text-white">
              ¡AppTorneos instalada!
            </p>
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-200">
              Ya podés abrirla desde tu pantalla de inicio.
            </p>
          </div>
        ) : (
          <>
            <button
              type="button"
              disabled={installing}
              onClick={handleInstallClick}
              className="flex min-h-[60px] w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 px-6 py-4 text-base font-black tracking-tight text-white shadow-xl shadow-emerald-600/30 transition active:scale-[0.98] disabled:opacity-70 dark:from-[#CCFF00] dark:via-[#B8F000] dark:to-[#CCFF00] dark:text-[#0B0E14] dark:shadow-[#CCFF00]/20 classic:from-[#C85A38] classic:via-[#B84C2B] classic:to-[#C85A38] classic:text-[#FFFDF8] classic:shadow-[#C85A38]/30"
            >
              <Download className="h-5 w-5 shrink-0" />
              <span>
                {installing ? 'Abriendo instalador...' : 'Instalar AppTorneos'}
              </span>
            </button>

            <AnimatePresence>
              {showGuide && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  {device.isInAppBrowser ? (
                    <div className="rounded-3xl border border-amber-300/80 bg-white/95 p-4 shadow-xl dark:border-amber-500/35 dark:bg-[#141923] classic:border-[#C85A38]/35 classic:bg-[#FFFDF8]">
                      <div className="mb-2 flex items-center gap-2 text-amber-700 dark:text-amber-300 classic:text-[#C85A38]">
                        <ExternalLink className="h-4 w-4 shrink-0" />
                        <h2 className="text-xs font-black uppercase tracking-wide">
                          Abrila primero en tu navegador
                        </h2>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 classic:text-[#3B574C]">
                        Estás en el navegador interno de una app (WhatsApp /
                        Instagram). Tocá <strong>⋮</strong> o el ícono de
                        navegador y elegí{' '}
                        <strong>
                          {device.isIos
                            ? 'Abrir en Safari o Chrome'
                            : 'Abrir en Chrome'}
                        </strong>
                        .
                      </p>
                    </div>
                  ) : device.isIos ? (
                    <div className="rounded-3xl border border-slate-200/90 bg-white/95 p-4 shadow-xl dark:border-white/12 dark:bg-[#141923] classic:border-[#184234]/20 classic:bg-[#FFFDF8]">
                      <p className="mb-3 text-center text-[11px] font-black tracking-wide text-emerald-700 uppercase dark:text-[#CCFF00] classic:text-[#C85A38]">
                        {device.isIosChrome
                          ? '3 pasos en Chrome para iPhone'
                          : device.isIosSafari
                          ? '3 pasos en Safari para iPhone'
                          : '3 pasos para instalar en iPhone'}
                      </p>
                      <ol className="space-y-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 classic:text-[#132E25]">
                        <li className="flex items-center gap-3 rounded-2xl bg-slate-50 px-3 py-2.5 dark:bg-white/[0.04] classic:bg-[#184234]/[0.06]">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300">
                            <Share className="h-4 w-4" />
                          </span>
                          <span className="text-xs leading-snug">
                            1. {iosShareHint}
                          </span>
                        </li>
                        <li className="flex items-center gap-3 rounded-2xl bg-slate-50 px-3 py-2.5 dark:bg-white/[0.04] classic:bg-[#184234]/[0.06]">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-[#CCFF00]/20 dark:text-[#CCFF00] classic:bg-[#C85A38]/15 classic:text-[#C85A38]">
                            <PlusSquare className="h-4 w-4" />
                          </span>
                          <span className="text-xs leading-snug">
                            2. {iosStepTwo}
                          </span>
                        </li>
                        <li className="flex items-center gap-3 rounded-2xl bg-slate-50 px-3 py-2.5 dark:bg-white/[0.04] classic:bg-[#184234]/[0.06]">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                            <CheckCircle2 className="h-4 w-4" />
                          </span>
                          <span className="text-xs leading-snug">
                            3. Tocá <strong>&quot;Agregar&quot;</strong> y abrí
                            AppTorneos desde tu pantalla de inicio.
                          </span>
                        </li>
                      </ol>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-slate-200/90 bg-white/95 p-4 text-left shadow-sm dark:border-white/10 dark:bg-[#141923] classic:border-[#184234]/18 classic:bg-[#FFFDF8]">
                      <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-black tracking-wide text-slate-500 uppercase dark:text-slate-400 classic:text-[#446055]">
                        <MoreVertical className="h-3.5 w-3.5" />
                        <span>Cómo instalarla desde tu navegador:</span>
                      </p>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 classic:text-[#2F4B40]">
                        Tocá el menú <strong>⋮</strong> en la esquina de tu
                        navegador y elegí{' '}
                        <strong>&quot;Instalar aplicación&quot;</strong> o{' '}
                        <strong>&quot;Agregar a la pantalla principal&quot;</strong>.
                      </p>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
      </motion.div>

      {/* Salida secundaria hacia el navegador */}
      <div className="mx-auto flex w-full max-w-sm flex-col items-center gap-2 pb-1">
        <button
          type="button"
          onClick={handleDismiss}
          className="inline-flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-2xl border border-slate-200/90 bg-white/70 px-4 py-2.5 text-xs font-bold text-slate-600 transition active:scale-[0.99] hover:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 classic:border-[#184234]/20 classic:bg-white/75 classic:text-[#132E25]"
        >
          <span>Continuar en el navegador sin instalar</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
