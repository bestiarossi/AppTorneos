import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  Clock,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Swords,
  Timer,
  Trophy,
  X,
} from 'lucide-react';
import { resolveParticipantAvatar } from '../utils/avatarUpload';
import {
  playScoreSound,
  playWhistleSound,
} from '../utils/soundEffects';
import { getSingleMatchWinner } from '../utils/tournamentEngine';
import Avatar from './Avatar';

const COUNTDOWN_PRESETS = [5, 10, 15, 20];

function formatClock(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function sumForIds(mapObj, ids) {
  return ids.reduce((acc, id) => acc + (Number(mapObj?.[id]) || 0), 0);
}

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

function cleanZeroEntries(obj) {
  const out = {};
  Object.entries(obj || {}).forEach(([k, v]) => {
    const n = Number(v) || 0;
    if (n > 0) out[k] = n;
  });
  return out;
}

function isTrucoCategory(categoryName) {
  return /truco/i.test(String(categoryName || ''));
}

/**
 * Un cuadrado de 1 a 5 palitos/fósforos clásicos de Truco
 */
function TrucoMatchbox({ count = 0 }) {
  const c = Math.max(0, Math.min(5, count));
  return (
    <svg
      viewBox="0 0 48 48"
      className="h-11 w-11 sm:h-12 sm:w-12"
      aria-label={`${c} puntos`}
    >
      {/* Guía tenue cuando está vacío */}
      <rect
        x="8"
        y="8"
        width="32"
        height="32"
        rx="2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeDasharray="3 3"
        className="text-slate-300/60 dark:text-white/10 classic:text-[#1E4638]/20"
      />
      {/* 1: Arriba */}
      {c >= 1 && (
        <g>
          <line
            x1="8"
            y1="8"
            x2="40"
            y2="8"
            stroke="currentColor"
            strokeWidth="4.2"
            strokeLinecap="round"
            className="text-amber-700 dark:text-[#CCFF00] classic:text-[#1E4638]"
          />
          <circle cx="40" cy="8" r="2.8" className="fill-rose-500 dark:fill-emerald-300 classic:fill-[#D46F4D]" />
        </g>
      )}
      {/* 2: Derecha */}
      {c >= 2 && (
        <g>
          <line
            x1="40"
            y1="8"
            x2="40"
            y2="40"
            stroke="currentColor"
            strokeWidth="4.2"
            strokeLinecap="round"
            className="text-amber-700 dark:text-[#CCFF00] classic:text-[#1E4638]"
          />
          <circle cx="40" cy="40" r="2.8" className="fill-rose-500 dark:fill-emerald-300 classic:fill-[#D46F4D]" />
        </g>
      )}
      {/* 3: Abajo */}
      {c >= 3 && (
        <g>
          <line
            x1="40"
            y1="40"
            x2="8"
            y2="40"
            stroke="currentColor"
            strokeWidth="4.2"
            strokeLinecap="round"
            className="text-amber-700 dark:text-[#CCFF00] classic:text-[#1E4638]"
          />
          <circle cx="8" cy="40" r="2.8" className="fill-rose-500 dark:fill-emerald-300 classic:fill-[#D46F4D]" />
        </g>
      )}
      {/* 4: Izquierda */}
      {c >= 4 && (
        <g>
          <line
            x1="8"
            y1="40"
            x2="8"
            y2="8"
            stroke="currentColor"
            strokeWidth="4.2"
            strokeLinecap="round"
            className="text-amber-700 dark:text-[#CCFF00] classic:text-[#1E4638]"
          />
          <circle cx="8" cy="8" r="2.8" className="fill-rose-500 dark:fill-emerald-300 classic:fill-[#D46F4D]" />
        </g>
      )}
      {/* 5: Diagonal */}
      {c >= 5 && (
        <g>
          <line
            x1="10"
            y1="38"
            x2="38"
            y2="10"
            stroke="currentColor"
            strokeWidth="4.2"
            strokeLinecap="round"
            className="text-emerald-600 dark:text-amber-300 classic:text-[#D46F4D]"
          />
          <circle cx="38" cy="10" r="2.8" className="fill-rose-600 dark:fill-white classic:fill-[#1E4638]" />
        </g>
      )}
    </svg>
  );
}

function TrucoColumn({ player, score, onDelta }) {
  const safeScore = Math.max(0, Number(score) || 0);
  const malas = Math.min(15, safeScore);
  const buenas = Math.max(0, Math.min(15, safeScore - 15));

  const malasBoxes = [0, 1, 2].map((i) => Math.max(0, Math.min(5, malas - i * 5)));
  const buenasBoxes = [0, 1, 2].map((i) =>
    Math.max(0, Math.min(5, buenas - i * 5))
  );

  return (
    <motion.div
      role="button"
      tabIndex={0}
      whileTap={{ scale: 0.985 }}
      onClick={() => onDelta(1)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onDelta(1);
        }
      }}
      aria-label={`Sumar 1 punto a ${player?.name || 'Jugador'}`}
      className="flex flex-1 cursor-pointer flex-col items-center justify-between rounded-2xl border border-slate-200/90 bg-slate-50/90 p-3 select-none transition active:border-emerald-400 active:bg-emerald-50/50 sm:p-4 dark:border-white/[0.08] dark:bg-[#0B0E14] dark:active:border-[#CCFF00]/50 classic:border classic:border-[#184234]/18 classic:bg-[#FAF7F0] classic:active:border-[#C85A38]"
    >
      {/* Nombre y puntaje numérico */}
      <div className="flex w-full flex-col items-center border-b border-slate-200/80 pb-2 text-center dark:border-white/[0.08] classic:border-[#184234]/15">
        <Avatar
          name={player?.name || 'Jugador'}
          url={resolveParticipantAvatar(player)}
          size="sm"
        />
        <span className="mt-1 max-w-full truncate text-xs font-black text-slate-900 uppercase sm:text-sm dark:text-white classic:text-[#132E25]">
          {player?.name || 'Jugador'}
        </span>
        <motion.span
          key={safeScore}
          initial={{ scale: 1.25 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 450, damping: 20 }}
          className="font-mono text-2xl font-black text-emerald-700 tabular-nums dark:text-[#CCFF00] classic:text-[#C85A38]"
        >
          {safeScore}
        </motion.span>
        <span className="text-[9px] font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500 classic:text-[#425E53]">
          Tocá este lado para +1
        </span>
      </div>

      {/* Palitos: Malas (1-15) + Línea divisoria + Buenas (16-30) */}
      <div className="my-2 flex w-full flex-1 flex-col items-center justify-center gap-2">
        <span className="text-[9px] font-black tracking-widest text-slate-400 uppercase">
          Malas ({malas})
        </span>
        <div className="flex flex-col items-center gap-1.5">
          {malasBoxes.map((cnt, idx) => (
            <TrucoMatchbox key={`m-${idx}`} count={cnt} />
          ))}
        </div>

        <div className="my-1 h-0.5 w-full max-w-[110px] rounded-full bg-slate-300 dark:bg-white/20 classic:bg-[#184234]/35" />

        <span className="text-[9px] font-black tracking-widest text-emerald-600 uppercase dark:text-[#CCFF00] classic:text-[#C85A38]">
          Buenas ({buenas})
        </span>
        <div className="flex flex-col items-center gap-1.5">
          {buenasBoxes.map((cnt, idx) => (
            <TrucoMatchbox key={`b-${idx}`} count={cnt} />
          ))}
        </div>
      </div>

      {/* Controles -1 / +1 */}
      <div className="mt-2 flex w-full items-center gap-2">
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          disabled={safeScore <= 0}
          onClick={(e) => {
            e.stopPropagation();
            onDelta(-1);
          }}
          className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 disabled:opacity-40 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 classic:border-[#184234]/20 classic:bg-white classic:text-[#132E25]"
          aria-label={`Restar 1 a ${player?.name}`}
        >
          <Minus className="h-5 w-5" />
        </motion.button>
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={(e) => {
            e.stopPropagation();
            onDelta(1);
          }}
          className="flex min-h-[44px] flex-[1.7] items-center justify-center gap-1 rounded-xl bg-emerald-600 text-base font-black text-white shadow-md hover:bg-emerald-700 dark:bg-[#CCFF00] dark:text-[#0B0E14] classic:bg-[#C85A38] classic:text-white"
          aria-label={`Sumar 1 a ${player?.name}`}
        >
          <Plus className="h-5 w-5 stroke-[2.8]" />
          <span>1</span>
        </motion.button>
      </div>
    </motion.div>
  );
}

