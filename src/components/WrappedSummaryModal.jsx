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

export default function WrappedSummaryModal({
  isOpen,
  tournament,
  summary,
  onClose,
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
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
    setCurrentIndex((prev) => {
      if (prev + 1 >= slides.length) {
        onClose();
        return prev;
      }
      return prev + 1;
    });
  }, [slides.length, onClose]);

  const goPrev = useCallback(() => {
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
          className={`relative flex h-[100dvh] w-full max-w-xl flex-col overflow-hidden bg-gradient-to-br text-slate-900 sm:h-[90dvh] sm:rounded-3xl sm:border sm:border-slate-200 sm:shadow-2xl dark:text-white dark:sm:border-white/10 classic:text-[#1E4638] classic:sm:border-2 classic:sm:border-[#1E4638] classic:sm:shadow-[6px_6px_0_#1E4638] ${slide.themeBg}`}
        >
          {/* Barras de progreso */}
          <div className="relative z-20 flex gap-1.5 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
            {slides.map((s, idx) => (
              <div
                key={s.id}
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-900/15 dark:bg-white/20 classic:bg-[#1E4638]/20"
              >
                {idx < currentIndex ? (
                  <div className="h-full w-full bg-emerald-600 dark:bg-white classic:bg-[#1E4638]" />
                ) : idx === currentIndex ? (
                  <motion.div
                    key={`${s.id}-${paused ? 'paused' : 'run'}`}
                    initial={{ width: '0%' }}
                    animate={{ width: paused ? '50%' : '100%' }}
                    transition={{
                      duration: paused ? 0 : SLIDE_DURATION_MS / 1000,
                      ease: 'linear',
                    }}
                    className="h-full bg-emerald-600 dark:bg-[#CCFF00] classic:bg-[#D46F4D]"
                  />
                ) : null}
              </div>
            ))}
          </div>

          {/* Controles superiores */}
          <div className="relative z-20 flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-600 dark:text-[#CCFF00] classic:text-[#D46F4D]" />
              <span className="text-xs font-black tracking-widest uppercase text-slate-600 dark:text-white/80 classic:text-[#1E4638]">
                Wrapped · {currentIndex + 1}/{slides.length}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/10 text-slate-800 transition hover:bg-slate-900/15 dark:bg-white/10 dark:text-white dark:hover:bg-white/20 classic:border classic:border-[#1E4638] classic:bg-[#FBF5E8] classic:text-[#1E4638]"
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
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/10 text-slate-800 transition hover:bg-slate-900/15 dark:bg-white/10 dark:text-white dark:hover:bg-white/20 classic:border classic:border-[#1E4638] classic:bg-[#FBF5E8] classic:text-[#1E4638]"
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
            <AnimatePresence mode="wait">
              <motion.div
                key={slide.id}
                initial={{ opacity: 0, scale: 0.92, y: 24 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 1.05, y: -20 }}
                transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                className="flex w-full flex-col items-center"
              >
                {slide.type === 'intro' && (
                  <>
                    <motion.div
                      animate={{ rotate: [0, -6, 6, 0], scale: [1, 1.08, 1] }}
                      transition={{ duration: 2.2, repeat: Infinity }}
                      className="mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-600/15 text-emerald-600 ring-2 ring-emerald-500/35 dark:bg-[#CCFF00]/15 dark:text-[#CCFF00] dark:ring-[#CCFF00]/40 classic:border-2 classic:border-[#1E4638] classic:bg-[#D46F4D] classic:text-[#FBF5E8] classic:ring-0"
                    >
                      <Trophy className="h-10 w-10" />
                    </motion.div>
                    <p className="text-xs font-black tracking-[0.25em] text-emerald-700 uppercase dark:text-[#CCFF00] classic:text-[#D46F4D]">
                      RESUMEN ANIMADO
                    </p>
                    <h2 className="mt-3 text-3xl font-black tracking-tight uppercase sm:text-4xl">
                      {slide.title}
                    </h2>
                    <p className="mt-3 text-sm font-medium text-slate-600 dark:text-white/75 classic:text-[#315E4E]">
                      {slide.subtitle}
                    </p>
                    <p className="mt-8 text-xs font-bold tracking-wider text-slate-400 uppercase dark:text-white/50 classic:text-[#4C6B5E]">
                      Tocá para avanzar →
                    </p>
                  </>
                )}

                {slide.type === 'podium' && (
                  <>
                    <p className="text-xs font-black tracking-[0.22em] text-amber-700 uppercase dark:text-amber-300 classic:text-[#D46F4D]">
                      {slide.eyebrow}
                    </p>
                    <h2 className="mt-2 text-2xl font-black uppercase sm:text-3xl">
                      {slide.title}
                    </h2>

                    <div className="mt-6 w-full space-y-3">
                      {slide.podium.map((p, i) => (
                        <motion.div
                          key={p.participant.id}
                          initial={{ opacity: 0, x: -24 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.15 + i * 0.16 }}
                          className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left ${
                            p.place === 1
                              ? 'border-amber-400 bg-amber-100/80 dark:border-amber-400/60 dark:bg-amber-400/20 classic:border-2 classic:border-[#1E4638] classic:bg-[#D9A441]/40'
                              : 'border-slate-200 bg-white/85 dark:border-white/15 dark:bg-white/10 classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8]'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="text-2xl">
                              {p.place === 1 ? '🥇' : p.place === 2 ? '🥈' : '🥉'}
                            </span>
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
                              <p className="truncate text-xs text-slate-600 dark:text-white/70 classic:text-[#315E4E]">
                                {p.subtext}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-lg font-black text-emerald-700 tabular-nums dark:text-[#CCFF00] classic:text-[#D46F4D]">
                            {p.metric}
                          </span>
                        </motion.div>
                      ))}
                    </div>
                  </>
                )}

                {slide.type === 'spotlight' && (
                  <>
                    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600/12 text-emerald-600 dark:bg-white/10 dark:text-[#CCFF00] classic:border-2 classic:border-[#1E4638] classic:bg-[#D9A441]/35 classic:text-[#1E4638]">
                      <slide.icon className="h-7 w-7" />
                    </div>
                    <p className="text-xs font-black tracking-[0.22em] text-emerald-700 uppercase dark:text-[#CCFF00] classic:text-[#D46F4D]">
                      {slide.eyebrow}
                    </p>
                    {slide.participant && (
                      <motion.div
                        initial={{ scale: 0.8 }}
                        animate={{ scale: 1 }}
                        transition={{ type: 'spring', stiffness: 300, damping: 18, delay: 0.1 }}
                        className="my-5"
                      >
                        <Avatar
                          name={slide.participant?.name}
                          url={resolveParticipantAvatar(slide.participant)}
                          size="xl"
                          highlight
                        />
                      </motion.div>
                    )}
                    <h2 className={`text-3xl font-black tracking-tight uppercase ${!slide.participant ? 'mt-5' : ''}`}>
                      {slide.titleOverride || slide.participant?.name}
                    </h2>
                    <p className="mt-2 rounded-2xl border border-slate-200 bg-white/90 px-4 py-2 font-mono text-base font-black text-emerald-700 sm:text-lg dark:border-white/10 dark:bg-white/10 dark:text-[#CCFF00] classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8] classic:text-[#D46F4D]">
                      {slide.bigStat}
                    </p>
                    {slide.detail && (
                      <p className="mt-3 max-w-sm text-xs leading-relaxed text-slate-600 dark:text-white/75 classic:text-[#315E4E]">
                        {slide.detail}
                      </p>
                    )}
                  </>
                )}

                {slide.type === 'team_records' && (
                  <>
                    <p className="text-xs font-black tracking-[0.22em] text-sky-700 uppercase dark:text-sky-300 classic:text-[#D46F4D]">
                      {slide.eyebrow}
                    </p>
                    <h2 className="mt-2 text-2xl font-black uppercase">
                      {slide.title}
                    </h2>
                    <div className="mt-6 w-full space-y-3.5 text-left">
                      {slide.best && (
                        <div className="rounded-2xl border border-emerald-300 bg-emerald-50/90 p-4 dark:border-emerald-400/40 dark:bg-emerald-500/15 classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8]">
                          <p className="flex items-center gap-1.5 text-[11px] font-black tracking-wider text-emerald-700 uppercase dark:text-emerald-300 classic:text-[#1E4638]">
                            <Flame className="h-4 w-4" />
                            <span>{slide.best.badgeText}</span>
                          </p>
                          <p className="mt-1 text-lg font-black">
                            {slide.best.teamName}
                          </p>
                          <p className="text-sm font-bold text-emerald-700 dark:text-[#CCFF00] classic:text-[#D46F4D]">
                            {slide.best.headline}
                          </p>
                          <p className="mt-1 text-xs text-slate-600 dark:text-white/70 classic:text-[#315E4E]">
                            {slide.best.detail}
                          </p>
                        </div>
                      )}
                      {slide.worst && (
                        <div className="rounded-2xl border border-rose-300 bg-rose-50/90 p-4 dark:border-rose-400/40 dark:bg-rose-500/15 classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8]">
                          <p className="flex items-center gap-1.5 text-[11px] font-black tracking-wider text-rose-700 uppercase dark:text-rose-300 classic:text-[#9E2A2B]">
                            <ShieldAlert className="h-4 w-4" />
                            <span>{slide.worst.badgeText}</span>
                          </p>
                          <p className="mt-1 text-lg font-black">
                            {slide.worst.teamName}
                          </p>
                          <p className="text-sm font-bold text-rose-700 dark:text-rose-300 classic:text-[#9E2A2B]">
                            {slide.worst.headline}
                          </p>
                          <p className="mt-1 text-xs text-slate-600 dark:text-white/70 classic:text-[#315E4E]">
                            {slide.worst.detail}
                          </p>
                        </div>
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
                      <p className="text-xs font-black tracking-[0.22em] text-emerald-700 uppercase dark:text-[#CCFF00] classic:text-[#D46F4D]">
                        {slide.eyebrow}
                      </p>
                      <h2 className="mt-2 text-lg font-black uppercase sm:text-xl">
                        {slide.title}
                      </h2>
                      <div className="mt-4 w-full space-y-2.5 text-left">
                        {slide.impact.unbeatenLeaders?.length > 0 && (
                          <div className="flex items-center gap-3 rounded-2xl border border-emerald-300 bg-emerald-50/90 p-3 dark:border-emerald-400/40 dark:bg-emerald-500/15 classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8]">
                            <TrendingUp className="h-5 w-5 shrink-0 text-emerald-600 dark:text-[#CCFF00] classic:text-[#1E4638]" />
                            <p className="text-xs leading-snug">
                              Con <strong>{formatNames(slide.impact.unbeatenLeaders)}</strong>, tu equipo tiene{' '}
                              <strong className="text-emerald-700 dark:text-[#CCFF00] classic:text-[#D46F4D]">
                                {slide.impact.unbeatenLeaders[0].unbeatenPct}%
                              </strong>{' '}
                              de chances de <strong>no perder</strong>.
                            </p>
                          </div>
                        )}

                        {slide.impact.winlessLeaders?.length > 0 && (
                          <div className="flex items-center gap-3 rounded-2xl border border-rose-300 bg-rose-50/90 p-3 dark:border-rose-400/40 dark:bg-rose-500/15 classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8]">
                            <TrendingDown className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400 classic:text-[#9E2A2B]" />
                            <p className="text-xs leading-snug">
                              Con <strong>{formatNames(slide.impact.winlessLeaders)}</strong>, tu equipo tiene{' '}
                              <strong className="text-rose-700 dark:text-rose-300 classic:text-[#9E2A2B]">
                                {slide.impact.winlessLeaders[0].winlessPct}%
                              </strong>{' '}
                              de chances de <strong>no ganar</strong>.
                            </p>
                          </div>
                        )}

                        {slide.impact.bestOffenseLeaders?.length > 0 && (
                          <div className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50/90 p-3 dark:border-amber-400/40 dark:bg-amber-500/15 classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8]">
                            <Flame className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-300 classic:text-[#D46F4D]" />
                            <p className="text-xs leading-snug">
                              <strong>Portento Ofensivo:</strong> con{' '}
                              <strong>{formatNames(slide.impact.bestOffenseLeaders)}</strong> tu equipo {lbl.offenseVerb}{' '}
                              <strong className="font-mono">
                                {slide.impact.bestOffenseLeaders[0].avgTeamGf}
                              </strong>{' '}
                              {lbl.forShort}/PJ.
                            </p>
                          </div>
                        )}

                        {slide.impact.bestDefenseLeaders?.length > 0 && (
                          <div className="flex items-center gap-3 rounded-2xl border border-sky-300 bg-sky-50/90 p-3 dark:border-sky-400/40 dark:bg-sky-500/15 classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8]">
                            <Shield className="h-5 w-5 shrink-0 text-sky-600 dark:text-sky-300 classic:text-[#1E4638]" />
                            <p className="text-xs leading-snug">
                              <strong>Portento Defensivo:</strong> con{' '}
                              <strong>{formatNames(slide.impact.bestDefenseLeaders)}</strong> tu equipo recibe solo{' '}
                              <strong className="font-mono">
                                {slide.impact.bestDefenseLeaders[0].avgTeamGc}
                              </strong>{' '}
                              {lbl.againstShort}/PJ.
                            </p>
                          </div>
                        )}
                      </div>
                    </>
                  );
                })()}

                {slide.type === 'daddy' && (
                  <>
                    <p className="text-xs font-black tracking-[0.22em] text-violet-700 uppercase dark:text-fuchsia-300 classic:text-[#D46F4D]">
                      {slide.eyebrow}
                    </p>
                    <div className="my-6 flex items-center justify-center gap-4">
                      <div className="flex flex-col items-center">
                        <Avatar
                          name={slide.daddy.parent?.name}
                          url={resolveParticipantAvatar(slide.daddy.parent)}
                          size="lg"
                          highlight
                        />
                        <span className="mt-2 text-sm font-black">
                          {slide.daddy.parent?.name}
                        </span>
                      </div>
                      <span className="font-mono text-2xl font-black text-emerald-700 dark:text-[#CCFF00] classic:text-[#D46F4D]">
                        {slide.daddy.winsParent} - {slide.daddy.winsChild}
                      </span>
                      <div className="flex flex-col items-center opacity-75">
                        <Avatar
                          name={slide.daddy.child?.name}
                          url={resolveParticipantAvatar(slide.daddy.child)}
                          size="lg"
                        />
                        <span className="mt-2 text-sm font-bold">
                          {slide.daddy.child?.name}
                        </span>
                      </div>
                    </div>
                    <p className="text-base font-extrabold">
                      {slide.daddy.headline}
                    </p>
                    <p className="mt-2 text-xs text-slate-600 dark:text-white/75 classic:text-[#315E4E]">
                      {slide.daddy.detail}
                    </p>
                  </>
                )}

                {slide.type === 'outro' && (
                  <>
                    <Medal className="mb-4 h-14 w-14 text-emerald-600 dark:text-[#CCFF00] classic:text-[#D46F4D]" />
                    <h2 className="text-3xl font-black uppercase">
                      {slide.title}
                    </h2>
                    <p className="mt-2 text-sm text-slate-600 dark:text-white/75 classic:text-[#315E4E]">
                      {slide.subtitle}
                    </p>
                    {slide.champion && (
                      <div className="mt-6 flex items-center gap-3 rounded-2xl border border-amber-400/60 bg-amber-100/80 px-5 py-3 dark:bg-amber-400/15 classic:border-2 classic:border-[#1E4638] classic:bg-[#D9A441]/35">
                        <Avatar
                          name={slide.champion.name}
                          url={resolveParticipantAvatar(slide.champion)}
                          size="md"
                          highlight
                        />
                        <div className="text-left">
                          <p className="text-[10px] font-black tracking-wider text-amber-800 uppercase dark:text-amber-300 classic:text-[#1E4638]">
                            Líder actual
                          </p>
                          <p className="text-base font-black">
                            {slide.champion.name}
                          </p>
                        </div>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={onClose}
                      className="relative z-20 mt-8 rounded-2xl bg-emerald-600 px-6 py-3 text-xs font-black tracking-wider text-white uppercase shadow-lg dark:bg-[#CCFF00] dark:text-[#0B0E14] classic:border-2 classic:border-[#1E4638] classic:bg-[#D46F4D] classic:text-[#FBF5E8] classic:shadow-[3px_3px_0_#1E4638]"
                    >
                      Volver al torneo
                    </button>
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
              className="inline-flex h-10 items-center gap-1 rounded-xl bg-slate-900/10 px-3 text-xs font-bold text-slate-800 transition hover:bg-slate-900/15 disabled:opacity-30 dark:bg-white/10 dark:text-white dark:hover:bg-white/20 classic:border classic:border-[#1E4638] classic:bg-[#FBF5E8] classic:text-[#1E4638]"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Anterior</span>
            </button>
            <button
              type="button"
              onClick={goNext}
              className="inline-flex h-10 items-center gap-1 rounded-xl bg-slate-900/10 px-3 text-xs font-bold text-slate-800 transition hover:bg-slate-900/15 dark:bg-white/10 dark:text-white dark:hover:bg-white/20 classic:border classic:border-[#1E4638] classic:bg-[#FBF5E8] classic:text-[#1E4638]"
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