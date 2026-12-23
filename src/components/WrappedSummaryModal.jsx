import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Crown,
  Flame,
  Medal,
  Pause,
  Play,
  Shield,
  ShieldAlert,
  Sparkles,
  Star,
  TrendingDown,
  TrendingUp,
  Trophy,
  Utensils,
  X,
} from 'lucide-react';
import { resolveParticipantAvatar } from '../utils/avatarUpload';
import { triggerChampionConfetti } from '../utils/confetti';
import { getCategoryScoreLabels } from '../utils/statsEngine';
import Avatar from './Avatar';

const SLIDE_DURATION_MS = 6800;

function formatNames(leaders) {
  const names = (leaders || []).map((l) => l.participant.name);
  if (names.length <= 1) return names[0] || '';
  if (names.length === 2) return `${names[0]} o ${names[1]}`;
  return `${names.slice(0, -1).join(', ')} o ${names[names.length - 1]}`;
}

/**
 * Fondo cinético animado estilo Spotify Wrapped+ con orbes, rayos y partículas flotantes
 */
function WrappedAmbientStage({ slideIndex }) {
  const particles = useMemo(
    () => [
      { id: 1, x: '14%', y: '18%', size: 6, dur: 4.4, delay: 0 },
      { id: 2, x: '82%', y: '22%', size: 8, dur: 5.2, delay: 0.4 },
      { id: 3, x: '24%', y: '76%', size: 5, dur: 4.8, delay: 0.8 },
      { id: 4, x: '78%', y: '72%', size: 7, dur: 5.6, delay: 0.2 },
      { id: 5, x: '52%', y: '12%', size: 5, dur: 4.0, delay: 1.0 },
      { id: 6, x: '10%', y: '48%', size: 6, dur: 5.0, delay: 0.6 },
      { id: 7, x: '90%', y: '46%', size: 5, dur: 4.5, delay: 1.2 },
    ],
    []
  );

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Orbe cinético 1 */}
      <motion.div
        animate={{
          x: [0, 36, -24, 0],
          y: [0, -28, 20, 0],
          scale: [1, 1.18, 0.94, 1],
        }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-24 -left-24 h-72 w-72 rounded-full bg-emerald-400/22 blur-3xl dark:bg-[#CCFF00]/16 classic:bg-[#C85A38]/16"
      />
      {/* Orbe cinético 2 */}
      <motion.div
        animate={{
          x: [0, -32, 28, 0],
          y: [0, 30, -22, 0],
          scale: [1, 0.92, 1.2, 1],
        }}
        transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -right-24 -bottom-24 h-80 w-80 rounded-full bg-amber-400/20 blur-3xl dark:bg-indigo-500/22 classic:bg-[#C68B2C]/18"
      />
      {/* Anillo geométrico rotatorio central */}
      <motion.div
        key={`ring-${slideIndex}`}
        initial={{ scale: 0.7, opacity: 0, rotate: -25 }}
        animate={{ scale: 1, opacity: 0.45, rotate: 335 }}
        transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
        className="absolute top-1/2 left-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-emerald-500/20 dark:border-[#CCFF00]/12 classic:border-[#184234]/12"
      />
      {/* Partículas brillantes flotantes */}
      {particles.map((pt) => (
        <motion.span
          key={pt.id}
          animate={{
            y: [0, -18, 0],
            opacity: [0.2, 0.85, 0.2],
            scale: [0.8, 1.3, 0.8],
          }}
          transition={{
            duration: pt.dur,
            delay: pt.delay,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          style={{
            left: pt.x,
            top: pt.y,
            width: pt.size,
            height: pt.size,
          }}
          className="absolute rounded-full bg-emerald-500/45 dark:bg-[#CCFF00]/60 classic:bg-[#C85A38]/45"
        />
      ))}
    </div>
  );
}

const SLIDE_VARIANTS = {
  enter: (dir) => ({
    opacity: 0,
    x: dir >= 0 ? 54 : -54,
    scale: 0.92,
    filter: 'blur(6px)',
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
    filter: 'blur(0px)',
  },
  exit: (dir) => ({
    opacity: 0,
    x: dir >= 0 ? -48 : 48,
    scale: 1.04,
    filter: 'blur(5px)',
  }),
};

export default function WrappedSummaryModal({
  isOpen,
  tournament,
  summary,
  onClose,
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);

  const slides = useMemo(() => {
    if (!tournament || !summary) return [];
    const list = [];

    // 1. Intro
    list.push({
      id: 'intro',
      themeBg:
        'from-white via-emerald-50 to-slate-100 dark:from-[#0B0E14] dark:via-emerald-950/90 dark:to-[#0B0E14] classic:from-[#FBF5E8] classic:via-[#EFE2CC] classic:to-[#E6D6BC]',
      type: 'intro',
      title: tournament.name,
      subtitle: summary.progressLabel || 'Resumen oficial del torneo',
    });

    // 2. Podio
    if (summary.podium?.length > 0) {
      list.push({
        id: 'podium',
        themeBg:
          'from-amber-50 via-white to-orange-50 dark:from-[#0B0E14] dark:via-amber-950/75 dark:to-[#0B0E14] classic:from-[#FBF5E8] classic:via-[#F3E5C8] classic:to-[#E6D6BC]',
        type: 'podium',
        eyebrow: 'LOS QUE MANDAN',
        title: 'El Podio del Torneo',
        podium: summary.podium,
      });
    }

    // 3. MVP(s)
    if (summary.customMvps?.length > 0) {
      summary.customMvps.forEach((m) => {
        list.push({
          id: m.key,
          themeBg:
            'from-indigo-50 via-white to-violet-50 dark:from-[#0B0E14] dark:via-indigo-950/85 dark:to-[#0B0E14] classic:from-[#FBF5E8] classic:via-[#EFE2CC] classic:to-[#E6D6BC]',
          type: 'spotlight',
          icon: Star,
          eyebrow: `MVP · ${m.category.toUpperCase()} (${m.modalityLabel.toUpperCase()})`,
          participant: m.participant,
          titleOverride: m.title,
          bigStat: m.headline,
          detail: m.detail,
        });
      });
    } else if (summary.mvp) {
      list.push({
        id: 'mvp',
        themeBg:
          'from-indigo-50 via-white to-violet-50 dark:from-[#0B0E14] dark:via-indigo-950/85 dark:to-[#0B0E14] classic:from-[#FBF5E8] classic:via-[#EFE2CC] classic:to-[#E6D6BC]',
        type: 'spotlight',
        icon: Star,
        eyebrow: 'MVP / MEJOR DESEMPEÑO',
        participant: summary.mvp.participant,
        bigStat: summary.mvp.headline,
        detail: summary.mvp.detail,
      });
    }

    // 4. Más títulos
    if (summary.extraAwards?.mostTitles) {
      list.push({
        id: 'most-titles',
        themeBg:
          'from-amber-50 via-white to-yellow-50 dark:from-[#0B0E14] dark:via-yellow-950/75 dark:to-[#0B0E14] classic:from-[#FBF5E8] classic:via-[#F3E5C8] classic:to-[#E6D6BC]',
        type: 'spotlight',
        icon: Crown,
        eyebrow: 'REY DE COPAS',
        participant: summary.extraAwards.mostTitles.participant,
        bigStat: summary.extraAwards.mostTitles.headline,
        detail: summary.extraAwards.mostTitles.detail,
      });
    }

    // 5. Máquinas de Goles / Anotadores por categoría
    if (summary.categoryGoalMachines?.length > 0) {
      summary.categoryGoalMachines.forEach((gm) => {
        list.push({
          id: `gm-${gm.category}`,
          themeBg:
            'from-emerald-50 via-white to-teal-50 dark:from-[#0B0E14] dark:via-emerald-950/85 dark:to-[#0B0E14] classic:from-[#FBF5E8] classic:via-[#EFE2CC] classic:to-[#E6D6BC]',
          type: 'spotlight',
          icon: Flame,
          eyebrow: gm.badgeText.toUpperCase(),
          participant: gm.participant,
          bigStat: gm.headline,
          detail: gm.detail,
        });
      });
    } else if (summary.goalMachine) {
      list.push({
        id: 'goal-machine',
        themeBg:
          'from-emerald-50 via-white to-teal-50 dark:from-[#0B0E14] dark:via-emerald-950/85 dark:to-[#0B0E14] classic:from-[#FBF5E8] classic:via-[#EFE2CC] classic:to-[#E6D6BC]',
        type: 'spotlight',
        icon: Flame,
        eyebrow: 'MÁQUINA DE GOLES',
        participant: summary.goalMachine.participant,
        bigStat: summary.goalMachine.headline,
        detail: summary.goalMachine.detail,
      });
    }

    // 6. Récords de equipos por categoría
    if (summary.teamSubRecordsByCategory?.length > 0) {
      summary.teamSubRecordsByCategory.forEach((rec) => {
        list.push({
          id: `team-records-${rec.category}`,
          themeBg:
            'from-sky-50 via-white to-indigo-50 dark:from-[#0B0E14] dark:via-sky-950/85 dark:to-[#0B0E14] classic:from-[#FBF5E8] classic:via-[#EFE2CC] classic:to-[#E6D6BC]',
          type: 'team_records',
          eyebrow: `EQUIPOS HISTÓRICOS · ${rec.category.toUpperCase()}`,
          title: `Récords en ${rec.category}`,
          best: rec.bestAttackTeam,
          worst: rec.mostConcededTeam,
        });
      });
    }

    // 7. Impacto en equipos por categoría
    if (summary.categoryTeamImpact?.length > 0) {
      summary.categoryTeamImpact.forEach((imp) => {
        list.push({
          id: `impact-${imp.category}`,
          themeBg:
            'from-emerald-50 via-white to-rose-50 dark:from-[#0B0E14] dark:via-slate-900 dark:to-[#0B0E14] classic:from-[#FBF5E8] classic:via-[#EFE2CC] classic:to-[#E6D6BC]',
          type: 'team_impact',
          eyebrow: `IMPACTO EN EQUIPOS · ${imp.category.toUpperCase()}`,
          title: `¿A quién querés en tu equipo en ${imp.category}?`,
          impact: imp,
        });
      });
    }

    // 8. Mayor Paternidad
    if (summary.biggestDaddy) {
      list.push({
        id: 'daddy',
        themeBg:
          'from-violet-50 via-white to-fuchsia-50 dark:from-[#0B0E14] dark:via-purple-950/85 dark:to-[#0B0E14] classic:from-[#FBF5E8] classic:via-[#EFE2CC] classic:to-[#E6D6BC]',
        type: 'daddy',
        eyebrow: 'MAYOR PATERNIDAD',
        daddy: summary.biggestDaddy,
      });
    }

    // 8b. Factor Clutch (Hombre de Finales)
    if (summary.clutchKing) {
      list.push({
        id: 'clutch-king',
        themeBg:
          'from-amber-50 via-white to-yellow-50 dark:from-[#0B0E14] dark:via-amber-950/80 dark:to-[#0B0E14] classic:from-[#FAF7F0] classic:via-[#F3E8D0] classic:to-[#EFE7D6]',
        type: 'spotlight',
        icon: Crown,
        eyebrow: 'HOMBRE DE FINALES · CLUTCH',
        participant: summary.clutchKing.participant,
        bigStat: summary.clutchKing.headline,
        detail: summary.clutchKing.detail,
      });
    }

    // 8c. Mejor Química de Dupla
    if (summary.bestSynergy) {
      list.push({
        id: 'best-synergy',
        themeBg:
          'from-emerald-50 via-white to-cyan-50 dark:from-[#0B0E14] dark:via-emerald-950/80 dark:to-[#0B0E14] classic:from-[#FAF7F0] classic:via-[#ECE4D5] classic:to-[#F1EADF]',
        type: 'spotlight',
        icon: Sparkles,
        eyebrow: 'MEJOR QUÍMICA DE DUPLA',
        participant: summary.bestSynergy.playerA,
        titleOverride: `${summary.bestSynergy.playerA.name} & ${summary.bestSynergy.playerB.name}`,
        bigStat: summary.bestSynergy.headline,
        detail: summary.bestSynergy.detail,
      });
    }

    // 9. Cuchara de Madera
    if (summary.customWoodenSpoons?.length > 0) {
      const ws = summary.customWoodenSpoons[0];
      list.push({
        id: ws.key,
        themeBg:
          'from-rose-50 via-white to-orange-50 dark:from-[#0B0E14] dark:via-rose-950/85 dark:to-[#0B0E14] classic:from-[#FBF5E8] classic:via-[#EFE2CC] classic:to-[#E6D6BC]',
        type: 'spotlight',
        icon: Utensils,
        eyebrow: `CUCHARA DE MADERA · ${ws.category.toUpperCase()} (${ws.modalityLabel.toUpperCase()})`,
        participant: ws.participant,
        titleOverride: ws.title,
        bigStat: ws.headline,
        detail: ws.detail,
      });
    } else if (summary.woodenSpoon) {
      list.push({
        id: 'wooden-spoon',
        themeBg:
          'from-rose-50 via-white to-orange-50 dark:from-[#0B0E14] dark:via-rose-950/85 dark:to-[#0B0E14] classic:from-[#FBF5E8] classic:via-[#EFE2CC] classic:to-[#E6D6BC]',
        type: 'spotlight',
        icon: Utensils,
        eyebrow: 'CUCHARA DE MADERA',
        participant: summary.woodenSpoon.participant,
        bigStat: summary.woodenSpoon.headline,
        detail: summary.woodenSpoon.detail,
      });
    }

    // 10. Cierre
    list.push({
      id: 'outro',
      themeBg:
        'from-emerald-50 via-white to-slate-100 dark:from-[#0B0E14] dark:via-emerald-950/90 dark:to-[#0B0E14] classic:from-[#FBF5E8] classic:via-[#EFE2CC] classic:to-[#E6D6BC]',
      type: 'outro',
      title: '¡Qué torneo se armó!',
      subtitle: tournament.name,
      champion: summary.podium?.[0]?.participant || null,
    });

    return list;
  }, [tournament, summary]);

  const goNext = useCallback(() => {
    setDirection(1);
    setCurrentIndex((prev) => {
      if (prev + 1 >= slides.length) {
        onClose();
        return prev;
      }
      return prev + 1;
    });
  }, [slides.length, onClose]);

  const goPrev = useCallback(() => {
    setDirection(-1);
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setCurrentIndex(0);
    setPaused(false);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || paused || slides.length === 0) return;
    const timer = setTimeout(goNext, SLIDE_DURATION_MS);
    return () => clearTimeout(timer);
  }, [isOpen, paused, currentIndex, slides.length, goNext]);

  useEffect(() => {
    if (!isOpen) return;
    const slide = slides[currentIndex];
    if (slide?.id === 'podium' || slide?.id === 'outro') {
      triggerChampionConfetti();
    }
  }, [isOpen, currentIndex, slides]);

  useEffect(() => {
    if (!isOpen) return;
    function onKey(e) {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') goNext();
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, goNext, goPrev]);

  if (typeof document === 'undefined' || !isOpen || slides.length === 0) {
    return null;
  }

  const slide = slides[currentIndex] || slides[0];

  return createPortal(
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/75 backdrop-blur-sm dark:bg-[#0B0E14]/95 classic:bg-[#1E4638]/85"
      >
        <div
          className={`relative flex h-[100dvh] w-full max-w-xl flex-col overflow-hidden bg-gradient-to-br text-slate-900 sm:h-[90dvh] sm:rounded-3xl sm:border sm:border-slate-200 sm:shadow-2xl dark:text-white dark:sm:border-white/10 classic:text-[#132E25] classic:sm:border classic:sm:border-[#184234]/20 classic:sm:shadow-2xl ${slide.themeBg}`}
        >
          {/* Escenario cinético animado */}
          <WrappedAmbientStage slideIndex={currentIndex} />

          {/* Barras de progreso */}
          <div className="relative z-20 flex gap-1.5 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
            {slides.map((s, idx) => (
              <div
                key={s.id}
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-900/15 dark:bg-white/20 classic:bg-[#184234]/15"
              >
                {idx < currentIndex ? (
                  <div className="h-full w-full bg-emerald-600 dark:bg-white classic:bg-[#184234]" />
                ) : idx === currentIndex ? (
                  <motion.div
                    key={`${s.id}-${paused ? 'paused' : 'run'}`}
                    initial={{ width: '0%' }}
                    animate={{ width: paused ? '50%' : '100%' }}
                    transition={{
                      duration: paused ? 0 : SLIDE_DURATION_MS / 1000,
                      ease: 'linear',
                    }}
                    className="h-full bg-emerald-600 dark:bg-[#CCFF00] classic:bg-[#C85A38]"
                  />
                ) : null}
              </div>
            ))}
          </div>

          {/* Controles superiores */}
          <div className="relative z-20 flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-600 dark:text-[#CCFF00] classic:text-[#C85A38]" />
              <span className="text-xs font-black tracking-widest text-slate-600 uppercase dark:text-white/80 classic:text-[#132E25]">
                Wrapped · {currentIndex + 1}/{slides.length}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/10 text-slate-800 transition hover:bg-slate-900/15 dark:bg-white/10 dark:text-white dark:hover:bg-white/20 classic:border classic:border-[#184234]/20 classic:bg-white/90 classic:text-[#132E25]"
                aria-label={paused ? 'Reanudar' : 'Pausar'}
              >
                {paused ? (
                  <Play className="h-4 w-4" />
                ) : (
                  <Pause className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/10 text-slate-800 transition hover:bg-slate-900/15 dark:bg-white/10 dark:text-white dark:hover:bg-white/20 classic:border classic:border-[#184234]/20 classic:bg-white/90 classic:text-[#132E25]"
                aria-label="Cerrar resumen animado"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Zonas táctiles izq / der */}
          <button
            type="button"
            onClick={goPrev}
            aria-label="Anterior"
            className="absolute inset-y-20 left-0 z-10 w-1/3 cursor-pointer bg-transparent"
          />
          <button
            type="button"
            onClick={goNext}
            aria-label="Siguiente"
            className="absolute inset-y-20 right-0 z-10 w-2/3 cursor-pointer bg-transparent"
          />

          {/* Contenido animado del slide */}
          <div className="relative z-0 flex flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-4 text-center">
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={slide.id}
                custom={direction}
                variants={SLIDE_VARIANTS}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ type: 'spring', stiffness: 290, damping: 26 }}
                className="flex w-full flex-col items-center"
              >
                {slide.type === 'intro' && (
                  <>
                    <div className="relative mb-6 flex items-center justify-center">
                      <motion.div
                        animate={{ scale: [1, 1.45, 1], opacity: [0.45, 0, 0.45] }}
                        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut' }}
                        className="absolute h-24 w-24 rounded-full bg-emerald-500/30 dark:bg-[#CCFF00]/25 classic:bg-[#C85A38]/25"
                      />
                      <motion.div
                        initial={{ scale: 0.4, rotate: -25 }}
                        animate={{ scale: 1, rotate: [0, -6, 6, 0] }}
                        transition={{
                          scale: { type: 'spring', stiffness: 360, damping: 16 },
                          rotate: { duration: 3, repeat: Infinity, ease: 'easeInOut' },
                        }}
                        className="relative flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-600/15 text-emerald-600 shadow-lg ring-2 ring-emerald-500/35 dark:bg-[#CCFF00]/15 dark:text-[#CCFF00] dark:ring-[#CCFF00]/45 classic:bg-[#C85A38] classic:text-white classic:ring-0"
                      >
                        <Trophy className="h-10 w-10" />
                      </motion.div>
                    </div>
                    <motion.p
                      initial={{ opacity: 0, letterSpacing: '0.08em' }}
                      animate={{ opacity: 1, letterSpacing: '0.26em' }}
                      transition={{ duration: 0.55, delay: 0.12 }}
                      className="text-xs font-black text-emerald-700 uppercase dark:text-[#CCFF00] classic:text-[#C85A38]"
                    >
                      RESUMEN ANIMADO
                    </motion.p>
                    <motion.h2
                      initial={{ opacity: 0, y: 24, scale: 0.9 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 20, delay: 0.22 }}
                      className="mt-3 text-3xl font-black tracking-tight uppercase sm:text-4xl"
                    >
                      {slide.title}
                    </motion.h2>
                    <motion.p
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: 0.38 }}
                      className="mt-3 text-sm font-medium text-slate-600 dark:text-white/75 classic:text-[#425E53]"
                    >
                      {slide.subtitle}
                    </motion.p>
                    <motion.p
                      animate={{ opacity: [0.45, 1, 0.45], x: [0, 4, 0] }}
                      transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                      className="mt-8 text-xs font-bold tracking-wider text-slate-400 uppercase dark:text-white/55 classic:text-[#425E53]"
                    >
                      Tocá para avanzar →
                    </motion.p>
                  </>
                )}

                {slide.type === 'podium' && (
                  <>
                    <motion.p
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="text-xs font-black tracking-[0.22em] text-amber-700 uppercase dark:text-amber-300 classic:text-[#C85A38]"
                    >
                      {slide.eyebrow}
                    </motion.p>
                    <motion.h2
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.08, type: 'spring', stiffness: 320 }}
                      className="mt-2 text-2xl font-black uppercase sm:text-3xl"
                    >
                      {slide.title}
                    </motion.h2>

                    <div className="mt-6 w-full space-y-3">
                      {slide.podium.map((p, i) => {
                        // Revelado dramático en cuenta regresiva: 3.º -> 2.º -> 1.º
                        const reverseOrder = Math.max(0, slide.podium.length - 1 - i);
                        const delaySec = 0.22 + reverseOrder * 0.35;

                        return (
                          <motion.div
                            key={p.participant.id}
                            initial={{ opacity: 0, y: 26, scale: p.place === 1 ? 0.84 : 0.92 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{
                              delay: delaySec,
                              type: 'spring',
                              stiffness: p.place === 1 ? 340 : 280,
                              damping: p.place === 1 ? 18 : 22,
                            }}
                            className={`relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border p-3.5 text-left ${
                              p.place === 1
                                ? 'border-amber-400 bg-amber-100/85 shadow-lg shadow-amber-500/20 dark:border-amber-400/60 dark:bg-amber-400/20 classic:border-[#C68B2C]/50 classic:bg-[#FBF0D1]'
                                : 'border-slate-200 bg-white/85 dark:border-white/15 dark:bg-white/10 classic:border-[#184234]/15 classic:bg-white'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <motion.span
                                initial={{ scale: 0, rotate: -30 }}
                                animate={{ scale: 1, rotate: 0 }}
                                transition={{ delay: delaySec + 0.12, type: 'spring', stiffness: 420 }}
                                className="text-2xl"
                              >
                                {p.place === 1 ? '🥇' : p.place === 2 ? '🥈' : '🥉'}
                              </motion.span>
                              <Avatar
                                name={p.participant.name}
                                url={resolveParticipantAvatar(p.participant)}
                                size="md"
                                highlight={p.place === 1}
                              />
                              <div className="min-w-0">
                                <p className="truncate text-base font-black">
                                  {p.participant.name}
                                </p>
                                <p className="truncate text-xs text-slate-600 dark:text-white/70 classic:text-[#425E53]">
                                  {p.subtext}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 font-mono text-lg font-black text-emerald-700 tabular-nums dark:text-[#CCFF00] classic:text-[#C85A38]">
                              {p.metric}
                            </span>
                          </motion.div>
                        );
                      })}
                    </div>
                  </>
                )}

                {slide.type === 'spotlight' && (
                  <>
                    <motion.div
                      initial={{ scale: 0, rotate: -20 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', stiffness: 380, damping: 18 }}
                      className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600/12 text-emerald-600 dark:bg-white/10 dark:text-[#CCFF00] classic:bg-[#C68B2C]/20 classic:text-[#7A4F0D]"
                    >
                      <slide.icon className="h-7 w-7" />
                    </motion.div>
                    <motion.p
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.08 }}
                      className="text-xs font-black tracking-[0.22em] text-emerald-700 uppercase dark:text-[#CCFF00] classic:text-[#C85A38]"
                    >
                      {slide.eyebrow}
                    </motion.p>
                    {slide.participant && (
                      <div className="relative my-5 flex items-center justify-center">
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ duration: 10, repeat: Infinity, ease: 'linear' }}
                          className="absolute h-28 w-28 rounded-full border-2 border-dashed border-emerald-400/50 dark:border-[#CCFF00]/45 classic:border-[#C85A38]/40"
                        />
                        <motion.div
                          initial={{ scale: 0.45, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ type: 'spring', stiffness: 320, damping: 17, delay: 0.16 }}
                          className="relative"
                        >
                          <Avatar
                            name={slide.participant?.name}
                            url={resolveParticipantAvatar(slide.participant)}
                            size="xl"
                            highlight
                          />
                        </motion.div>
                      </div>
                    )}
                    <motion.h2
                      initial={{ opacity: 0, y: 18, scale: 0.92 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ type: 'spring', stiffness: 320, damping: 20, delay: 0.26 }}
                      className={`text-3xl font-black tracking-tight uppercase ${!slide.participant ? 'mt-5' : ''}`}
                    >
                      {slide.titleOverride || slide.participant?.name}
                    </motion.h2>
                    <motion.p
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ type: 'spring', stiffness: 360, damping: 20, delay: 0.38 }}
                      className="mt-2.5 rounded-2xl border border-slate-200 bg-white/95 px-5 py-2 font-mono text-base font-black text-emerald-700 shadow-sm sm:text-lg dark:border-white/10 dark:bg-white/10 dark:text-[#CCFF00] classic:border-[#184234]/15 classic:bg-white classic:text-[#C85A38]"
                    >
                      {slide.bigStat}
                    </motion.p>
                    {slide.detail && (
                      <motion.p
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.48 }}
                        className="mt-3 max-w-sm text-xs leading-relaxed text-slate-600 dark:text-white/75 classic:text-[#425E53]"
                      >
                        {slide.detail}
                      </motion.p>
                    )}
                  </>
                )}

                {slide.type === 'team_records' && (
                  <>
                    <motion.p
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="text-xs font-black tracking-[0.22em] text-sky-700 uppercase dark:text-sky-300 classic:text-[#C85A38]"
                    >
                      {slide.eyebrow}
                    </motion.p>
                    <motion.h2
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.08 }}
                      className="mt-2 text-2xl font-black uppercase"
                    >
                      {slide.title}
                    </motion.h2>
                    <div className="mt-6 w-full space-y-3.5 text-left">
                      {slide.best && (
                        <motion.div
                          initial={{ opacity: 0, x: -32 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.18, type: 'spring', stiffness: 300, damping: 24 }}
                          className="rounded-2xl border border-emerald-300 bg-emerald-50/90 p-4 dark:border-emerald-400/40 dark:bg-emerald-500/15 classic:border-[#184234]/18 classic:bg-white"
                        >
                          <p className="flex items-center gap-1.5 text-[11px] font-black tracking-wider text-emerald-700 uppercase dark:text-emerald-300 classic:text-[#184234]">
                            <Flame className="h-4 w-4" />
                            <span>{slide.best.badgeText}</span>
                          </p>
                          <p className="mt-1 text-lg font-black">
                            {slide.best.teamName}
                          </p>
                          <p className="text-sm font-bold text-emerald-700 dark:text-[#CCFF00] classic:text-[#C85A38]">
                            {slide.best.headline}
                          </p>
                          <p className="mt-1 text-xs text-slate-600 dark:text-white/70 classic:text-[#425E53]">
                            {slide.best.detail}
                          </p>
                        </motion.div>
                      )}
                      {slide.worst && (
                        <motion.div
                          initial={{ opacity: 0, x: 32 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.34, type: 'spring', stiffness: 300, damping: 24 }}
                          className="rounded-2xl border border-rose-300 bg-rose-50/90 p-4 dark:border-rose-400/40 dark:bg-rose-500/15 classic:border-[#C85A38]/25 classic:bg-white"
                        >
                          <p className="flex items-center gap-1.5 text-[11px] font-black tracking-wider text-rose-700 uppercase dark:text-rose-300 classic:text-[#A62631]">
                            <ShieldAlert className="h-4 w-4" />
                            <span>{slide.worst.badgeText}</span>
                          </p>
                          <p className="mt-1 text-lg font-black">
                            {slide.worst.teamName}
                          </p>
                          <p className="text-sm font-bold text-rose-700 dark:text-rose-300 classic:text-[#A62631]">
                            {slide.worst.headline}
                          </p>
                          <p className="mt-1 text-xs text-slate-600 dark:text-white/70 classic:text-[#425E53]">
                            {slide.worst.detail}
                          </p>
                        </motion.div>
                      )}
                    </div>
                  </>
                )}

                {slide.type === 'team_impact' && (() => {
                  const lbl =
                    slide.impact.labels ||
                    getCategoryScoreLabels(slide.impact.category);
                  return (
                    <>
                      <p className="text-xs font-black tracking-[0.22em] text-emerald-700 uppercase dark:text-[#CCFF00] classic:text-[#C85A38]">
                        {slide.eyebrow}
                      </p>
                      <h2 className="mt-2 text-lg font-black uppercase sm:text-xl">
                        {slide.title}
                      </h2>
                      <div className="mt-4 w-full space-y-2.5 text-left">
                        {slide.impact.unbeatenLeaders?.length > 0 && (
                          <motion.div
                            initial={{ opacity: 0, y: 16 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.14, type: 'spring', stiffness: 320 }}
                            className="flex items-center gap-3 rounded-2xl border border-emerald-300 bg-emerald-50/90 p-3 dark:border-emerald-400/40 dark:bg-emerald-500/15 classic:border-[#184234]/18 classic:bg-white"
                          >
                            <TrendingUp className="h-5 w-5 shrink-0 text-emerald-600 dark:text-[#CCFF00] classic:text-[#184234]" />
                            <p className="text-xs leading-snug">
                              Con <strong>{formatNames(slide.impact.unbeatenLeaders)}</strong>, tu equipo tiene{' '}
                              <strong className="text-emerald-700 dark:text-[#CCFF00] classic:text-[#C85A38]">
                                {slide.impact.unbeatenLeaders[0].unbeatenPct}%
                              </strong>{' '}
                              de chances de <strong>no perder</strong>.
                            </p>
                          </motion.div>
                        )}

                        {slide.impact.winlessLeaders?.length > 0 && (
                          <motion.div
                            initial={{ opacity: 0, y: 16 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.26, type: 'spring', stiffness: 320 }}
                            className="flex items-center gap-3 rounded-2xl border border-rose-300 bg-rose-50/90 p-3 dark:border-rose-400/40 dark:bg-rose-500/15 classic:border-[#C85A38]/25 classic:bg-white"
                          >
                            <TrendingDown className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400 classic:text-[#A62631]" />
                            <p className="text-xs leading-snug">
                              Con <strong>{formatNames(slide.impact.winlessLeaders)}</strong>, tu equipo tiene{' '}
                              <strong className="text-rose-700 dark:text-rose-300 classic:text-[#A62631]">
                                {slide.impact.winlessLeaders[0].winlessPct}%
                              </strong>{' '}
                              de chances de <strong>no ganar</strong>.
                            </p>
                          </motion.div>
                        )}

                        {slide.impact.bestOffenseLeaders?.length > 0 && (
                          <motion.div
                            initial={{ opacity: 0, y: 16 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.38, type: 'spring', stiffness: 320 }}
                            className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50/90 p-3 dark:border-amber-400/40 dark:bg-amber-500/15 classic:border-[#C68B2C]/30 classic:bg-white"
                          >
                            <Flame className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-300 classic:text-[#C85A38]" />
                            <p className="text-xs leading-snug">
                              <strong>Portento Ofensivo:</strong> con{' '}
                              <strong>{formatNames(slide.impact.bestOffenseLeaders)}</strong> tu equipo {lbl.offenseVerb}{' '}
                              <strong className="font-mono">
                                {slide.impact.bestOffenseLeaders[0].avgTeamGf}
                              </strong>{' '}
                              {lbl.forShort}/PJ.
                            </p>
                          </motion.div>
                        )}

                        {slide.impact.bestDefenseLeaders?.length > 0 && (
                          <motion.div
                            initial={{ opacity: 0, y: 16 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.5, type: 'spring', stiffness: 320 }}
                            className="flex items-center gap-3 rounded-2xl border border-sky-300 bg-sky-50/90 p-3 dark:border-sky-400/40 dark:bg-sky-500/15 classic:border-[#184234]/18 classic:bg-white"
                          >
                            <Shield className="h-5 w-5 shrink-0 text-sky-600 dark:text-sky-300 classic:text-[#184234]" />
                            <p className="text-xs leading-snug">
                              <strong>Portento Defensivo:</strong> con{' '}
                              <strong>{formatNames(slide.impact.bestDefenseLeaders)}</strong> tu equipo recibe solo{' '}
                              <strong className="font-mono">
                                {slide.impact.bestDefenseLeaders[0].avgTeamGc}
                              </strong>{' '}
                              {lbl.againstShort}/PJ.
                            </p>
                          </motion.div>
                        )}
                      </div>
                    </>
                  );
                })()}

                {slide.type === 'daddy' && (
                  <>
                    <p className="text-xs font-black tracking-[0.22em] text-violet-700 uppercase dark:text-fuchsia-300 classic:text-[#C85A38]">
                      {slide.eyebrow}
                    </p>
                    <div className="my-6 flex items-center justify-center gap-4">
                      <motion.div
                        initial={{ opacity: 0, x: -45, scale: 0.85 }}
                        animate={{ opacity: 1, x: 0, scale: 1 }}
                        transition={{ delay: 0.14, type: 'spring', stiffness: 320, damping: 20 }}
                        className="flex flex-col items-center"
                      >
                        <Avatar
                          name={slide.daddy.parent?.name}
                          url={resolveParticipantAvatar(slide.daddy.parent)}
                          size="lg"
                          highlight
                        />
                        <span className="mt-2 text-sm font-black">
                          {slide.daddy.parent?.name}
                        </span>
                      </motion.div>
                      <motion.span
                        initial={{ opacity: 0, scale: 0.3 }}
                        animate={{ opacity: 1, scale: [0.3, 1.25, 1] }}
                        transition={{ delay: 0.32, duration: 0.45 }}
                        className="font-mono text-2xl font-black text-emerald-700 dark:text-[#CCFF00] classic:text-[#C85A38]"
                      >
                        {slide.daddy.winsParent} - {slide.daddy.winsChild}
                      </motion.span>
                      <motion.div
                        initial={{ opacity: 0, x: 45, scale: 0.85 }}
                        animate={{ opacity: 0.78, x: 0, scale: 1 }}
                        transition={{ delay: 0.14, type: 'spring', stiffness: 320, damping: 20 }}
                        className="flex flex-col items-center"
                      >
                        <Avatar
                          name={slide.daddy.child?.name}
                          url={resolveParticipantAvatar(slide.daddy.child)}
                          size="lg"
                        />
                        <span className="mt-2 text-sm font-bold">
                          {slide.daddy.child?.name}
                        </span>
                      </motion.div>
                    </div>
                    <motion.p
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.44 }}
                      className="text-base font-extrabold"
                    >
                      {slide.daddy.headline}
                    </motion.p>
                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.56 }}
                      className="mt-2 text-xs text-slate-600 dark:text-white/75 classic:text-[#425E53]"
                    >
                      {slide.daddy.detail}
                    </motion.p>
                  </>
                )}

                {slide.type === 'outro' && (
                  <>
                    <motion.div
                      animate={{ y: [0, -8, 0], rotate: [0, -4, 4, 0] }}
                      transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                    >
                      <Medal className="mb-4 h-16 w-16 text-emerald-600 dark:text-[#CCFF00] classic:text-[#C85A38]" />
                    </motion.div>
                    <motion.h2
                      initial={{ opacity: 0, scale: 0.86 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                      className="text-3xl font-black uppercase"
                    >
                      {slide.title}
                    </motion.h2>
                    <p className="mt-2 text-sm text-slate-600 dark:text-white/75 classic:text-[#425E53]">
                      {slide.subtitle}
                    </p>
                    {slide.champion && (
                      <motion.div
                        initial={{ opacity: 0, y: 20, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ delay: 0.25, type: 'spring', stiffness: 320 }}
                        className="mt-6 flex items-center gap-3 rounded-2xl border border-amber-400/60 bg-amber-100/80 px-5 py-3 shadow-md dark:bg-amber-400/15 classic:border-[#C68B2C]/45 classic:bg-[#FBF0D1]"
                      >
                        <Avatar
                          name={slide.champion.name}
                          url={resolveParticipantAvatar(slide.champion)}
                          size="md"
                          highlight
                        />
                        <div className="text-left">
                          <p className="text-[10px] font-black tracking-wider text-amber-800 uppercase dark:text-amber-300 classic:text-[#7A4F0D]">
                            Líder actual
                          </p>
                          <p className="text-base font-black">
                            {slide.champion.name}
                          </p>
                        </div>
                      </motion.div>
                    )}
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      whileHover={{ scale: 1.03 }}
                      type="button"
                      onClick={onClose}
                      className="relative z-20 mt-8 rounded-2xl bg-emerald-600 px-6 py-3 text-xs font-black tracking-wider text-white uppercase shadow-lg dark:bg-[#CCFF00] dark:text-[#0B0E14] classic:bg-[#C85A38] classic:text-white"
                    >
                      Volver al torneo
                    </motion.button>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Navegación inferior */}
          <div className="relative z-20 flex items-center justify-between px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={goPrev}
              className="inline-flex h-10 items-center gap-1 rounded-xl bg-slate-900/10 px-3 text-xs font-bold text-slate-800 transition hover:bg-slate-900/15 disabled:opacity-30 dark:bg-white/10 dark:text-white dark:hover:bg-white/20 classic:border classic:border-[#184234]/20 classic:bg-white/90 classic:text-[#132E25]"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Anterior</span>
            </button>
            <button
              type="button"
              onClick={goNext}
              className="inline-flex h-10 items-center gap-1 rounded-xl bg-slate-900/10 px-3 text-xs font-bold text-slate-800 transition hover:bg-slate-900/15 dark:bg-white/10 dark:text-white dark:hover:bg-white/20 classic:border classic:border-[#184234]/20 classic:bg-white/90 classic:text-[#132E25]"
            >
              <span>
                {currentIndex + 1 >= slides.length ? 'Finalizar' : 'Siguiente'}
              </span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>,
    document.body
  );
}