export default function MatchResultModal({
  isOpen,
  match,
  siblingLeg,
  tournamentFormat,
  participantMap,
  leagueTiebreakerEnabled = false,
  enabledStats = [],
  teamAPlayers = [],
  teamBPlayers = [],
  categoryName = '',
  onClose,
  onSave,
  onReset,
}) {
  const [mode, setMode] = useState('exact');
  const [scoreAInput, setScoreAInput] = useState('0');
  const [scoreBInput, setScoreBInput] = useState('0');
  const [selectedWinnerOnly, setSelectedWinnerOnly] = useState(null);
  const [tiebreakerWinnerId, setTiebreakerWinnerId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [goalAllocations, setGoalAllocations] = useState({});
  const [assistAllocations, setAssistAllocations] = useState({});
  const [liveScorerPrompt, setLiveScorerPrompt] = useState(null);

  const [clockType, setClockType] = useState('stopwatch');
  const [countdownMinutes, setCountdownMinutes] = useState(10);
  const [customMinutesInput, setCustomMinutesInput] = useState('10');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [clockRunning, setClockRunning] = useState(false);
  const [liveEvents, setLiveEvents] = useState([]);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const clockIntervalRef = useRef(null);
  const dialogRef = useRef(null);
  const savedScrollYRef = useRef(0);

  const canUseFullscreen = useMemo(() => supportsNativeFullscreen(), []);
  const isTruco = useMemo(() => isTrucoCategory(categoryName), [categoryName]);
  const trackGoals = enabledStats.includes('goals');
  const trackAssists = enabledStats.includes('assists');

  const teamAIds = useMemo(() => teamAPlayers.map((p) => p.id), [teamAPlayers]);
  const teamBIds = useMemo(() => teamBPlayers.map((p) => p.id), [teamBPlayers]);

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
        const target = dialogRef.current || document.documentElement;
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

  useEffect(() => {
    if (!isOpen || !match) return;

    setError('');
    setSaving(false);
    setClockRunning(false);
    setElapsedSeconds(0);
    setLiveEvents([]);
    setLiveScorerPrompt(null);

    const existingEvents = match.player_events || {};
    setGoalAllocations({ ...(existingEvents.goals || {}) });
    setAssistAllocations({ ...(existingEvents.assists || {}) });

    if (match.status === 'completed') {
      if (match.score_a !== null && match.score_b !== null) {
        setMode('exact');
        setScoreAInput(String(match.score_a));
        setScoreBInput(String(match.score_b));
        setSelectedWinnerOnly(null);
        setTiebreakerWinnerId(
          match.winner_id || siblingLeg?.winner_id || null
        );
      } else {
        setMode('winner_only');
        setScoreAInput('0');
        setScoreBInput('0');
        if (match.is_draw && tournamentFormat === 'league') {
          setSelectedWinnerOnly('draw');
          setTiebreakerWinnerId(match.winner_id || null);
        } else if (
          match.is_draw &&
          tournamentFormat === 'knockout' &&
          siblingLeg
        ) {
          const sibWinner = getSingleMatchWinner(siblingLeg);
          const inferredLegWinner =
            sibWinner === match.participant_a_id
              ? match.participant_b_id
              : match.participant_a_id;
          setSelectedWinnerOnly(inferredLegWinner);
          setTiebreakerWinnerId(match.winner_id || null);
        } else {
          setSelectedWinnerOnly(match.winner_id || null);
          setTiebreakerWinnerId(siblingLeg?.winner_id || null);
        }
      }
    } else {
      setMode('exact');
      setScoreAInput('0');
      setScoreBInput('0');
      setSelectedWinnerOnly(null);
      setTiebreakerWinnerId(null);
    }
  }, [isOpen, match, siblingLeg, tournamentFormat]);

  // Motor del cronómetro / cuenta regresiva (solo si NO es Truco)
  useEffect(() => {
    if (!isOpen || !clockRunning || isTruco) {
      if (clockIntervalRef.current) {
        clearInterval(clockIntervalRef.current);
        clockIntervalRef.current = null;
      }
      return;
    }

    clockIntervalRef.current = setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        const limitSecs = Math.max(1, Number(countdownMinutes) || 1) * 60;
        if (clockType === 'countdown' && next >= limitSecs) {
          setClockRunning(false);
          playWhistleSound();
          return limitSecs;
        }
        return next;
      });
    }, 1000);

    return () => {
      if (clockIntervalRef.current) {
        clearInterval(clockIntervalRef.current);
        clockIntervalRef.current = null;
      }
    };
  }, [isOpen, clockRunning, clockType, countdownMinutes, isTruco]);

  // Preservar posición exacta de scroll al abrir y cerrar el modal
  useEffect(() => {
    if (!isOpen) return;
    savedScrollYRef.current = window.scrollY;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
      const y = savedScrollYRef.current;
      requestAnimationFrame(() => {
        window.scrollTo({ top: y, behavior: 'instant' });
      });
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape' && !saving) {
        if (liveScorerPrompt) {
          setLiveScorerPrompt(null);
        } else {
          onClose();
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, saving, liveScorerPrompt, onClose]);

  const playerA = match ? participantMap.get(match.participant_a_id) : null;
  const playerB = match ? participantMap.get(match.participant_b_id) : null;
  const isKnockout = tournamentFormat === 'knockout';
  const isTwoLegKnockout = isKnockout && Boolean(siblingLeg);

  const isNumericMode = mode === 'exact' || mode === 'live';

  const parsedA =
    scoreAInput.trim() === ''
      ? 0
      : Number.parseInt(scoreAInput.trim(), 10);
  const parsedB =
    scoreBInput.trim() === ''
      ? 0
      : Number.parseInt(scoreBInput.trim(), 10);
  const hasValidExactInputs =
    !Number.isNaN(parsedA) &&
    !Number.isNaN(parsedB) &&
    parsedA >= 0 &&
    parsedB >= 0;

  useEffect(() => {
    if (!isOpen || !trackGoals || !hasValidExactInputs) return;
    if (teamAPlayers.length === 1) {
      const pid = teamAPlayers[0].id;
      setGoalAllocations((prev) => {
        if (Number(prev[pid] || 0) === parsedA) return prev;
        return { ...prev, [pid]: parsedA };
      });
    }
    if (teamBPlayers.length === 1) {
      const pid = teamBPlayers[0].id;
      setGoalAllocations((prev) => {
        if (Number(prev[pid] || 0) === parsedB) return prev;
        return { ...prev, [pid]: parsedB };
      });
    }
  }, [isOpen, trackGoals, hasValidExactInputs, parsedA, parsedB, teamAPlayers, teamBPlayers]);

  const assignedGoalsA = sumForIds(goalAllocations, teamAIds);
  const assignedGoalsB = sumForIds(goalAllocations, teamBIds);
  const assignedAssistsA = sumForIds(assistAllocations, teamAIds);
  const assignedAssistsB = sumForIds(assistAllocations, teamBIds);

  function handleToggleGoalPlayer(side, playerId, delta = 1) {
    const maxGoals = side === 'a' ? parsedA : parsedB;
    const sideIds = side === 'a' ? teamAIds : teamBIds;

    setGoalAllocations((prev) => {
      const currentAssigned = sumForIds(prev, sideIds);
      const currentVal = Number(prev[playerId] || 0);

      if (delta > 0) {
        if (currentAssigned >= maxGoals) return prev;
        return { ...prev, [playerId]: currentVal + 1 };
      }
      if (currentVal <= 0) return prev;
      return { ...prev, [playerId]: currentVal - 1 };
    });
  }

  function handleToggleAssistPlayer(side, playerId, delta = 1) {
    const maxAssists = side === 'a' ? parsedA : parsedB;
    const sideIds = side === 'a' ? teamAIds : teamBIds;

    setAssistAllocations((prev) => {
      const currentAssigned = sumForIds(prev, sideIds);
      const currentVal = Number(prev[playerId] || 0);

      if (delta > 0) {
        if (currentAssigned >= maxAssists) return prev;
        return { ...prev, [playerId]: currentVal + 1 };
      }
      if (currentVal <= 0) return prev;
      return { ...prev, [playerId]: currentVal - 1 };
    });
  }

  function handleClearSideAllocations(side) {
    const sideIds = side === 'a' ? teamAIds : teamBIds;
    setGoalAllocations((prev) => {
      const next = { ...prev };
      sideIds.forEach((id) => delete next[id]);
      return next;
    });
    setAssistAllocations((prev) => {
      const next = { ...prev };
      sideIds.forEach((id) => delete next[id]);
      return next;
    });
  }

  const siblingCompletedWithScores =
    Boolean(siblingLeg) &&
    siblingLeg.status === 'completed' &&
    siblingLeg.score_a !== null &&
    siblingLeg.score_b !== null;

  const siblingCompletedWinnerOnly =
    Boolean(siblingLeg) &&
    siblingLeg.status === 'completed' &&
    siblingLeg.score_a === null;

  function computeTwoLegAggregate(scoreForA, scoreForB) {
    if (!siblingCompletedWithScores || !match) return null;
    const totals = {
      [match.participant_a_id]: scoreForA,
      [match.participant_b_id]: scoreForB,
    };
    if (totals[siblingLeg.participant_a_id] !== undefined) {
      totals[siblingLeg.participant_a_id] += siblingLeg.score_a;
    }
    if (totals[siblingLeg.participant_b_id] !== undefined) {
      totals[siblingLeg.participant_b_id] += siblingLeg.score_b;
    }
    return {
      aggA: totals[match.participant_a_id],
      aggB: totals[match.participant_b_id],
    };
  }

  let aggregatePreview = null;
  let needsTiebreaker = false;

  if (match && isKnockout) {
    if (isNumericMode && hasValidExactInputs) {
      if (!isTwoLegKnockout) {
        needsTiebreaker = parsedA === parsedB;
      } else if (siblingCompletedWithScores) {
        aggregatePreview = computeTwoLegAggregate(parsedA, parsedB);
        needsTiebreaker = aggregatePreview.aggA === aggregatePreview.aggB;
      } else if (siblingCompletedWinnerOnly) {
        const sibWinner = getSingleMatchWinner(siblingLeg);
        const currentLegWinner =
          parsedA > parsedB
            ? match.participant_a_id
            : parsedB > parsedA
            ? match.participant_b_id
            : null;
        if (sibWinner && currentLegWinner && sibWinner !== currentLegWinner) {
          needsTiebreaker = true;
        }
      }
    } else if (
      mode === 'winner_only' &&
      selectedWinnerOnly &&
      isTwoLegKnockout
    ) {
      if (siblingLeg.status === 'completed') {
        const sibWinner = getSingleMatchWinner(siblingLeg);
        if (sibWinner && sibWinner !== selectedWinnerOnly) {
          needsTiebreaker = true;
        }
      }
    }
  } else if (match && !isKnockout && leagueTiebreakerEnabled) {
    if (isNumericMode && hasValidExactInputs && parsedA === parsedB) {
      needsTiebreaker = true;
    } else if (mode === 'winner_only' && selectedWinnerOnly === 'draw') {
      needsTiebreaker = true;
    }
  }

  function handleLiveScoreDelta(side, delta) {
    const currentVal =
      side === 'a'
        ? Math.max(0, Number.parseInt(scoreAInput || '0', 10) || 0)
        : Math.max(0, Number.parseInt(scoreBInput || '0', 10) || 0);
    const maxCap = isTruco ? 30 : 999;
    const nextVal = Math.max(0, Math.min(maxCap, currentVal + delta));

    if (side === 'a') {
      setScoreAInput(String(nextVal));
      if (scoreBInput === '') setScoreBInput('0');
    } else {
      setScoreBInput(String(nextVal));
      if (scoreAInput === '') setScoreAInput('0');
    }

    if (isTruco) {
      if (delta > 0 && nextVal > currentVal) playScoreSound();
      return;
    }

    const sidePlayers = side === 'a' ? teamAPlayers : teamBPlayers;

    if (delta > 0) {
      playScoreSound();
      const stamp = formatClock(elapsedSeconds);
      const teamLabel =
        side === 'a' ? playerA?.name || 'Local' : playerB?.name || 'Visitante';

      const eventId = `${Date.now()}-${Math.random()}`;

      if ((trackGoals || trackAssists) && sidePlayers.length > 1) {
        setLiveEvents((prev) => [
          {
            id: eventId,
            side,
            who: teamLabel,
            scorerId: null,
            scorerName: null,
            assistId: null,
            assistName: null,
            time: stamp,
          },
          ...prev.slice(0, 19),
        ]);
        setLiveScorerPrompt({
          eventId,
          side,
          teamLabel,
          players: sidePlayers,
          step: trackGoals ? 'scorer' : 'assist',
          scorerId: null,
          scorerName: null,
        });
      } else {
        setLiveEvents((prev) => [
          {
            id: eventId,
            side,
            who: teamLabel,
            scorerId: sidePlayers.length === 1 ? sidePlayers[0].id : null,
            scorerName: sidePlayers.length === 1 ? sidePlayers[0].name : null,
            assistId: null,
            assistName: null,
            time: stamp,
          },
          ...prev.slice(0, 19),
        ]);
      }
    } else if (delta < 0 && currentVal > 0) {
      setLiveEvents((prev) => {
        const idx = prev.findIndex((ev) => ev.side === side);
        if (idx === -1) return prev;
        const removed = prev[idx];
        if (removed.scorerId && sidePlayers.length > 1) {
          setGoalAllocations((gPrev) => ({
            ...gPrev,
            [removed.scorerId]: Math.max(0, Number(gPrev[removed.scorerId] || 0) - 1),
          }));
        }
        if (removed.assistId) {
          setAssistAllocations((aPrev) => ({
            ...aPrev,
            [removed.assistId]: Math.max(0, Number(aPrev[removed.assistId] || 0) - 1),
          }));
        }
        return [...prev.slice(0, idx), ...prev.slice(idx + 1)];
      });
    }
  }

  function handleSelectLiveScorer(player) {
    if (!liveScorerPrompt) return;
    const { eventId, players } = liveScorerPrompt;

    if (player) {
      setGoalAllocations((prev) => ({
        ...prev,
        [player.id]: Number(prev[player.id] || 0) + 1,
      }));
      setLiveEvents((prev) =>
        prev.map((ev) =>
          ev.id === eventId
            ? { ...ev, scorerId: player.id, scorerName: player.name }
            : ev
        )
      );
    }

    if (trackAssists && players.length > 1) {
      setLiveScorerPrompt({
        ...liveScorerPrompt,
        step: 'assist',
        scorerId: player?.id || null,
        scorerName: player?.name || null,
      });
    } else {
      setLiveScorerPrompt(null);
    }
  }

  function handleSelectLiveAssist(player) {
    if (!liveScorerPrompt) return;
    const { eventId } = liveScorerPrompt;

    if (player) {
      setAssistAllocations((prev) => ({
        ...prev,
        [player.id]: Number(prev[player.id] || 0) + 1,
      }));
      setLiveEvents((prev) =>
        prev.map((ev) =>
          ev.id === eventId
            ? { ...ev, assistId: player.id, assistName: player.name }
            : ev
        )
      );
    }

    setLiveScorerPrompt(null);
  }

  function handleSwitchToLive() {
    setMode('live');
    setError('');
    if (scoreAInput === '') setScoreAInput('0');
    if (scoreBInput === '') setScoreBInput('0');
  }

  function handleResetClock() {
    setClockRunning(false);
    setElapsedSeconds(0);
  }

  function handleCustomMinutesChange(rawVal) {
    setCustomMinutesInput(rawVal);
    const parsed = Number.parseFloat(rawVal);
    if (!Number.isNaN(parsed) && parsed > 0) {
      const clamped = Math.min(240, Math.max(1, parsed));
      setCountdownMinutes(clamped);
      setElapsedSeconds(0);
      setClockRunning(false);
    }
  }

  const totalCountdownSecs = Math.max(1, Number(countdownMinutes) || 1) * 60;
  const displayedClockSeconds =
    clockType === 'countdown'
      ? Math.max(0, totalCountdownSecs - elapsedSeconds)
      : elapsedSeconds;
  const isTimeUp =
    clockType === 'countdown' && elapsedSeconds >= totalCountdownSecs;

  function handleSafeClose() {
    if (getFullscreenElement()) {
      document.exitFullscreen?.().catch(() => {});
      document.webkitExitFullscreen?.();
    }
    onClose();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!match) return;
    setError('');

    if (isNumericMode) {
      if (!hasValidExactInputs) {
        setError(
          'Ingresa un marcador numérico válido (0 o mayor) para ambos jugadores.'
        );
        return;
      }

      if (needsTiebreaker && !tiebreakerWinnerId) {
        setError(
          'El marcador quedó igualado. Selecciona quién ganó en el desempate.'
        );
        return;
      }

      const playerEvents = {
        ...(trackGoals ? { goals: cleanZeroEntries(goalAllocations) } : {}),
        ...(trackAssists ? { assists: cleanZeroEntries(assistAllocations) } : {}),
      };

      let primaryUpdate = null;
      let siblingUpdate = null;

      if (!isKnockout) {
        const isDraw = parsedA === parsedB;
        primaryUpdate = {
          score_a: parsedA,
          score_b: parsedB,
          is_draw: isDraw,
          winner_id: isDraw
            ? leagueTiebreakerEnabled
              ? tiebreakerWinnerId
              : null
            : parsedA > parsedB
            ? match.participant_a_id
            : match.participant_b_id,
          status: 'completed',
          player_events: playerEvents,
        };
      } else if (!isTwoLegKnockout) {
        const isDraw = parsedA === parsedB;
        primaryUpdate = {
          score_a: parsedA,
          score_b: parsedB,
          is_draw: isDraw,
          winner_id: isDraw
            ? tiebreakerWinnerId
            : parsedA > parsedB
            ? match.participant_a_id
            : match.participant_b_id,
          status: 'completed',
          player_events: playerEvents,
        };
      } else {
        const currentLegDraw = parsedA === parsedB;
        const naturalWinner = currentLegDraw
          ? null
          : parsedA > parsedB
          ? match.participant_a_id
          : match.participant_b_id;

        if (match.leg === 2) {
          primaryUpdate = {
            score_a: parsedA,
            score_b: parsedB,
            is_draw: currentLegDraw,
            winner_id: needsTiebreaker ? tiebreakerWinnerId : naturalWinner,
            status: 'completed',
            player_events: playerEvents,
          };
        } else {
          primaryUpdate = {
            score_a: parsedA,
            score_b: parsedB,
            is_draw: currentLegDraw,
            winner_id: naturalWinner,
            status: 'completed',
            player_events: playerEvents,
          };

          if (siblingLeg?.status === 'completed') {
            if (needsTiebreaker) {
              siblingUpdate = {
                id: siblingLeg.id,
                patch: {
                  winner_id: tiebreakerWinnerId,
                  ...(siblingLeg.score_a === null ? { is_draw: true } : {}),
                },
              };
            } else if (siblingCompletedWithScores) {
              const sibDraw = siblingLeg.score_a === siblingLeg.score_b;
              siblingUpdate = {
                id: siblingLeg.id,
                patch: {
                  winner_id: sibDraw
                    ? null
                    : siblingLeg.score_a > siblingLeg.score_b
                    ? siblingLeg.participant_a_id
                    : siblingLeg.participant_b_id,
                },
              };
            }
          }
        }
      }

      setSaving(true);
      setClockRunning(false);
      try {
        await onSave({ primaryUpdate, siblingUpdate, playerEvents });
        handleSafeClose();
      } catch (err) {
        setError(err?.message || 'No se pudo guardar el resultado.');
      } finally {
        setSaving(false);
      }
      return;
    }

    if (!selectedWinnerOnly) {
      setError('Selecciona un ganador o resultado.');
      return;
    }

    if (needsTiebreaker && !tiebreakerWinnerId) {
      setError(
        !isKnockout && leagueTiebreakerEnabled
          ? 'Selecciona quién ganó el desempate.'
          : 'La serie quedó 1-1. Selecciona quién avanza a la siguiente ronda.'
      );
      return;
    }

    let primaryUpdate = null;
    let siblingUpdate = null;

    if (!isKnockout) {
      const isDraw = selectedWinnerOnly === 'draw';
      primaryUpdate = {
        score_a: null,
        score_b: null,
        is_draw: isDraw,
        winner_id: isDraw
          ? leagueTiebreakerEnabled
            ? tiebreakerWinnerId
            : null
          : selectedWinnerOnly,
        status: 'completed',
        player_events: {},
      };
    } else if (!isTwoLegKnockout) {
      primaryUpdate = {
        score_a: null,
        score_b: null,
        is_draw: false,
        winner_id: selectedWinnerOnly,
        status: 'completed',
        player_events: {},
      };
    } else if (match.leg === 2) {
      primaryUpdate = {
        score_a: null,
        score_b: null,
        is_draw: Boolean(needsTiebreaker),
        winner_id: needsTiebreaker ? tiebreakerWinnerId : selectedWinnerOnly,
        status: 'completed',
        player_events: {},
      };
    } else {
      primaryUpdate = {
        score_a: null,
        score_b: null,
        is_draw: false,
        winner_id: selectedWinnerOnly,
        status: 'completed',
        player_events: {},
      };

      if (siblingLeg?.status === 'completed' && needsTiebreaker) {
        siblingUpdate = {
          id: siblingLeg.id,
          patch: {
            winner_id: tiebreakerWinnerId,
            ...(siblingLeg.score_a === null ? { is_draw: true } : {}),
          },
        };
      }
    }

    setSaving(true);
    try {
      await onSave({ primaryUpdate, siblingUpdate, playerEvents: {} });
      handleSafeClose();
    } catch (err) {
      setError(err?.message || 'No se pudo guardar el resultado.');
    } finally {
      setSaving(false);
    }
  }

  async function handleResetMatch() {
    if (!match) return;
    setError('');
    setSaving(true);
    try {
      await onReset(match);
      handleSafeClose();
    } catch (err) {
      setError(err?.message || 'No se pudo resetear el partido.');
    } finally {
      setSaving(false);
    }
  }

  const siblingPlayerA = siblingLeg
    ? participantMap.get(siblingLeg.participant_a_id)
    : null;
  const siblingPlayerB = siblingLeg
    ? participantMap.get(siblingLeg.participant_b_id)
    : null;

  const isLiveFullscreen = mode === 'live';

  const showExactAllocationPanel =
    mode === 'exact' &&
    hasValidExactInputs &&
    (trackGoals || trackAssists) &&
    ((parsedA > 0 && teamAPlayers.length > 0) ||
      (parsedB > 0 && teamBPlayers.length > 0));

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && match && (
        <motion.div
          key="match-result-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className={`fixed inset-0 z-[100] flex justify-center bg-slate-950/75 backdrop-blur-sm ${
            isLiveFullscreen
              ? 'items-stretch p-0'
              : 'items-end p-0 sm:items-center sm:p-4'
          }`}
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving && !isLiveFullscreen) {
              handleSafeClose();
            }
          }}
        >
          <motion.div
            ref={dialogRef}
            key="match-result-dialog"
            layout
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ type: 'spring', stiffness: 400, damping: 34 }}
            className={`relative flex flex-col overflow-hidden bg-white shadow-2xl dark:bg-[#141923] classic:bg-[#FBF5E8] ${
              isLiveFullscreen
                ? 'h-[100dvh] w-[100dvw] max-w-none rounded-none border-0'
                : 'max-h-[92dvh] w-full max-w-lg rounded-t-3xl border border-slate-200/90 sm:rounded-2xl dark:border-white/[0.08] classic:border-2 classic:border-[#1E4638]'
            }`}
          >
            {/* Header fijo */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6 dark:border-white/[0.08] classic:border-b-2 classic:border-[#1E4638] classic:bg-[#1E4638]">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 text-emerald-600 sm:h-10 sm:w-10 dark:bg-[#CCFF00]/15 dark:bg-none dark:text-[#CCFF00] classic:border-2 classic:border-[#FBF5E8] classic:bg-[#D46F4D] classic:bg-none classic:text-[#FBF5E8]">
                  {mode === 'live' ? (
                    <Radio className="h-5 w-5 animate-pulse" />
                  ) : (
                    <Swords className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-extrabold tracking-tight text-slate-900 uppercase sm:text-base dark:text-white classic:text-[#FBF5E8]">
                    {mode === 'live'
                      ? isTruco
                        ? 'Anotador de Truco'
                        : 'Tablero en Vivo'
                      : match.status === 'completed'
                      ? 'Editar resultado'
                      : 'Cargar resultado'}
                  </h2>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400 classic:text-[#E6C782]">
                    {match.round_name}
                    {isTwoLegKnockout
                      ? ` · ${
                          match.leg === 1 ? 'Partido de Ida' : 'Partido de Vuelta'
                        }`
                      : ''}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {isLiveFullscreen && canUseFullscreen && (
                  <button
                    type="button"
                    onClick={toggleNativeFullscreen}
                    title={
                      isNativeFullscreen
                        ? 'Salir de pantalla completa'
                        : 'Pantalla completa'
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-100/70 text-slate-600 transition hover:bg-slate-200/70 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 classic:border-[#FBF5E8]/30 classic:bg-[#285947] classic:text-[#FBF5E8]"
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
                  disabled={saving}
                  onClick={handleSafeClose}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 transition active:bg-slate-100 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50 dark:hover:bg-white/10 dark:hover:text-white classic:text-[#FBF5E8] classic:hover:bg-[#285947]"
                  aria-label="Cerrar modal"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Formulario scrolleable */}
            <form
              id="match-result-form"
              onSubmit={handleSubmit}
              className={`mx-auto flex w-full flex-1 flex-col overflow-y-auto overscroll-contain ${
                isLiveFullscreen
                  ? 'max-w-7xl justify-between gap-3 p-3 sm:p-6'
                  : 'space-y-4 p-4 sm:space-y-5 sm:p-5'
              }`}
            >
              {/* Barra superior de modos */}
              <div className="mx-auto w-full max-w-lg space-y-3">
                {isTwoLegKnockout && siblingLeg && (
                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2 text-center text-xs text-slate-600 dark:border-white/[0.08] dark:bg-[#0B0E14] dark:text-slate-300">
                    <span className="font-bold text-slate-800 dark:text-white">
                      {siblingLeg.leg === 1 ? 'Ida:' : 'Vuelta:'}{' '}
                    </span>
                    {siblingLeg.status === 'completed' ? (
                      siblingLeg.score_a !== null && siblingLeg.score_b !== null ? (
                        <span>
                          {siblingPlayerA?.name || 'Jugador A'}{' '}
                          {siblingLeg.score_a} - {siblingLeg.score_b}{' '}
                          {siblingPlayerB?.name || 'Jugador B'}
                        </span>
                      ) : (
                        <span>
                          Ganador:{' '}
                          {participantMap.get(getSingleMatchWinner(siblingLeg))
                            ?.name || 'Definido'}
                        </span>
                      )
                    ) : (
                      <span className="text-slate-400">Aún pendiente</span>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-3 rounded-xl border border-slate-200/70 bg-slate-100/85 p-1 dark:border-white/[0.08] dark:bg-[#0B0E14] classic:border-2 classic:border-[#1E4638] classic:bg-[#EFE2CC]">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('exact');
                      setError('');
                    }}
                    className={`relative min-h-[38px] rounded-lg px-2 py-1.5 text-[11px] font-extrabold tracking-wide uppercase transition-colors sm:text-xs ${
                      mode === 'exact'
                        ? 'text-slate-900 dark:text-[#0B0E14] classic:text-[#FBF5E8]'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {mode === 'exact' && (
                      <motion.div
                        layoutId="match-result-mode-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-lg bg-white shadow-xs dark:bg-[#CCFF00] classic:bg-[#1E4638]"
                      />
                    )}
                    <span className="relative z-10">Exacto</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSwitchToLive}
                    className={`relative inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-extrabold tracking-wide uppercase transition-colors sm:text-xs ${
                      mode === 'live'
                        ? 'text-slate-900 dark:text-[#0B0E14] classic:text-[#FBF5E8]'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {mode === 'live' && (
                      <motion.div
                        layoutId="match-result-mode-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-lg bg-white shadow-xs dark:bg-[#CCFF00] classic:bg-[#D46F4D]"
                      />
                    )}
                    {!isTruco && <Timer className="relative z-10 h-3.5 w-3.5" />}
                    <span className="relative z-10">
                      {isTruco ? 'Palitos' : 'En Vivo'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMode('winner_only');
                      setClockRunning(false);
                      setError('');
                    }}
                    className={`relative min-h-[38px] rounded-lg px-2 py-1.5 text-[11px] font-extrabold tracking-wide uppercase transition-colors sm:text-xs ${
                      mode === 'winner_only'
                        ? 'text-slate-900 dark:text-[#0B0E14] classic:text-[#FBF5E8]'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {mode === 'winner_only' && (
                      <motion.div
                        layoutId="match-result-mode-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-lg bg-white shadow-xs dark:bg-[#CCFF00] classic:bg-[#1E4638]"
                      />
                    )}
                    <span className="relative z-10">Ganador</span>
                  </button>
                </div>

                <AnimatePresence>
                  {error && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, height: 0 }}
                      animate={{ opacity: 1, y: 0, height: 'auto' }}
                      exit={{ opacity: 0, y: -6, height: 0 }}
                      transition={{ duration: 0.18 }}
                      className="overflow-hidden"
                    >
                      <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{error}</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <AnimatePresence mode="wait">
                {mode === 'live' && isTruco ? (
                  /* MODO EN VIVO TRUCO: SIN TIEMPO, CON PALITOS MALAS/BUENAS */
                  <motion.div
                    key="mode-live-truco"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16 }}
                    className="mx-auto flex w-full max-w-2xl flex-1 items-stretch gap-3"
                  >
                    <TrucoColumn
                      player={playerA}
                      score={parsedA}
                      onDelta={(d) => handleLiveScoreDelta('a', d)}
                    />
                    <TrucoColumn
                      player={playerB}
                      score={parsedB}
                      onDelta={(d) => handleLiveScoreDelta('b', d)}
                    />
                  </motion.div>
                ) : mode === 'live' ? (
                  <motion.div
                    key="mode-live"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16 }}
                    className="flex flex-1 flex-col justify-center gap-3"
                  >
                    <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-stretch lg:gap-5 max-lg:landscape:grid-cols-12 max-lg:landscape:items-stretch max-lg:landscape:gap-2.5">
                      {/* Reloj Central */}
                      <div
                        className={`flex flex-col justify-between rounded-2xl border p-3.5 text-center transition sm:p-5 lg:order-2 lg:col-span-4 max-lg:landscape:order-2 max-lg:landscape:col-span-4 max-lg:landscape:p-2.5 ${
                          isTimeUp
                            ? 'border-rose-400 bg-rose-950 text-white'
                            : 'border-slate-800 bg-slate-900 text-white dark:border-white/[0.08] dark:bg-[#0B0E14] classic:border-2 classic:border-[#1E4638] classic:bg-[#1E4638]'
                        }`}
                      >
                        <div className="flex flex-col items-center gap-2">
                          <div className="inline-flex rounded-lg border border-white/10 bg-white/5 p-0.5 text-[10px] font-extrabold uppercase">
                            <button
                              type="button"
                              onClick={() => {
                                setClockType('stopwatch');
                                handleResetClock();
                              }}
                              className={`rounded-md px-2.5 py-1 transition ${
                                clockType === 'stopwatch'
                                  ? 'bg-[#CCFF00] text-[#0B0E14] classic:bg-[#D9A441] classic:text-[#1E4638]'
                                  : 'text-slate-300 hover:text-white'
                              }`}
                            >
                              Libre
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setClockType('countdown');
                                handleResetClock();
                              }}
                              className={`rounded-md px-2.5 py-1 transition ${
                                clockType === 'countdown'
                                  ? 'bg-[#CCFF00] text-[#0B0E14] classic:bg-[#D9A441] classic:text-[#1E4638]'
                                  : 'text-slate-300 hover:text-white'
                              }`}
                            >
                              Temporizador
                            </button>
                          </div>

                          {clockType === 'countdown' && (
                            <div className="flex flex-wrap items-center justify-center gap-1">
                              {COUNTDOWN_PRESETS.map((m) => (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() => {
                                    setCountdownMinutes(m);
                                    setCustomMinutesInput(String(m));
                                    setElapsedSeconds(0);
                                    setClockRunning(false);
                                  }}
                                  className={`rounded-md px-2 py-1 font-mono text-[10px] font-bold transition ${
                                    Number(countdownMinutes) === m
                                      ? 'bg-white/20 text-[#CCFF00] classic:text-[#D9A441]'
                                      : 'text-slate-400 hover:bg-white/10 hover:text-white'
                                  }`}
                                >
                                  {m}&apos;
                                </button>
                              ))}

                              <div className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/10 px-1.5 py-0.5">
                                <input
                                  type="number"
                                  min={1}
                                  max={240}
                                  value={customMinutesInput}
                                  onChange={(e) =>
                                    handleCustomMinutesChange(e.target.value)
                                  }
                                  aria-label="Minutos personalizados"
                                  className="w-10 bg-transparent text-center font-mono text-xs font-black text-white focus:outline-none"
                                />
                                <span className="text-[10px] font-bold text-slate-300">
                                  min
                                </span>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="my-2 flex flex-col items-center justify-center">
                          <span
                            className={`font-mono text-5xl font-black tracking-tight tabular-nums sm:text-6xl max-lg:landscape:text-4xl ${
                              isTimeUp
                                ? 'animate-pulse text-rose-300'
                                : clockRunning
                                ? 'text-[#CCFF00] classic:text-[#D9A441]'
                                : 'text-white'
                            }`}
                          >
                            {formatClock(displayedClockSeconds)}
                          </span>
                          {isTimeUp && (
                            <span className="mt-1 rounded-full bg-rose-500 px-2.5 py-0.5 text-[10px] font-black tracking-wider uppercase">
                              ¡Tiempo cumplido!
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-center gap-2">
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.95 }}
                            onClick={() => {
                              if (isTimeUp) {
                                setElapsedSeconds(0);
                                setClockRunning(true);
                              } else {
                                setClockRunning((prev) => !prev);
                              }
                            }}
                            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-black tracking-wider uppercase transition ${
                              clockRunning
                                ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                                : 'bg-[#CCFF00] text-[#0B0E14] hover:bg-[#d9ff33] classic:bg-[#D46F4D] classic:text-[#FBF5E8]'
                            }`}
                          >
                            {clockRunning ? (
                              <>
                                <Pause className="h-3.5 w-3.5" />
                                <span>Pausar</span>
                              </>
                            ) : (
                              <>
                                <Play className="h-3.5 w-3.5" />
                                <span>
                                  {elapsedSeconds > 0 ? 'Seguir' : 'Iniciar'}
                                </span>
                              </>
                            )}
                          </motion.button>

                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.95 }}
                            onClick={handleResetClock}
                            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/15"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>00:00</span>
                          </motion.button>
                        </div>
                      </div>

                      {/* Tarjeta Jugador A */}
                      <div className="flex flex-col items-center justify-between rounded-2xl border border-slate-200/90 bg-slate-50/85 p-4 lg:order-1 lg:col-span-4 max-lg:landscape:order-1 max-lg:landscape:col-span-4 max-lg:landscape:p-3 dark:border-white/[0.08] dark:bg-[#0B0E14] classic:border-2 classic:border-[#1E4638] classic:bg-[#EFE2CC]">
                        <div className="flex flex-col items-center">
                          <Avatar
                            name={playerA?.name || 'Local'}
                            url={resolveParticipantAvatar(playerA)}
                            size="md"
                          />
                          <span
                            className="mt-2 max-w-[180px] truncate text-sm font-black text-slate-900 uppercase sm:text-base dark:text-white classic:text-[#1E4638]"
                            title={playerA?.name}
                          >
                            {playerA?.name || 'Local'}
                          </span>
                        </div>

                        <motion.span
                          key={`a-${parsedA ?? 0}`}
                          initial={{ scale: 1.22 }}
                          animate={{ scale: 1 }}
                          transition={{ duration: 0.16 }}
                          className="my-2 font-mono text-6xl font-black text-slate-900 tabular-nums sm:text-7xl max-lg:landscape:my-1 max-lg:landscape:text-5xl dark:text-[#CCFF00] classic:text-[#1E4638]"
                        >
                          {parsedA ?? 0}
                        </motion.span>

                        <div className="flex w-full items-center gap-2">
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.92 }}
                            disabled={(parsedA ?? 0) <= 0}
                            onClick={() => handleLiveScoreDelta('a', -1)}
                            className="flex min-h-[48px] flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 disabled:opacity-40 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                            aria-label={`Restar 1 a ${playerA?.name}`}
                          >
                            <Minus className="h-5 w-5" />
                          </motion.button>
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.92 }}
                            onClick={() => handleLiveScoreDelta('a', 1)}
                            className="flex min-h-[48px] flex-[1.8] items-center justify-center gap-1 rounded-xl bg-emerald-600 text-base font-black text-white shadow-md hover:bg-emerald-700 dark:bg-[#CCFF00] dark:text-[#0B0E14] classic:border-2 classic:border-[#1E4638] classic:bg-[#D46F4D] classic:text-[#FBF5E8]"
                            aria-label={`Sumar 1 a ${playerA?.name}`}
                          >
                            <Plus className="h-5 w-5 stroke-[2.8]" />
                            <span>1</span>
                          </motion.button>
                        </div>
                      </div>

                      {/* Tarjeta Jugador B */}
                      <div className="flex flex-col items-center justify-between rounded-2xl border border-slate-200/90 bg-slate-50/85 p-4 lg:order-3 lg:col-span-4 max-lg:landscape:order-3 max-lg:landscape:col-span-4 max-lg:landscape:p-3 dark:border-white/[0.08] dark:bg-[#0B0E14] classic:border-2 classic:border-[#1E4638] classic:bg-[#EFE2CC]">
                        <div className="flex flex-col items-center">
                          <Avatar
                            name={playerB?.name || 'Visitante'}
                            url={resolveParticipantAvatar(playerB)}
                            size="md"
                          />
                          <span
                            className="mt-2 max-w-[180px] truncate text-sm font-black text-slate-900 uppercase sm:text-base dark:text-white classic:text-[#1E4638]"
                            title={playerB?.name}
                          >
                            {playerB?.name || 'Visitante'}
                          </span>
                        </div>

                        <motion.span
                          key={`b-${parsedB ?? 0}`}
                          initial={{ scale: 1.22 }}
                          animate={{ scale: 1 }}
                          transition={{ duration: 0.16 }}
                          className="my-2 font-mono text-6xl font-black text-slate-900 tabular-nums sm:text-7xl max-lg:landscape:my-1 max-lg:landscape:text-5xl dark:text-[#CCFF00] classic:text-[#1E4638]"
                        >
                          {parsedB ?? 0}
                        </motion.span>

                        <div className="flex w-full items-center gap-2">
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.92 }}
                            disabled={(parsedB ?? 0) <= 0}
                            onClick={() => handleLiveScoreDelta('b', -1)}
                            className="flex min-h-[48px] flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 disabled:opacity-40 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                            aria-label={`Restar 1 a ${playerB?.name}`}
                          >
                            <Minus className="h-5 w-5" />
                          </motion.button>
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.92 }}
                            onClick={() => handleLiveScoreDelta('b', 1)}
                            className="flex min-h-[48px] flex-[1.8] items-center justify-center gap-1 rounded-xl bg-emerald-600 text-base font-black text-white shadow-md hover:bg-emerald-700 dark:bg-[#CCFF00] dark:text-[#0B0E14] classic:border-2 classic:border-[#1E4638] classic:bg-[#D46F4D] classic:text-[#FBF5E8]"
                            aria-label={`Sumar 1 a ${playerB?.name}`}
                          >
                            <Plus className="h-5 w-5 stroke-[2.8]" />
                            <span>1</span>
                          </motion.button>
                        </div>
                      </div>
                    </div>

                    {liveEvents.length > 0 && (
                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 dark:border-white/[0.06] dark:bg-white/[0.03]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 pr-1 text-[10px] font-extrabold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                            <Clock className="h-3 w-3" />
                            <span>Goles/Puntos:</span>
                          </span>
                          {liveEvents.slice(0, 10).map((ev) => (
                            <span
                              key={ev.id}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700 dark:border-white/10 dark:bg-[#141923] dark:text-slate-200"
                            >
                              <span className="text-emerald-600 dark:text-[#CCFF00]">
                                {ev.time}
                              </span>
                              <span className="font-sans">
                                {ev.scorerName
                                  ? `⚽ ${ev.scorerName}${
                                      ev.assistName ? ` (👟 ${ev.assistName})` : ''
                                    }`
                                  : ev.who}
                              </span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {hasValidExactInputs && aggregatePreview && (
                      <div className="rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2 text-center text-xs font-bold text-slate-700 dark:border-white/[0.08] dark:bg-[#0B0E14] dark:text-slate-200">
                        Marcador global: {playerA?.name} {aggregatePreview.aggA}{' '}
                        - {aggregatePreview.aggB} {playerB?.name}
                      </div>
                    )}
                  </motion.div>
                ) : mode === 'exact' ? (
                  <motion.div
                    key="mode-exact"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16 }}
                    className="space-y-4"
                  >
                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/75 p-4 dark:border-white/[0.08] dark:bg-[#0B0E14] classic:border-2 classic:border-[#1E4638] classic:bg-[#EFE2CC]">
                      <div className="min-w-0 text-center">
                        <label
                          htmlFor="score-a-input"
                          className="mb-2 block truncate text-sm font-bold text-slate-900 dark:text-white classic:text-[#1E4638]"
                          title={playerA?.name}
                        >
                          {playerA?.name || 'Jugador A'}
                        </label>
                        <input
                          id="score-a-input"
                          type="number"
                          min={0}
                          inputMode="numeric"
                          value={scoreAInput}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => setScoreAInput(e.target.value)}
                          placeholder="0"
                          className="min-h-[54px] w-full rounded-xl border border-slate-200/90 bg-white py-2.5 text-center font-mono text-2xl font-black text-slate-900 tabular-nums focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-white/10 dark:bg-[#141923] dark:text-white dark:focus:border-[#CCFF00]"
                        />
                      </div>

                      <span className="pt-6 text-lg font-extrabold text-slate-400">
                        -
                      </span>

                      <div className="min-w-0 text-center">
                        <label
                          htmlFor="score-b-input"
                          className="mb-2 block truncate text-sm font-bold text-slate-900 dark:text-white classic:text-[#1E4638]"
                          title={playerB?.name}
                        >
                          {playerB?.name || 'Jugador B'}
                        </label>
                        <input
                          id="score-b-input"
                          type="number"
                          min={0}
                          inputMode="numeric"
                          value={scoreBInput}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => setScoreBInput(e.target.value)}
                          placeholder="0"
                          className="min-h-[54px] w-full rounded-xl border border-slate-200/90 bg-white py-2.5 text-center font-mono text-2xl font-black text-slate-900 tabular-nums focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-white/10 dark:bg-[#141923] dark:text-white dark:focus:border-[#CCFF00]"
                        />
                      </div>
                    </div>

                    {showExactAllocationPanel && (
                      <div className="space-y-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 dark:border-[#CCFF00]/25 dark:bg-[#0B0E14]/80 classic:border-2 classic:border-[#1E4638] classic:bg-[#EFE2CC]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-extrabold tracking-wider text-emerald-800 uppercase dark:text-[#CCFF00] classic:text-[#1E4638]">
                            {trackGoals && trackAssists
                              ? '⚽ Repartir Goles y 👟 Asistencias'
                              : trackGoals
                              ? '⚽ Repartir Goles'
                              : '👟 Repartir Asistencias'}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                            Tocá un jugador para sumar
                          </span>
                        </div>

                        {[
                          {
                            side: 'a',
                            label: playerA?.name || 'Local',
                            score: parsedA,
                            players: teamAPlayers,
                            assignedG: assignedGoalsA,
                            assignedA: assignedAssistsA,
                          },
                          {
                            side: 'b',
                            label: playerB?.name || 'Visitante',
                            score: parsedB,
                            players: teamBPlayers,
                            assignedG: assignedGoalsB,
                            assignedA: assignedAssistsB,
                          },
                        ]
                          .filter((grp) => grp.score > 0 && grp.players.length > 0)
                          .map((grp) => (
                            <div
                              key={grp.side}
                              className="space-y-2 rounded-xl border border-slate-200/80 bg-white/90 p-3 dark:border-white/[0.08] dark:bg-[#141923]"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                                  {grp.label} ({grp.score}{' '}
                                  {grp.score === 1 ? 'gol' : 'goles'})
                                </span>
                                {grp.players.length > 1 &&
                                  (grp.assignedG > 0 || grp.assignedA > 0) && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleClearSideAllocations(grp.side)
                                      }
                                      className="text-[10px] font-bold text-slate-400 hover:text-rose-500"
                                    >
                                      Limpiar
                                    </button>
                                  )}
                              </div>

                              {trackGoals && (
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                    <span>⚽ Goleadores</span>
                                    <span
                                      className={
                                        grp.assignedG === grp.score
                                          ? 'text-emerald-600 dark:text-[#CCFF00]'
                                          : 'text-amber-600 dark:text-amber-300'
                                      }
                                    >
                                      {grp.assignedG}/{grp.score} asignados
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {grp.players.map((pl) => {
                                      const count = Number(
                                        goalAllocations[pl.id] || 0
                                      );
                                      const canAdd =
                                        grp.players.length > 1 &&
                                        grp.assignedG < grp.score;
                                      return (
                                        <div
                                          key={`g-${pl.id}`}
                                          className={`inline-flex items-center overflow-hidden rounded-xl border text-xs font-bold transition ${
                                            count > 0
                                              ? 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-[#CCFF00] dark:bg-[#CCFF00]/15 dark:text-[#CCFF00]'
                                              : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
                                          }`}
                                        >
                                          <button
                                            type="button"
                                            disabled={!canAdd}
                                            onClick={() =>
                                              handleToggleGoalPlayer(
                                                grp.side,
                                                pl.id,
                                                1
                                              )
                                            }
                                            className="inline-flex min-h-[36px] items-center gap-1.5 px-2.5 py-1 disabled:cursor-default"
                                          >
                                            <span>{pl.name}</span>
                                            {count > 0 && (
                                              <span className="rounded-md bg-emerald-600 px-1.5 py-0.5 font-mono text-[10px] font-black text-white dark:bg-[#CCFF00] dark:text-[#0B0E14]">
                                                ⚽ {count}
                                              </span>
                                            )}
                                          </button>
                                          {grp.players.length > 1 && count > 0 && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleToggleGoalPlayer(
                                                  grp.side,
                                                  pl.id,
                                                  -1
                                                )
                                              }
                                              className="flex min-h-[36px] items-center border-l border-emerald-300/60 px-2 text-rose-600 hover:bg-rose-50 dark:border-[#CCFF00]/30 dark:text-rose-400"
                                              aria-label={`Quitar gol a ${pl.name}`}
                                            >
                                              <Minus className="h-3 w-3" />
                                            </button>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              {trackAssists && grp.players.length > 1 && (
                                <div className="space-y-1.5 pt-1">
                                  <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                    <span>👟 Asistencias (opcional)</span>
                                    <span>
                                      {grp.assignedA}/{grp.score} máx.
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {grp.players.map((pl) => {
                                      const count = Number(
                                        assistAllocations[pl.id] || 0
                                      );
                                      const canAdd = grp.assignedA < grp.score;
                                      return (
                                        <div
                                          key={`a-${pl.id}`}
                                          className={`inline-flex items-center overflow-hidden rounded-xl border text-xs font-bold transition ${
                                            count > 0
                                              ? 'border-sky-500 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-500/20 dark:text-sky-200'
                                              : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
                                          }`}
                                        >
                                          <button
                                            type="button"
                                            disabled={!canAdd}
                                            onClick={() =>
                                              handleToggleAssistPlayer(
                                                grp.side,
                                                pl.id,
                                                1
                                              )
                                            }
                                            className="inline-flex min-h-[36px] items-center gap-1.5 px-2.5 py-1 disabled:cursor-default"
                                          >
                                            <span>{pl.name}</span>
                                            {count > 0 && (
                                              <span className="rounded-md bg-sky-600 px-1.5 py-0.5 font-mono text-[10px] font-black text-white">
                                                👟 {count}
                                              </span>
                                            )}
                                          </button>
                                          {count > 0 && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleToggleAssistPlayer(
                                                  grp.side,
                                                  pl.id,
                                                  -1
                                                )
                                              }
                                              className="flex min-h-[36px] items-center border-l border-sky-300/60 px-2 text-rose-600 hover:bg-rose-50 dark:border-sky-400/30 dark:text-rose-400"
                                              aria-label={`Quitar asistencia a ${pl.name}`}
                                            >
                                              <Minus className="h-3 w-3" />
                                            </button>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}
                      </div>
                    )}

                    {hasValidExactInputs && !isKnockout && (
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="rounded-xl bg-slate-100/90 px-3.5 py-2 text-center text-xs font-bold text-slate-700 dark:bg-white/[0.06] dark:text-slate-200"
                      >
                        {parsedA > parsedB
                          ? `Ganador: ${playerA?.name} (+3 pts)`
                          : parsedB > parsedA
                          ? `Ganador: ${playerB?.name} (+3 pts)`
                          : leagueTiebreakerEnabled
                          ? 'Empate — definí ganador por desempate (+2 pts / +1 pt)'
                          : 'Empate (+1 pt para cada jugador)'}
                      </motion.div>
                    )}

                    {hasValidExactInputs && aggregatePreview && (
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2 text-center text-xs font-bold text-slate-700 dark:border-white/[0.08] dark:bg-[#0B0E14] dark:text-slate-200"
                      >
                        Marcador global: {playerA?.name} {aggregatePreview.aggA}{' '}
                        - {aggregatePreview.aggB} {playerB?.name}
                      </motion.div>
                    )}
                  </motion.div>
                ) : (
                  <motion.div
                    key="mode-winner-only"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16 }}
                    className="space-y-3"
                  >
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Elige el resultado directo sin cargar goles ni puntos
                      numéricos.
                    </p>

                    <div
                      className={`grid gap-2.5 ${
                        !isKnockout
                          ? 'grid-cols-1 sm:grid-cols-3'
                          : 'grid-cols-1 sm:grid-cols-2'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedWinnerOnly(match.participant_a_id)
                        }
                        className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border px-3.5 py-3 text-sm font-bold transition active:scale-[0.98] ${
                          selectedWinnerOnly === match.participant_a_id
                            ? 'border-emerald-500 bg-emerald-500/15 text-emerald-800 ring-2 ring-emerald-500/25 dark:border-[#CCFF00] dark:bg-[#CCFF00]/15 dark:text-[#CCFF00]'
                            : 'border-slate-200/90 bg-white/80 text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200'
                        }`}
                      >
                        <Trophy className="h-4 w-4 shrink-0" />
                        <span className="truncate">{playerA?.name}</span>
                      </button>

                      {!isKnockout && (
                        <button
                          type="button"
                          onClick={() => setSelectedWinnerOnly('draw')}
                          className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border px-3.5 py-3 text-sm font-bold transition active:scale-[0.98] ${
                            selectedWinnerOnly === 'draw'
                              ? 'border-amber-500 bg-amber-500/15 text-amber-800 ring-2 ring-amber-500/25 dark:border-amber-400 dark:text-amber-200'
                              : 'border-slate-200/90 bg-white/80 text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200'
                          }`}
                        >
                          <span>Empate</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setSelectedWinnerOnly(match.participant_b_id)
                        }
                        className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border px-3.5 py-3 text-sm font-bold transition active:scale-[0.98] ${
                          selectedWinnerOnly === match.participant_b_id
                            ? 'border-emerald-500 bg-emerald-500/15 text-emerald-800 ring-2 ring-emerald-500/25 dark:border-[#CCFF00] dark:bg-[#CCFF00]/15 dark:text-[#CCFF00]'
                            : 'border-slate-200/90 bg-white/80 text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200'
                        }`}
                      >
                        <Trophy className="h-4 w-4 shrink-0" />
                        <span className="truncate">{playerB?.name}</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence>
                {needsTiebreaker && (
                  <motion.div
                    initial={{ opacity: 0, height: 0, y: -6 }}
                    animate={{ opacity: 1, height: 'auto', y: 0 }}
                    exit={{ opacity: 0, height: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    className="mx-auto w-full max-w-lg overflow-hidden"
                  >
                    <div className="rounded-2xl border border-amber-300/80 bg-amber-50/90 p-3.5 dark:border-amber-500/35 dark:bg-amber-500/12">
                      <p className="mb-2.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                        {!isKnockout && leagueTiebreakerEnabled
                          ? 'Desempate (penales): +2 pts al ganador, +1 pt al perdedor'
                          : isTwoLegKnockout
                          ? 'Serie empatada: elige quién avanza por desempate'
                          : 'Partido empatado: elige quién avanza por desempate'}
                      </p>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            setTiebreakerWinnerId(match.participant_a_id)
                          }
                          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition active:scale-[0.98] ${
                            tiebreakerWinnerId === match.participant_a_id
                              ? 'border-amber-600 bg-amber-600 text-white shadow-xs'
                              : 'border-amber-200 bg-white text-amber-900 hover:bg-amber-100/70 dark:border-amber-500/30 dark:bg-slate-900/90 dark:text-amber-200 dark:hover:bg-amber-500/20'
                          }`}
                        >
                          {tiebreakerWinnerId === match.participant_a_id && (
                            <Check className="h-3.5 w-3.5 shrink-0" />
                          )}
                          <span className="truncate">{playerA?.name}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setTiebreakerWinnerId(match.participant_b_id)
                          }
                          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition active:scale-[0.98] ${
                            tiebreakerWinnerId === match.participant_b_id
                              ? 'border-amber-600 bg-amber-600 text-white shadow-xs'
                              : 'border-amber-200 bg-white text-amber-900 hover:bg-amber-100/70 dark:border-amber-500/30 dark:bg-slate-900/90 dark:text-amber-200 dark:hover:bg-amber-500/20'
                          }`}
                        >
                          {tiebreakerWinnerId === match.participant_b_id && (
                            <Check className="h-3.5 w-3.5 shrink-0" />
                          )}
                          <span className="truncate">{playerB?.name}</span>
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </form>

            {/* Overlay rápido en Modo En Vivo: ¿Quién hizo el gol / asistencia? */}
            <AnimatePresence>
              {liveScorerPrompt && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
                >
                  <motion.div
                    initial={{ scale: 0.94, y: 12 }}
                    animate={{ scale: 1, y: 0 }}
                    exit={{ scale: 0.95, y: 8 }}
                    className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-white/10 dark:bg-[#141923] classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8]"
                  >
                    <p className="text-[11px] font-black tracking-wider text-emerald-600 uppercase dark:text-[#CCFF00] classic:text-[#D46F4D]">
                      {liveScorerPrompt.teamLabel}
                    </p>
                    <h3 className="mt-1 text-base font-black text-slate-900 dark:text-white classic:text-[#1E4638]">
                      {liveScorerPrompt.step === 'scorer'
                        ? '⚽ ¿Quién hizo el gol?'
                        : `👟 ¿Quién dio la asistencia${
                            liveScorerPrompt.scorerName
                              ? ` a ${liveScorerPrompt.scorerName}`
                              : ''
                          }?`}
                    </h3>

                    <div className="mt-4 grid grid-cols-2 gap-2">
                      {liveScorerPrompt.players
                        .filter(
                          (pl) =>
                            liveScorerPrompt.step === 'scorer' ||
                            pl.id !== liveScorerPrompt.scorerId
                        )
                        .map((pl) => (
                          <motion.button
                            key={pl.id}
                            type="button"
                            whileTap={{ scale: 0.96 }}
                            onClick={() =>
                              liveScorerPrompt.step === 'scorer'
                                ? handleSelectLiveScorer(pl)
                                : handleSelectLiveAssist(pl)
                            }
                            className="flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-extrabold text-slate-900 transition hover:border-emerald-500 hover:bg-emerald-50 dark:border-white/10 dark:bg-[#0B0E14] dark:text-white dark:hover:border-[#CCFF00]"
                          >
                            <Avatar
                              name={pl.name}
                              url={resolveParticipantAvatar(pl)}
                              size="xs"
                            />
                            <span className="truncate">{pl.name}</span>
                          </motion.button>
                        ))}
                    </div>

                    <div className="mt-4 flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          liveScorerPrompt.step === 'scorer'
                            ? handleSelectLiveScorer(null)
                            : handleSelectLiveAssist(null)
                        }
                        className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                      >
                        {liveScorerPrompt.step === 'scorer'
                          ? 'Omitir autor'
                          : 'Sin asistencia'}
                      </button>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Footer fijo */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-t border-slate-200/80 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 dark:border-white/[0.08] dark:bg-[#141923] classic:border-t-2 classic:border-[#1E4638] classic:bg-[#EFE2CC]">
              {match.status === 'completed' && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleResetMatch}
                  className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 transition active:bg-rose-100 hover:bg-rose-100 disabled:opacity-50 sm:w-auto dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Resetear a pendiente</span>
                </button>
              )}

              <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSafeClose}
                  className="min-h-[42px] flex-1 rounded-xl border border-slate-200/90 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 sm:flex-none dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  form="match-result-form"
                  disabled={saving}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2 text-xs font-extrabold tracking-wider text-white uppercase shadow-md transition active:scale-[0.98] hover:from-emerald-500 hover:to-teal-500 disabled:opacity-60 sm:flex-none dark:bg-[#CCFF00] dark:bg-none dark:text-[#0B0E14] dark:hover:bg-[#d9ff33] classic:border-2 classic:border-[#1E4638] classic:bg-[#D46F4D] classic:bg-none classic:text-[#FBF5E8] classic:shadow-[2px_2px_0_#1E4638]"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Guardar</span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}