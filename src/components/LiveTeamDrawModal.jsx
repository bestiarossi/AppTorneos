import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Eye,
  FastForward,
  Gauge,
  Layers,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { resolveParticipantAvatar } from '../utils/avatarUpload';
import { triggerChampionConfetti } from '../utils/confetti';
import { getPotBadgeColor } from '../utils/potBalancer';
import {
  playRouletteTickSound,
  playScoreSound,
} from '../utils/soundEffects';
import Avatar from './Avatar';

const TEAM_ACCENT_COLORS = [
  'border-emerald-400/70 bg-emerald-500/10 text-emerald-700 dark:border-[#CCFF00]/50 dark:bg-[#CCFF00]/10 dark:text-[#CCFF00] classic:border-[#184234]/30 classic:bg-[#184234]/10 classic:text-[#132E25]',
  'border-sky-400/70 bg-sky-500/10 text-sky-700 dark:border-[#2563EB]/60 dark:bg-[#2563EB]/15 dark:text-blue-300 classic:border-[#C85A38]/35 classic:bg-[#C85A38]/12 classic:text-[#9C3E22]',
  'border-amber-400/70 bg-amber-500/10 text-amber-800 dark:border-amber-400/50 dark:bg-amber-400/12 dark:text-amber-300 classic:border-[#C68B2C]/40 classic:bg-[#C68B2C]/18 classic:text-[#7A4F0D]',
  'border-violet-400/70 bg-violet-500/10 text-violet-700 dark:border-violet-400/50 dark:bg-violet-500/15 dark:text-violet-300 classic:border-[#6B4E71]/35 classic:bg-[#6B4E71]/12 classic:text-[#4F3554]',
  'border-rose-400/70 bg-rose-500/10 text-rose-700 dark:border-rose-400/50 dark:bg-rose-500/15 dark:text-rose-300 classic:border-[#B84A4A]/35 classic:bg-[#B84A4A]/12 classic:text-[#8E3333]',
  'border-cyan-400/70 bg-cyan-500/10 text-cyan-800 dark:border-cyan-400/50 dark:bg-cyan-500/15 dark:text-cyan-300 classic:border-[#24634D]/35 classic:bg-[#24634D]/12 classic:text-[#184234]',
];

function getBallShortLabel(name = '') {
  const clean = String(name || '').trim();
  if (!clean) return '?';
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 3).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

/**
 * Bolillero de vidrio estilo sorteo oficial FIFA con bolillas 3D y apertura de papelito
 */
