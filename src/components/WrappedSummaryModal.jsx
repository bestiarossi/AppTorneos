import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Crown,
  Flame,
  Handshake,
  Medal,
  Pause,
  Play,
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
import Avatar from './Avatar';

const SLIDE_DURATION_MS = 6500;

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
      bg: 'from-slate-950 via-emerald-950 to-slate-950',
      accent: 'text-emerald-400',
      type: 'intro',
      title: tournament.name,
      subtitle: summary.progressLabel || 'Resumen oficial del torneo',
    });

    // 2. Podio
    if (summary.podium?.length > 0) {
      list.push({
        id: 'podium',
        bg: 'from-amber-950 via-slate-950 to-yellow-950',
        accent: 'text-amber-300',
        type: 'podium',
        eyebrow: 'LOS QUE MANDAN',
        title: 'El Podio del Torneo',
        podium: summary.podium,
      });
    }

    // 3. MVP
    if (summary.mvp) {
      list.push({
        id: 'mvp',
        bg: 'from-indigo-950 via-violet-950 to-slate-950',
        accent: 'text-amber-300',
        type: 'spotlight',
        icon: Star,
        eyebrow: 'MVP / MEJOR DESEMPEÑO',
        participant: summary.mvp.participant,
        bigStat: summary.mvp.headline,
        detail: summary.mvp.detail,
      });
    }

    // 4. Más títulos (custom)
    if (summary.extraAwards?.mostTitles) {
      list.push({
        id: 'most-titles',
        bg: 'from-yellow-950 via-amber-950 to-slate-950',
        accent: 'text-amber-300',
        type: 'spotlight',
        icon: Crown,
        eyebrow: 'REY DE COPAS',
        participant: summary.extraAwards.mostTitles.participant,
        bigStat: summary.extraAwards.mostTitles.headline,
        detail: summary.extraAwards.mostTitles.detail,
      });
    }

    // 5. Máquinas de Goles por categoría (custom) o clásico
    if (summary.categoryGoalMachines?.length > 0) {
      summary.categoryGoalMachines.forEach((gm) => {
        list.push({
          id: `gm-${gm.category}`,
          bg: 'from-emerald-950 via-teal-950 to-slate-950',
          accent: 'text-[#CCFF00]',
          type: 'spotlight',
          icon: Flame,
          eyebrow: `MÁQUINA DE GOLES · ${gm.category.toUpperCase()}`,
          participant: gm.participant,
          bigStat: `${gm.goals} ${gm.goals === 1 ? 'Gol' : 'Goles'}`,
          detail: gm.detail,
        });
      });
    } else if (summary.goalMachine) {
      list.push({
        id: 'goal-machine',
        bg: 'from-emerald-950 via-teal-950 to-slate-950',
        accent: 'text-[#CCFF00]',
        type: 'spotlight',
        icon: Flame,
        eyebrow: 'MÁQUINA DE GOLES',
        participant: summary.goalMachine.participant,
        bigStat: summary.goalMachine.headline,
        detail: summary.goalMachine.detail,
      });
    }

    // 6. Récords de equipos en subtorneos
    if (
      summary.teamSubRecords?.bestAttackTeam ||
      summary.teamSubRecords?.mostConcededTeam
    ) {
      list.push({
        id: 'team-records',
        bg: 'from-sky-950 via-slate-950 to-indigo-950',
        accent: 'text-sky-300',
        type: 'team_records',
        eyebrow: 'EQUIPOS HISTÓRICOS',
        title: 'Récords por Equipos',
        best: summary.teamSubRecords.bestAttackTeam,
        worst: summary.teamSubRecords.mostConcededTeam,
      });
    }

    // 7. Impacto en equipos por categoría
    if (summary.categoryTeamImpact?.length > 0) {
      summary.categoryTeamImpact.forEach((imp) => {
        list.push({
          id: `impact-${imp.category}`,
          bg: 'from-rose-950 via-slate-950 to-emerald-950',
          accent: 'text-rose-300',
          type: 'team_impact',
          eyebrow: `EFECTO EN EQUIPOS · ${imp.category.toUpperCase()}`,
          title: `¿A quién querés en tu equipo en ${imp.category}?`,
          impact: imp,
        });
      });
    }

    // 8. Mayor Paternidad
    if (summary.biggestDaddy) {
      list.push({
        id: 'daddy',
        bg: 'from-fuchsia-950 via-purple-950 to-slate-950',
        accent: 'text-fuchsia-300',
        type: 'daddy',
        eyebrow: 'MAYOR PATERNIDAD',
        daddy: summary.biggestDaddy,
      });
    }

    // 9. Cuchara de Madera
    if (summary.woodenSpoon) {
      list.push({
        id: 'wooden-spoon',
        bg: 'from-rose-950 via-red-950 to-slate-950',
        accent: 'text-rose-300',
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
      bg: 'from-slate-950 via-emerald-950 to-slate-950',
      accent: 'text-[#CCFF00]',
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

  // Auto-avance
  useEffect(() => {
    if (!isOpen || paused || slides.length === 0) return;
    const timer = setTimeout(goNext, SLIDE_DURATION_MS);
    return () => clearTimeout(timer);
  }, [isOpen, paused, currentIndex, slides.length, goNext]);

  // Confetti al llegar al podio o cierre
  useEffect(() => {
    if (!isOpen) return;
    const slide = slides[currentIndex];
    if (slide?.id === 'podium' || slide?.id === 'outro') {
      triggerChampionConfetti();
    }
  }, [isOpen, currentIndex, slides]);

  // Teclado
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
        className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950 text-white"
      >
        <div
          className={`relative flex h-[100dvh] w-full max-w-xl flex-col overflow-hidden bg-gradient-to-br sm:h-[90dvh] sm:rounded-3xl sm:border sm:border-white/15 sm:shadow-2xl ${slide.bg}`}
        >
          {/* Barras de progreso estilo Stories */}
          <div className="relative z-20 flex gap-1.5 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
            {slides.map((s, idx) => (
              <div
                key={s.id}
                className="h-1 flex-1 overflow-hidden rounded-full bg-white/20"
              >
                {idx < currentIndex ? (
                  <div className="h-full w-full bg-white" />
                ) : idx === currentIndex ? (
                  <motion.div
                    key={`${s.id}-${paused ? 'paused' : 'run'}`}
                    initial={{ width: '0%' }}
                    animate={{ width: paused ? '50%' : '100%' }}
                    transition={{
                      duration: paused ? 0 : SLIDE_DURATION_MS / 1000,
                      ease: 'linear',
                    }}
                    className="h-full bg-[#CCFF00]"
                  />
                ) : null}
              </div>
            ))}
          </div>

          {/* Controles superiores */}
          <div className="relative z-20 flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#CCFF00]" />
              <span className="text-xs font-black tracking-widest uppercase text-white/80">
                Wrapped · {currentIndex + 1}/{slides.length}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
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
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                aria-label="Cerrar resumen animado"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Zonas táctiles invisible izq / der */}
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
          <div className="relative z-0 flex flex-1 flex-col items-center justify-center px-6 py-4 text-center">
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
                      className="mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-[#CCFF00]/15 text-[#CCFF00] ring-2 ring-[#CCFF00]/40"
                    >
                      <Trophy className="h-10 w-10" />
                    </motion.div>
                    <p className="text-xs font-black tracking-[0.25em] text-[#CCFF00] uppercase">
                      RESUMEN ANIMADO
                    </p>
                    <h2 className="mt-3 text-3xl font-black tracking-tight uppercase sm:text-4xl">
                      {slide.title}
                    </h2>
                    <p className="mt-3 text-sm font-medium text-white/75">
                      {slide.subtitle}
                    </p>
                    <p className="mt-8 text-xs font-bold tracking-wider text-white/50 uppercase">
                      Tocá para avanzar →
                    </p>
                  </>
                )}

                {slide.type === 'podium' && (
                  <>
                    <p className={`text-xs font-black tracking-[0.22em] uppercase ${slide.accent}`}>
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
                              ? 'border-amber-400/60 bg-amber-400/20'
                              : 'border-white/15 bg-white/10'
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
                              <p className="truncate text-xs text-white/70">
                                {p.subtext}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-lg font-black text-[#CCFF00] tabular-nums">
                            {p.metric}
                          </span>
                        </motion.div>
                      ))}
                    </div>
                  </>
                )}

                {slide.type === 'spotlight' && (
                  <>
                    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-[#CCFF00]">
                      <slide.icon className="h-7 w-7" />
                    </div>
                    <p className={`text-xs font-black tracking-[0.22em] uppercase ${slide.accent}`}>
                      {slide.eyebrow}
                    </p>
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
                    <h2 className="text-3xl font-black tracking-tight uppercase">
                      {slide.participant?.name}
                    </h2>
                    <p className="mt-2 rounded-2xl bg-white/10 px-4 py-2 font-mono text-xl font-black text-[#CCFF00]">
                      {slide.bigStat}
                    </p>
                    {slide.detail && (
                      <p className="mt-3 max-w-sm text-xs leading-relaxed text-white/75">
                        {slide.detail}
                      </p>
                    )}
                  </>
                )}

                {slide.type === 'team_records' && (
                  <>
                    <p className={`text-xs font-black tracking-[0.22em] uppercase ${slide.accent}`}>
                      {slide.eyebrow}
                    </p>
                    <h2 className="mt-2 text-2xl font-black uppercase">
                      {slide.title}
                    </h2>
                    <div className="mt-6 w-full space-y-3.5 text-left">
                      {slide.best && (
                        <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/15 p-4">
                          <p className="flex items-center gap-1.5 text-[11px] font-black tracking-wider text-emerald-300 uppercase">
                            <Flame className="h-4 w-4" />
                            <span>Récord de Goles (Equipo)</span>
                          </p>
                          <p className="mt-1 text-lg font-black">
                            {slide.best.teamName}
                          </p>
                          <p className="text-sm font-bold text-[#CCFF00]">
                            {slide.best.headline}
                          </p>
                          <p className="mt-1 text-xs text-white/70">
                            {slide.best.detail}
                          </p>
                        </div>
                      )}
                      {slide.worst && (
                        <div className="rounded-2xl border border-rose-400/40 bg-rose-500/15 p-4">
                          <p className="flex items-center gap-1.5 text-[11px] font-black tracking-wider text-rose-300 uppercase">
                            <ShieldAlert className="h-4 w-4" />
                            <span>Equipo Más Goleado</span>
                          </p>
                          <p className="mt-1 text-lg font-black">
                            {slide.worst.teamName}
                          </p>
                          <p className="text-sm font-bold text-rose-300">
                            {slide.worst.headline}
                          </p>
                          <p className="mt-1 text-xs text-white/70">
                            {slide.worst.detail}
                          </p>
                        </div>
                      )}
                    </div>
                  </>
                )}

                {slide.type === 'team_impact' && (
                  <>
                    <p className={`text-xs font-black tracking-[0.22em] uppercase ${slide.accent}`}>
                      {slide.eyebrow}
                    </p>
                    <h2 className="mt-2 text-xl font-black uppercase">
                      {slide.title}
                    </h2>
                    <div className="mt-5 w-full space-y-3 text-left">
                      {slide.impact.mostWinner && (
                        <div className="flex items-center gap-3 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 p-3.5">
                          <Avatar
                            name={slide.impact.mostWinner.participant.name}
                            url={resolveParticipantAvatar(
                              slide.impact.mostWinner.participant
                            )}
                            size="md"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-1 text-[10px] font-black tracking-wider text-emerald-300 uppercase">
                              <TrendingUp className="h-3.5 w-3.5" />
                              <span>El Talismán</span>
                            </p>
                            <p className="text-xs leading-snug text-white">
                              Si tu equipo tiene a{' '}
                              <strong className="text-[#CCFF00]">
                                {slide.impact.mostWinner.participant.name}
                              </strong>
                              , tiene un{' '}
                              <strong className="text-[#CCFF00]">
                                {slide.impact.mostWinner.winPct}%
                              </strong>{' '}
                              de posibilidades de <strong>ganar</strong> (
                              {slide.impact.mostWinner.wins}G de{' '}
                              {slide.impact.mostWinner.pj} PJ).
                            </p>
                          </div>
                        </div>
                      )}

                      {slide.impact.mostLoser && (
                        <div className="flex items-center gap-3 rounded-2xl border border-rose-400/40 bg-rose-500/15 p-3.5">
                          <Avatar
                            name={slide.impact.mostLoser.participant.name}
                            url={resolveParticipantAvatar(
                              slide.impact.mostLoser.participant
                            )}
                            size="md"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-1 text-[10px] font-black tracking-wider text-rose-300 uppercase">
                              <TrendingDown className="h-3.5 w-3.5" />
                              <span>Factor Riesgo</span>
                            </p>
                            <p className="text-xs leading-snug text-white">
                              Si tu equipo tiene a{' '}
                              <strong className="text-rose-300">
                                {slide.impact.mostLoser.participant.name}
                              </strong>
                              , tiene un{' '}
                              <strong className="text-rose-300">
                                {slide.impact.mostLoser.lossPct}%
                              </strong>{' '}
                              de posibilidades de <strong>perder</strong> (
                              {slide.impact.mostLoser.losses}P de{' '}
                              {slide.impact.mostLoser.pj} PJ).
                            </p>
                          </div>
                        </div>
                      )}

                      {slide.impact.mostDrawer && (
                        <div className="flex items-center gap-3 rounded-2xl border border-sky-400/40 bg-sky-500/15 p-3.5">
                          <Avatar
                            name={slide.impact.mostDrawer.participant.name}
                            url={resolveParticipantAvatar(
                              slide.impact.mostDrawer.participant
                            )}
                            size="md"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-1 text-[10px] font-black tracking-wider text-sky-300 uppercase">
                              <Handshake className="h-3.5 w-3.5" />
                              <span>Rey del Empate</span>
                            </p>
                            <p className="text-xs leading-snug text-white">
                              Si tu equipo tiene a{' '}
                              <strong className="text-sky-300">
                                {slide.impact.mostDrawer.participant.name}
                              </strong>
                              , tiene un{' '}
                              <strong className="text-sky-300">
                                {slide.impact.mostDrawer.drawPct}%
                              </strong>{' '}
                              de posibilidades de <strong>empatar</strong> (
                              {slide.impact.mostDrawer.draws}E de{' '}
                              {slide.impact.mostDrawer.pj} PJ).
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}

                {slide.type === 'daddy' && (
                  <>
                    <p className={`text-xs font-black tracking-[0.22em] uppercase ${slide.accent}`}>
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
                      <span className="font-mono text-2xl font-black text-[#CCFF00]">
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
                    <p className="mt-2 text-xs text-white/75">
                      {slide.daddy.detail}
                    </p>
                  </>
                )}

                {slide.type === 'outro' && (
                  <>
                    <Medal className="mb-4 h-14 w-14 text-[#CCFF00]" />
                    <h2 className="text-3xl font-black uppercase">
                      {slide.title}
                    </h2>
                    <p className="mt-2 text-sm text-white/75">
                      {slide.subtitle}
                    </p>
                    {slide.champion && (
                      <div className="mt-6 flex items-center gap-3 rounded-2xl border border-amber-400/50 bg-amber-400/15 px-5 py-3">
                        <Avatar
                          name={slide.champion.name}
                          url={resolveParticipantAvatar(slide.champion)}
                          size="md"
                          highlight
                        />
                        <div className="text-left">
                          <p className="text-[10px] font-black tracking-wider text-amber-300 uppercase">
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
                      className="relative z-20 mt-8 rounded-2xl bg-[#CCFF00] px-6 py-3 text-xs font-black tracking-wider text-slate-950 uppercase shadow-lg"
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
              className="inline-flex h-10 items-center gap-1 rounded-xl bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20 disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Anterior</span>
            </button>
            <button
              type="button"
              onClick={goNext}
              className="inline-flex h-10 items-center gap-1 rounded-xl bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20"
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