function FifaDrawBowl({
  remainingItems = [],
  isSpinning = false,
  rouletteLocked = false,
  rouletteName = '',
  potLabel = null,
}) {
  const visibleBalls = remainingItems.slice(0, 10);

  return (
    <div className="relative mx-auto flex flex-col items-center justify-center py-2">
      {/* Reflectores de escenario FIFA */}
      <div className="pointer-events-none absolute -top-10 left-1/2 h-36 w-64 -translate-x-1/2 rounded-full bg-gradient-to-b from-amber-300/20 via-emerald-400/10 to-transparent blur-2xl dark:from-[#CCFF00]/20 classic:from-[#D9A441]/30" />

      {/* Apertura de Bolilla + Papelito FIFA cuando queda trabada */}
      <AnimatePresence mode="wait">
        {isSpinning && rouletteLocked ? (
          <motion.div
            key="fifa-ball-crack"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 420, damping: 22 }}
            className="relative flex h-36 w-full max-w-xs flex-col items-center justify-center sm:h-40"
          >
            {/* Destello radial dorado */}
            <motion.div
              initial={{ scale: 0.4, opacity: 0.9 }}
              animate={{ scale: 1.9, opacity: 0 }}
              transition={{ duration: 0.65, ease: 'easeOut' }}
              className="pointer-events-none absolute h-24 w-24 rounded-full bg-amber-300/50 blur-xl dark:bg-[#CCFF00]/50"
            />

            {/* Casquete superior de la bolilla abriéndose */}
            <motion.div
              initial={{ y: 12, rotate: 0 }}
              animate={{ y: -26, rotate: -14 }}
              transition={{ type: 'spring', stiffness: 320, damping: 20 }}
              className="h-7 w-16 rounded-t-full border border-amber-200/70 bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 shadow-lg dark:border-[#CCFF00]/70 dark:from-[#E6FF80] dark:via-[#CCFF00] dark:to-emerald-600"
            />

            {/* Papelito oficial FIFA desplegándose */}
            <motion.div
              initial={{ scaleX: 0.1, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ delay: 0.08, type: 'spring', stiffness: 380, damping: 24 }}
              className="relative z-10 my-1 flex min-w-[210px] items-center justify-center rounded-lg border-2 border-amber-300 bg-white px-5 py-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
            >
              <span className="absolute inset-y-0 left-0 w-2 rounded-l-md bg-gradient-to-b from-amber-400 to-amber-600 dark:from-[#CCFF00] dark:to-emerald-500 classic:from-[#C85A38] classic:to-[#C68B2C]" />
              <span className="truncate pl-2 text-lg font-black tracking-wider text-slate-950 uppercase sm:text-2xl">
                {rouletteName || '...'}
              </span>
            </motion.div>

            {/* Casquete inferior de la bolilla abriéndose */}
            <motion.div
              initial={{ y: -12, rotate: 0 }}
              animate={{ y: 24, rotate: 12 }}
              transition={{ type: 'spring', stiffness: 320, damping: 20 }}
              className="h-7 w-16 rounded-b-full border border-amber-300/60 bg-gradient-to-t from-amber-700 via-amber-500 to-amber-300 shadow-lg dark:border-[#CCFF00]/60 dark:from-emerald-800 dark:via-emerald-500 dark:to-[#CCFF00]"
            />
          </motion.div>
        ) : (
          <motion.div
            key="fifa-glass-bowl"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="relative flex flex-col items-center"
          >
            {/* Boca superior del bolillero de cristal */}
            <div className="h-2.5 w-24 rounded-full border border-white/35 bg-white/15 shadow-inner backdrop-blur-sm sm:w-28" />

            {/* Esfera de cristal del bolillero */}
            <motion.div
              animate={
                isSpinning
                  ? {
                      rotate: [0, -3, 3, -2, 2, 0],
                      scale: [1, 1.025, 0.99, 1.02, 1],
                    }
                  : { rotate: 0, scale: 1 }
              }
              transition={
                isSpinning
                  ? { duration: 0.45, repeat: Infinity, ease: 'easeInOut' }
                  : { duration: 0.3 }
              }
              className="relative -mt-1 flex h-32 w-36 items-center justify-center overflow-hidden rounded-[46%] border-2 border-white/25 bg-gradient-to-br from-white/18 via-white/5 to-slate-950/60 shadow-[inset_0_8px_24px_rgba(255,255,255,0.22),0_18px_40px_rgba(0,0,0,0.45)] backdrop-blur-xs sm:h-36 sm:w-44"
            >
              {/* Reflejo curvo del cristal */}
              <div className="pointer-events-none absolute top-2 left-4 h-12 w-6 rotate-[22deg] rounded-full bg-white/25 blur-[2px]" />

              {/* Bolillas 3D girando adentro */}
              <div className="relative h-full w-full">
                {visibleBalls.map((item, idx) => {
                  const angle = (idx / Math.max(1, visibleBalls.length)) * Math.PI * 2;
                  const radiusX = 28 + (idx % 3) * 14;
                  const radiusY = 18 + (idx % 2) * 14;
                  const baseX = Math.cos(angle) * radiusX;
                  const baseY = 12 + Math.sin(angle) * radiusY;

                  return (
                    <motion.div
                      key={item.participantId}
                      animate={
                        isSpinning
                          ? {
                              x: [
                                baseX,
                                -baseX * 0.9,
                                Math.sin(angle + 1.4) * 42,
                                baseX * 0.7,
                                baseX,
                              ],
                              y: [
                                baseY,
                                -22 + (idx % 3) * 10,
                                20 - (idx % 2) * 14,
                                -14,
                                baseY,
                              ],
                              rotate: [0, 180, 360],
                            }
                          : {
                              x: baseX,
                              y: baseY,
                              rotate: 0,
                            }
                      }
                      transition={
                        isSpinning
                          ? {
                              duration: 0.7 + (idx % 4) * 0.14,
                              repeat: Infinity,
                              ease: 'easeInOut',
                            }
                          : { type: 'spring', stiffness: 180, damping: 18 }
                      }
                      style={{
                        left: '50%',
                        top: '50%',
                        marginLeft: -15,
                        marginTop: -15,
                      }}
                      className="absolute flex h-[30px] w-[30px] items-center justify-center rounded-full border border-white/60 bg-[radial-gradient(circle_at_30%_28%,#fff7d6_0%,#f5b83d_48%,#a16207_100%)] text-[9px] font-black text-slate-950 shadow-[0_4px_10px_rgba(0,0,0,0.45)] dark:bg-[radial-gradient(circle_at_30%_28%,#f4ffcc_0%,#CCFF00_50%,#3f6212_100%)] classic:bg-[radial-gradient(circle_at_30%_28%,#fff6e6_0%,#D9A441_52%,#9C3E22_100%)]"
                      title={item.name}
                    >
                      {getBallShortLabel(item.name)}
                    </motion.div>
                  );
                })}
              </div>

              {/* Etiqueta del Bombo grabada en el vidrio */}
              {potLabel && (
                <span className="pointer-events-none absolute bottom-1.5 rounded-full bg-slate-950/65 px-2.5 py-0.5 text-[9px] font-black tracking-widest text-amber-300 uppercase backdrop-blur-xs dark:text-[#CCFF00]">
                  {potLabel}
                </span>
              )}
            </motion.div>

            {/* Base metálica del bolillero */}
            <div className="-mt-1.5 h-3 w-20 rounded-b-xl border border-white/20 bg-gradient-to-r from-slate-700 via-slate-400 to-slate-700 shadow-md" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const SPEED_OPTIONS = [
  {
    id: 'slow',
    label: 'Lento',
    steps: 18,
    baseDelay: 75,
    maxDelay: 320,
    lockBeat: 760,
    autoPause: 1800,
  },
  {
    id: 'normal',
    label: 'Normal',
    steps: 14,
    baseDelay: 58,
    maxDelay: 230,
    lockBeat: 580,
    autoPause: 1150,
  },
  {
    id: 'fast',
    label: 'Rápido',
    steps: 9,
    baseDelay: 45,
    maxDelay: 140,
    lockBeat: 360,
    autoPause: 550,
  },
];

function getFullscreenElement() {
  if (typeof document === 'undefined') return null;
  return (
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.mozFullScreenElement ||
    document.msFullscreenElement ||
    null
  );
}

function supportsNativeFullscreen() {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement;
  return Boolean(
    el &&
      (el.requestFullscreen ||
        el.webkitRequestFullscreen ||
        el.mozRequestFullScreen ||
        el.msRequestFullscreen)
  );
}

export default function LiveTeamDrawModal({
  isOpen,
  onClose,
  isSpectator = false,
  remoteState = null,
  scopeName = '',
  teams = [],
  participants = [],
  targetAssignments = {},
  potMap = null,
  potSetName = '',
  onBroadcastState,
  onRequestReroll,
  onConfirmDraw,
}) {
  const [revealedCount, setRevealedCount] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [rouletteName, setRouletteName] = useState('');
  const [rouletteLocked, setRouletteLocked] = useState(false);
  const [spinningTeamName, setSpinningTeamName] = useState('');
  const [lastRevealed, setLastRevealed] = useState(null);
  const [autoPlay, setAutoPlay] = useState(false);
  const [speedId, setSpeedId] = useState('normal');
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);

  const timersRef = useRef([]);
  const autoTimerRef = useRef(null);
  const lastRemoteSpinKeyRef = useRef(null);
  const spectatorConfettiFiredRef = useRef(null);
  const lastStartedBroadcastRef = useRef(null);
  const modalRootRef = useRef(null);

  const canUseFullscreen = useMemo(() => supportsNativeFullscreen(), []);

  useEffect(() => {
    function handleFsChange() {
      setIsNativeFullscreen(Boolean(getFullscreenElement()));
    }
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    document.addEventListener('mozfullscreenchange', handleFsChange);
    document.addEventListener('MSFullscreenChange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
      document.removeEventListener('mozfullscreenchange', handleFsChange);
      document.removeEventListener('MSFullscreenChange', handleFsChange);
    };
  }, []);

  async function toggleNativeFullscreen() {
    try {
      if (!getFullscreenElement()) {
        const target = modalRootRef.current || document.documentElement;
        if (target.requestFullscreen) {
          await target.requestFullscreen();
        } else if (target.webkitRequestFullscreen) {
          target.webkitRequestFullscreen();
        } else if (target.mozRequestFullScreen) {
          target.mozRequestFullScreen();
        } else if (target.msRequestFullscreen) {
          target.msRequestFullscreen();
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        } else if (document.mozCancelFullScreen) {
          document.mozCancelFullScreen();
        } else if (document.msExitFullscreen) {
          document.msExitFullscreen();
        }
      }
    } catch {
      // Fallback silencioso
    }
  }

  const effectiveTeams = useMemo(
    () => (isSpectator ? remoteState?.teams || [] : teams),
    [isSpectator, remoteState, teams]
  );

  const effectivePotSetName = isSpectator
    ? remoteState?.potSetName || ''
    : potSetName;

  const effectiveScopeName = isSpectator
    ? remoteState?.scopeName || ''
    : scopeName;

  const effectiveSpeedId = isSpectator
    ? remoteState?.speedId || 'normal'
    : speedId;

  const activeSpeed = useMemo(
    () =>
      SPEED_OPTIONS.find((s) => s.id === effectiveSpeedId) || SPEED_OPTIONS[1],
    [effectiveSpeedId]
  );

  const participantMap = useMemo(
    () => new Map(participants.map((p) => [p.id, p])),
    [participants]
  );

  const teamMap = useMemo(
    () => new Map(effectiveTeams.map((t) => [t.id, t])),
    [effectiveTeams]
  );

  const drawQueue = useMemo(() => {
    if (isSpectator) {
      return Array.isArray(remoteState?.queue) ? remoteState.queue : [];
    }

    const items = participants
      .filter((p) => Boolean(targetAssignments[p.id]))
      .map((p) => ({
        participantId: p.id,
        name: p.name,
        avatarUrl: resolveParticipantAvatar(p),
        teamId: targetAssignments[p.id],
        potNumber: potMap?.get(p.id) ?? 999,
      }));

    if (potMap && potMap.size > 0) {
      items.sort((a, b) => a.potNumber - b.potNumber);
    }

    return items;
  }, [isSpectator, remoteState, participants, targetAssignments, potMap]);

  const totalToDraw = drawQueue.length;
  const effectiveRevealedCount = isSpectator
    ? Math.min(remoteState?.revealedCount ?? 0, totalToDraw)
    : revealedCount;
  const isFinished = totalToDraw > 0 && effectiveRevealedCount >= totalToDraw;

  const getTeamStageLabel = useCallback(
    (teamId, revealedLimit) => {
      const captain = drawQueue
        .slice(0, revealedLimit)
        .find((item) => item.teamId === teamId);
      if (captain?.name) {
        return `Equipo de ${captain.name}`;
      }
      return teamMap.get(teamId)?.name || 'Equipo';
    },
    [drawQueue, teamMap]
  );

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
    if (autoTimerRef.current) {
      clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
  }, []);

  const emitBroadcast = useCallback(
    (overrides = {}) => {
      if (isSpectator || !onBroadcastState) return;
      onBroadcastState({
        active: true,
        scopeName: scopeName || '',
        potSetName: potSetName || '',
        teams: effectiveTeams,
        queue: drawQueue,
        revealedCount,
        spinningIndex: null,
        speedId,
        updatedAt: new Date().toISOString(),
        ...overrides,
      });
    },
    [
      isSpectator,
      onBroadcastState,
      scopeName,
      potSetName,
      effectiveTeams,
      drawQueue,
      revealedCount,
      speedId,
    ]
  );

  useEffect(() => {
    if (isSpectator) return;
    clearTimers();
    if (!isOpen) {
      lastStartedBroadcastRef.current = null;
      return;
    }

    setRevealedCount(0);
    setIsSpinning(false);
    setRouletteName('');
    setRouletteLocked(false);
    setSpinningTeamName('');
    setLastRevealed(null);
    setAutoPlay(false);
  }, [isOpen, targetAssignments, isSpectator, clearTimers]);

  useEffect(() => {
    if (isSpectator || !isOpen || !onBroadcastState || drawQueue.length === 0) {
      return;
    }
    const startKey = JSON.stringify(targetAssignments);
    if (lastStartedBroadcastRef.current === startKey) return;
    lastStartedBroadcastRef.current = startKey;

    onBroadcastState({
      active: true,
      drawId: `draw-${Date.now()}`,
      scopeName: scopeName || '',
      potSetName: potSetName || '',
      teams: effectiveTeams,
      queue: drawQueue,
      revealedCount: 0,
      spinningIndex: null,
      speedId,
      updatedAt: new Date().toISOString(),
    });
  }, [
    isSpectator,
    isOpen,
    onBroadcastState,
    drawQueue,
    targetAssignments,
    scopeName,
    potSetName,
    effectiveTeams,
    speedId,
  ]);

  const runRouletteAnimation = useCallback(
    (indexToReveal, speedObj, onComplete) => {
      const nextItem = drawQueue[indexToReveal];
      if (!nextItem) return;

      const winnerName = nextItem.name || 'Jugador';
      const targetTeamName = getTeamStageLabel(nextItem.teamId, indexToReveal);
      const remainingNames = drawQueue
        .slice(indexToReveal)
        .map((item) => item.name || 'Jugador');
      const otherNames = remainingNames.filter((n) => n !== winnerName);

      clearTimers();
      setIsSpinning(true);
      setRouletteLocked(false);
      setSpinningTeamName(targetTeamName);

      const totalSteps = remainingNames.length <= 1 ? 3 : speedObj.steps;
      const sequence = [];
      for (let i = 0; i < totalSteps - 1; i += 1) {
        if (otherNames.length > 0) {
          const pool =
            remainingNames.length > 1 ? remainingNames : [winnerName];
          let pick = pool[i % pool.length];
          if (i === totalSteps - 2 && pick === winnerName) {
            pick = otherNames[i % otherNames.length];
          }
          sequence.push(pick);
        } else {
          sequence.push(winnerName);
        }
      }
      sequence.push(winnerName);

      let elapsed = 0;
      sequence.forEach((candidateName, stepIdx) => {
        const progress = stepIdx / Math.max(1, sequence.length - 1);
        const stepDelay = Math.round(
          speedObj.baseDelay +
            (speedObj.maxDelay - speedObj.baseDelay) * progress * progress
        );

        const tId = setTimeout(() => {
          setRouletteName(candidateName);
          const isFinalStep = stepIdx === sequence.length - 1;
          playRouletteTickSound(isFinalStep);
          if (isFinalStep) {
            setRouletteLocked(true);
          }
        }, elapsed);

        timersRef.current.push(tId);
        elapsed += stepDelay;
      });

      const finishId = setTimeout(() => {
        setIsSpinning(false);
        setRouletteName('');
        setRouletteLocked(false);
        setSpinningTeamName('');
        playScoreSound();
        onComplete?.(nextItem);
      }, elapsed + speedObj.lockBeat);

      timersRef.current.push(finishId);
    },
    [drawQueue, clearTimers, getTeamStageLabel]
  );

  useEffect(() => {
    if (!isSpectator || !isOpen || !remoteState) return;

    const spinIdx = remoteState.spinningIndex;
    const spinKey =
      spinIdx !== null && spinIdx !== undefined
        ? `${remoteState.drawId || ''}-${spinIdx}`
        : null;

    if (spinKey && lastRemoteSpinKeyRef.current !== spinKey) {
      lastRemoteSpinKeyRef.current = spinKey;
      const remoteSpeed =
        SPEED_OPTIONS.find((s) => s.id === remoteState.speedId) ||
        SPEED_OPTIONS[1];
      runRouletteAnimation(spinIdx, remoteSpeed, (item) => {
        setLastRevealed(item);
      });
    } else if (spinIdx === null || spinIdx === undefined) {
      const rCount = remoteState.revealedCount ?? 0;
      if (rCount > 0 && drawQueue[rCount - 1]) {
        setLastRevealed(drawQueue[rCount - 1]);
      } else {
        setLastRevealed(null);
      }

      if (
        totalToDraw > 0 &&
        rCount >= totalToDraw &&
        spectatorConfettiFiredRef.current !== (remoteState.drawId || 'done')
      ) {
        spectatorConfettiFiredRef.current = remoteState.drawId || 'done';
        triggerChampionConfetti();
      }
    }
  }, [isSpectator, isOpen, remoteState, drawQueue, totalToDraw, runRouletteAnimation]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
      clearTimers();
    };
  }, [isOpen, clearTimers]);

  const drawNextPlayer = useCallback(() => {
    if (isSpectator || isSpinning || revealedCount >= totalToDraw) return;

    emitBroadcast({ spinningIndex: revealedCount });

    runRouletteAnimation(revealedCount, activeSpeed, (revealedItem) => {
      const nextCount = revealedCount + 1;
      setRevealedCount(nextCount);
      setLastRevealed(revealedItem);
      emitBroadcast({
        revealedCount: nextCount,
        spinningIndex: null,
      });

      if (nextCount >= totalToDraw) {
        setAutoPlay(false);
        triggerChampionConfetti();
      }
    });
  }, [
    isSpectator,
    isSpinning,
    revealedCount,
    totalToDraw,
    activeSpeed,
    emitBroadcast,
    runRouletteAnimation,
  ]);

  useEffect(() => {
    if (isSpectator || !isOpen || !autoPlay || isSpinning || isFinished) return;

    autoTimerRef.current = setTimeout(() => {
      drawNextPlayer();
    }, activeSpeed.autoPause);

    return () => {
      if (autoTimerRef.current) {
        clearTimeout(autoTimerRef.current);
        autoTimerRef.current = null;
      }
    };
  }, [
    isSpectator,
    isOpen,
    autoPlay,
    isSpinning,
    isFinished,
    revealedCount,
    activeSpeed.autoPause,
    drawNextPlayer,
  ]);

  function handleSkipToEnd() {
    if (isSpectator) return;
    clearTimers();
    setIsSpinning(false);
    setAutoPlay(false);
    setRouletteName('');
    setRouletteLocked(false);
    setSpinningTeamName('');
    setRevealedCount(totalToDraw);
    setLastRevealed(drawQueue[totalToDraw - 1] || null);
    playScoreSound();
    emitBroadcast({ revealedCount: totalToDraw, spinningIndex: null });
    triggerChampionConfetti();
  }

  function exitFsSafe() {
    if (getFullscreenElement()) {
      document.exitFullscreen?.().catch(() => {});
      document.webkitExitFullscreen?.();
    }
  }

  function handleCloseModal() {
    clearTimers();
    exitFsSafe();
    if (!isSpectator && onBroadcastState) {
      onBroadcastState(null);
    }
    onClose?.();
  }

  function handleConfirm() {
    clearTimers();
    exitFsSafe();
    if (!isSpectator && onBroadcastState) {
      onBroadcastState(null);
    }
    onConfirmDraw?.(targetAssignments);
    onClose?.();
  }

  const revealedByTeam = useMemo(() => {
    const map = new Map(effectiveTeams.map((t) => [t.id, []]));
    drawQueue.slice(0, effectiveRevealedCount).forEach((item) => {
      const list = map.get(item.teamId);
      if (list) list.push(item);
    });
    return map;
  }, [effectiveTeams, drawQueue, effectiveRevealedCount]);

  const currentNextItem = drawQueue[effectiveRevealedCount] || null;
  const remainingQueueItems = useMemo(() => {
    const rest = drawQueue.slice(effectiveRevealedCount);
    if (currentNextItem && currentNextItem.potNumber < 999) {
      const samePot = rest.filter(
        (item) => item.potNumber === currentNextItem.potNumber
      );
      if (samePot.length > 0) return samePot;
    }
    return rest;
  }, [drawQueue, effectiveRevealedCount, currentNextItem]);
  const upcomingTeamName = currentNextItem
    ? getTeamStageLabel(currentNextItem.teamId, effectiveRevealedCount)
    : '';
  const lastRevealedTeamLabel = lastRevealed
    ? getTeamStageLabel(
        lastRevealed.teamId,
        Math.max(0, effectiveRevealedCount - 1)
      )
    : '';
  const activePotLabel =
    currentNextItem && currentNextItem.potNumber < 999
      ? `Bombo ${currentNextItem.potNumber}`
      : lastRevealed && lastRevealed.potNumber < 999
      ? `Bombo ${lastRevealed.potNumber}`
      : null;

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={modalRootRef}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[120] flex h-[100dvh] w-[100dvw] flex-col overflow-hidden bg-[var(--app-bg)] text-[var(--app-text)]"
        >
          {/* Header Pantalla Completa */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6 dark:border-white/[0.08] dark:bg-[#141923] classic:border-b-2 classic:border-[#1E4638] classic:bg-[#1E4638]">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 sm:h-10 sm:w-10 dark:bg-[#CCFF00] dark:text-[#0B0E14] classic:border-2 classic:border-[#FBF5E8] classic:bg-[#D46F4D] classic:text-[#FBF5E8]">
                {isSpectator ? (
                  <Radio className="h-5 w-5 animate-pulse" />
                ) : (
                  <Sparkles className="h-5 w-5" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-rose-600 uppercase dark:bg-[#CCFF00]/20 dark:text-[#CCFF00] classic:bg-[#D9A441] classic:text-[#1E4638]">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
                    {isSpectator
                      ? 'TRANSMISIÓN EN VIVO'
                      : onBroadcastState
                      ? '📡 Transmitiendo'
                      : '⚠️ Modo local'}
                  </span>
                  {effectivePotSetName && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300 classic:bg-[#FBF5E8]/20 classic:text-[#FBF5E8]">
                      <Layers className="h-3 w-3" />
                      {effectivePotSetName}
                    </span>
                  )}
                </div>
                <h2 className="truncate text-sm font-black tracking-tight text-slate-900 uppercase sm:text-lg dark:text-white classic:text-[#FBF5E8]">
                  Sorteo Oficial{effectiveScopeName ? ` · ${effectiveScopeName}` : ''}
                </h2>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {canUseFullscreen && (
                <button
                  type="button"
                  onClick={toggleNativeFullscreen}
                  title={
                    isNativeFullscreen
                      ? 'Salir de pantalla completa'
                      : 'Pantalla completa'
                  }
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-100/70 text-slate-600 transition hover:bg-slate-200/70 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 classic:border-[#FBF5E8]/30 classic:bg-[#285947] classic:text-[#FBF5E8]"
                >
                  {isNativeFullscreen ? (
                    <Minimize2 className="h-4 w-4" />
                  ) : (
                    <Maximize2 className="h-4 w-4" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={handleCloseModal}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-100/70 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-rose-500/20 dark:hover:text-rose-300 classic:border-[#FBF5E8]/30 classic:bg-[#285947] classic:text-[#FBF5E8]"
                aria-label="Cerrar sorteo"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Cuerpo: PC y Celular Horizontal */}
          <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 overflow-y-auto p-3 sm:p-5 lg:grid lg:grid-cols-12 lg:gap-6 lg:overflow-hidden max-lg:landscape:grid max-lg:landscape:grid-cols-12 max-lg:landscape:gap-3 max-lg:landscape:overflow-hidden">
            {/* Columna Izquierda: Bolillero */}
            <div className="flex flex-col justify-center lg:col-span-5 max-lg:landscape:col-span-5">
              <div className="relative flex flex-col justify-center overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-900 px-4 py-5 text-center text-white shadow-xl sm:px-6 sm:py-7 lg:h-full dark:border-white/[0.08] dark:bg-[#0B0E14] classic:border-2 classic:border-[#1E4638] classic:bg-[#1E4638]">
                <div className="pointer-events-none absolute -top-20 left-1/2 h-48 w-80 -translate-x-1/2 rounded-full bg-[#CCFF00]/15 blur-3xl classic:bg-[#D9A441]/25" />

                <div className="relative z-10 flex flex-col items-center">
                  <div className="mb-2.5 flex flex-wrap items-center justify-center gap-2">
                    <span className="rounded-full border border-white/15 bg-white/10 px-3 py-0.5 font-mono text-[11px] font-bold text-slate-200 tabular-nums">
                      {effectiveRevealedCount} / {totalToDraw} sorteados
                    </span>
                    {activePotLabel && !isFinished && (
                      <span className="rounded-full border border-amber-400/40 bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300 uppercase">
                        {activePotLabel}
                      </span>
                    )}
                  </div>

                  {!isFinished && (isSpinning || upcomingTeamName) && (
                    <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#CCFF00]/40 bg-[#CCFF00]/15 px-4 py-1 text-xs font-black tracking-wider text-[#CCFF00] uppercase classic:border-[#D9A441] classic:bg-[#D9A441]/20 classic:text-[#FBF5E8]">
                      <Users className="h-3.5 w-3.5" />
                      <span>
                        {isSpinning
                          ? `Al ${spinningTeamName} va...`
                          : `Siguiente para ${upcomingTeamName}`}
                      </span>
                    </div>
                  )}

                  {/* Bolillero de cristal 3D estilo FIFA */}
                  {!isFinished && (
                    <FifaDrawBowl
                      remainingItems={remainingQueueItems}
                      isSpinning={isSpinning}
                      rouletteLocked={rouletteLocked}
                      rouletteName={rouletteName}
                      potLabel={activePotLabel}
                    />
                  )}

                  <div className="flex min-h-[76px] w-full max-w-md flex-col items-center justify-center sm:min-h-[88px] max-lg:landscape:min-h-[60px]">
                    <AnimatePresence mode="wait">
                      {isSpinning ? (
                        <motion.div
                          key="spinning"
                          initial={{ opacity: 0, scale: 0.92 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 1.06 }}
                          className="flex flex-col items-center"
                        >
                          <span className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                            {rouletteLocked
                              ? '¡Bolilla abierta!'
                              : 'Mezclando bolillas en vivo...'}
                          </span>
                          {!rouletteLocked && (
                            <motion.p
                              key={rouletteName}
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.08 }}
                              className="mt-1 text-xl font-black tracking-tight text-white uppercase sm:text-3xl max-lg:landscape:text-lg"
                            >
                              {rouletteName || '...'}
                            </motion.p>
                          )}
                        </motion.div>
                      ) : isFinished ? (
                        <motion.div
                          key="finished"
                          initial={{ opacity: 0, scale: 0.85 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ type: 'spring', stiffness: 360, damping: 22 }}
                          className="flex flex-col items-center py-4"
                        >
                          <span className="rounded-full bg-[#CCFF00] px-3.5 py-1 text-[11px] font-black tracking-wider text-[#0B0E14] uppercase classic:bg-[#C68B2C] classic:text-white">
                            ¡Sorteo Completado!
                          </span>
                          <p className="mt-2.5 text-xl font-black tracking-tight text-white uppercase sm:text-2xl max-lg:landscape:text-base">
                            Todos los equipos están listos
                          </p>
                        </motion.div>
                      ) : lastRevealed ? (
                        <motion.div
                          key={`revealed-${lastRevealed.participantId}`}
                          initial={{ opacity: 0, scale: 0.84, y: 12 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.92 }}
                          transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                          className="flex w-full items-center justify-center"
                        >
                          <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 backdrop-blur-md">
                            <Avatar
                              name={lastRevealed.name || ''}
                              url={
                                lastRevealed.avatarUrl ||
                                resolveParticipantAvatar(
                                  participantMap.get(lastRevealed.participantId)
                                )
                              }
                              size="md"
                              highlight
                            />
                            <div className="text-left">
                              <p className="text-lg font-black tracking-tight text-white uppercase sm:text-2xl max-lg:landscape:text-base">
                                {lastRevealed.name}
                              </p>
                              <p className="mt-0.5 text-[11px] font-extrabold tracking-wider text-[#CCFF00] uppercase classic:text-[#F3DFA8]">
                                ✓ Asignado a {lastRevealedTeamLabel}
                              </p>
                            </div>
                          </div>
                        </motion.div>
                      ) : (
                        <motion.div
                          key="ready"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="flex flex-col items-center"
                        >
                          <p className="text-base font-extrabold tracking-tight text-white uppercase sm:text-xl max-lg:landscape:text-sm">
                            {isSpectator
                              ? 'Esperando al administrador...'
                              : '¿Listos para el sorteo oficial?'}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-300">
                            {isSpectator
                              ? 'Vas a ver cada bolilla abrirse en tiempo real.'
                              : 'Tocá Sacar bolilla o activá Automático.'}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Nombres actualmente dentro del bolillero */}
                  {!isFinished && remainingQueueItems.length > 0 && (
                    <div className="mt-2.5 w-full max-w-md border-t border-white/10 pt-2.5">
                      <p className="mb-1.5 text-[9px] font-extrabold tracking-widest text-slate-400 uppercase">
                        En el bolillero ({remainingQueueItems.length})
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-1">
                        {remainingQueueItems.slice(0, 12).map((item) => {
                          const isHighlighted =
                            isSpinning && rouletteName === item.name;
                          return (
                            <span
                              key={item.participantId}
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition-all ${
                                isHighlighted
                                  ? 'scale-105 bg-[#CCFF00] text-[#0B0E14] shadow-sm classic:bg-[#D9A441] classic:text-[#132E25]'
                                  : 'bg-white/10 text-slate-200'
                              }`}
                            >
                              {item.name}
                            </span>
                          );
                        })}
                        {remainingQueueItems.length > 12 && (
                          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-slate-400">
                            +{remainingQueueItems.length - 12}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {!isSpectator && !isFinished && (
                    <div className="mt-4 flex flex-col items-center gap-2.5">
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          disabled={isSpinning}
                          onClick={drawNextPlayer}
                          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#CCFF00] px-4 py-2 text-xs font-black tracking-wider text-[#0B0E14] uppercase shadow-lg shadow-[#CCFF00]/20 transition hover:bg-[#d9ff33] disabled:opacity-50 classic:border-2 classic:border-[#FBF5E8] classic:bg-[#D46F4D] classic:text-[#FBF5E8] classic:shadow-none"
                        >
                          <Sparkles className="h-4 w-4" />
                          <span>
                            {revealedCount === 0
                              ? 'Sacar primera'
                              : 'Sacar siguiente'}
                          </span>
                        </motion.button>

                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          onClick={() => setAutoPlay((prev) => !prev)}
                          className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-extrabold tracking-wider uppercase transition ${
                            autoPlay
                              ? 'border-amber-400/60 bg-amber-400/20 text-amber-200'
                              : 'border-white/15 bg-white/10 text-white hover:bg-white/15'
                          }`}
                        >
                          {autoPlay ? (
                            <>
                              <Pause className="h-3.5 w-3.5" />
                              <span>Pausar</span>
                            </>
                          ) : (
                            <>
                              <Play className="h-3.5 w-3.5" />
                              <span>Auto</span>
                            </>
                          )}
                        </motion.button>

                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          onClick={handleSkipToEnd}
                          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-slate-300 transition hover:bg-white/10 hover:text-white"
                        >
                          <FastForward className="h-3.5 w-3.5" />
                          <span>Todo</span>
                        </motion.button>
                      </div>

                      <div className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
                        <span className="inline-flex items-center gap-1 px-2 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                          <Gauge className="h-3 w-3" />
                          <span className="hidden sm:inline">Velocidad</span>
                        </span>
                        {SPEED_OPTIONS.map((opt) => {
                          const active = speedId === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setSpeedId(opt.id)}
                              className={`min-h-[28px] rounded-lg px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide uppercase transition ${
                                active
                                  ? 'bg-[#CCFF00] text-[#0B0E14] classic:bg-[#D9A441] classic:text-[#1E4638]'
                                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {isSpectator && (
                    <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold text-slate-200">
                      <Eye className="h-3.5 w-3.5 text-[#CCFF00]" />
                      <span>Modo espectador en vivo</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Columna Derecha: Grilla de Equipos */}
            <div className="lg:col-span-7 lg:overflow-y-auto lg:pr-1 max-lg:landscape:col-span-7 max-lg:landscape:overflow-y-auto">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {effectiveTeams.map((team, idx) => {
                  const members = revealedByTeam.get(team.id) || [];
                  const accentClass =
                    TEAM_ACCENT_COLORS[idx % TEAM_ACCENT_COLORS.length];
                  const isTargetNow =
                    !isFinished &&
                    (isSpinning
                      ? spinningTeamName ===
                        getTeamStageLabel(team.id, effectiveRevealedCount)
                      : currentNextItem?.teamId === team.id);
                  const isJustUpdated =
                    lastRevealed?.teamId === team.id && !isSpinning;

                  return (
                    <motion.div
                      key={team.id}
                      layout
                      animate={
                        isJustUpdated ? { scale: [1, 1.03, 1] } : { scale: 1 }
                      }
                      transition={{ duration: 0.3 }}
                      className={`rounded-2xl border p-3.5 transition ${
                        isTargetNow
                          ? 'border-emerald-400 bg-emerald-50/50 shadow-md dark:border-[#CCFF00]/65 dark:bg-[#CCFF00]/[0.07] classic:border-2 classic:border-[#D46F4D] classic:bg-[#FBF5E8]'
                          : 'border-slate-200/90 bg-white/85 dark:border-white/[0.08] dark:bg-[#141923] classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8]'
                      }`}
                    >
                      <div className="mb-2.5 flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-extrabold tracking-tight uppercase ${accentClass}`}
                        >
                          <Users className="h-3.5 w-3.5" />
                          <span className="truncate">{team.name}</span>
                        </span>
                        <span className="font-mono text-xs font-bold text-slate-500 tabular-nums dark:text-slate-400">
                          {members.length}
                        </span>
                      </div>

                      {members.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-200 py-4 text-center text-[11px] font-medium text-slate-400 dark:border-white/10">
                          Esperando bolillas...
                        </div>
                      ) : (
                        <ul className="space-y-1.5">
                          <AnimatePresence initial={false}>
                            {members.map((item) => (
                              <motion.li
                                key={item.participantId}
                                initial={{ opacity: 0, x: -12, scale: 0.9 }}
                                animate={{ opacity: 1, x: 0, scale: 1 }}
                                transition={{
                                  type: 'spring',
                                  stiffness: 420,
                                  damping: 26,
                                }}
                                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-slate-50/90 px-2.5 py-1.5 dark:border-white/[0.06] dark:bg-[#0B0E14] classic:border-[#1E4638]/20 classic:bg-[#EFE2CC]"
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  <Avatar
                                    name={item.name || ''}
                                    url={
                                      item.avatarUrl ||
                                      resolveParticipantAvatar(
                                        participantMap.get(item.participantId)
                                      )
                                    }
                                    size="xs"
                                  />
                                  <span className="truncate text-xs font-bold text-slate-900 dark:text-white classic:text-[#1E4638]">
                                    {item.name || 'Jugador'}
                                  </span>
                                </div>
                                {item.potNumber < 999 && (
                                  <span
                                    className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold ${getPotBadgeColor(
                                      item.potNumber
                                    )}`}
                                  >
                                    B{item.potNumber}
                                  </span>
                                )}
                              </motion.li>
                            ))}
                          </AnimatePresence>
                        </ul>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-t border-slate-200/80 bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 dark:border-white/[0.08] dark:bg-[#141923] classic:border-t-2 classic:border-[#1E4638] classic:bg-[#EFE2CC]">
            {isSpectator ? (
              <>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 classic:text-[#315E4E]">
                  Los resultados se sincronizan automáticamente en vivo.
                </span>
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-white/[0.1] dark:bg-white/5 dark:text-slate-200"
                >
                  Cerrar vista
                </button>
              </>
            ) : (
              <>
                {onRequestReroll ? (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    disabled={isSpinning}
                    onClick={onRequestReroll}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-white/[0.1] dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8] classic:text-[#1E4638]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Sortear de nuevo</span>
                  </motion.button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-white/[0.1] dark:bg-white/5 dark:text-slate-300"
                  >
                    Cancelar
                  </button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    disabled={!isFinished}
                    onClick={handleConfirm}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-1.5 text-xs font-extrabold tracking-wider text-white uppercase shadow-md transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-[#CCFF00] dark:text-[#0B0E14] dark:hover:bg-[#d9ff33] classic:border-2 classic:border-[#1E4638] classic:bg-[#D46F4D] classic:text-[#FBF5E8] classic:shadow-[2px_2px_0_#1E4638]"
                  >
                    <Check className="h-4 w-4 stroke-[2.5]" />
                    <span>Confirmar equipos</span>
                  </motion.button>
                </div>
              </>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}