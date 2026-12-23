import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  Crown,
  Loader2,
  Pencil,
  Play,
  RefreshCw,
  RotateCcw,
  Swords,
  UserX,
  Users,
} from 'lucide-react';
import { resolveParticipantAvatar } from '../utils/avatarUpload';
import { generateAmericanoRounds } from '../utils/extendedFormatsEngine';
import {
  computeGroupStageStandings,
  computeKnockoutSummary,
  computeLastStandingStandings,
  getKnockoutSeriesStatus,
  getSingleMatchWinner,
} from '../utils/tournamentEngine';
import { getEffectiveFormat } from '../utils/tournamentFormats';
import { resolveMatchOutcome } from '../utils/tournamentStatsEngine';
import Avatar from './Avatar';
import GroupStageBuilder from './GroupStageBuilder';

function FormMiniDots({ outcomes = [], align = 'left' }) {
  if (!outcomes || outcomes.length === 0) return null;
  return (
    <span
      className={`inline-flex items-center gap-0.5 ${
        align === 'right' ? 'justify-end' : 'justify-start'
      }`}
      title="Últimos partidos"
    >
      {outcomes.map((o, idx) => (
        <span
          key={idx}
          className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-sm text-[8px] font-black leading-none ${
            o === 'W'
              ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
              : o === 'D'
              ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
              : 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
          }`}
        >
          {o === 'W' ? 'G' : o === 'D' ? 'E' : 'P'}
        </span>
      ))}
    </span>
  );
}

export default function TournamentMatchesTab({
  tournament,
  participants,
  matches,
  eliminations,
  isAdmin,
  currentUserId,
  participantMap,
  generating,
  mutatingElimination,
  onGenerateMatches,
  onGenerateGroupStage = null,
  onResetGroupStageMatches = null,
  onOpenMatchModal,
  onEliminateParticipant,
  onRevertElimination,
  onResetAllEliminations,
  onGenerateNextSwissRound = null,
  onUpdateTournamentConfig = null,
}) {
  const effectiveFormat = getEffectiveFormat(tournament);
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  const [confirmResetEliminations, setConfirmResetEliminations] =
    useState(false);
  const [leagueFilter, setLeagueFilter] = useState('all');
  const [doubleElimView, setDoubleElimView] = useState('winners'); // 'winners' | 'losers' | 'final'
  const [groupStageView, setGroupStageView] = useState('groups'); // 'groups' | 'playoff' | 'knockout'
  const [selectedGroupFilter, setSelectedGroupFilter] = useState('all');

  const recentFormMap = useMemo(() => {
    const map = new Map();
    const ordered = [...(matches || [])]
      .filter((m) => !m.is_bye && m.status === 'completed')
      .sort((a, b) => {
        if (a.round_number !== b.round_number) {
          return a.round_number - b.round_number;
        }
        if (a.match_order !== b.match_order) {
          return a.match_order - b.match_order;
        }
        return (a.leg || 1) - (b.leg || 1);
      });

    ordered.forEach((m) => {
      const outcome = resolveMatchOutcome(m);
      if (!outcome) return;

      const pushForm = (id, res) => {
        if (!id) return;
        if (!map.has(id)) map.set(id, []);
        map.get(id).push(res);
      };

      if (outcome.isDraw) {
        pushForm(m.participant_a_id, 'D');
        pushForm(m.participant_b_id, 'D');
      } else {
        const aWon = outcome.winnerId === m.participant_a_id;
        pushForm(m.participant_a_id, aWon ? 'W' : 'L');
        pushForm(m.participant_b_id, aWon ? 'L' : 'W');
      }
    });

    const trimmed = new Map();
    map.forEach((list, id) => {
      trimmed.set(id, list.slice(-4));
    });
    return trimmed;
  }, [matches]);

  async function handleConfirmGenerate() {
    setConfirmRegenerate(false);
    await onGenerateMatches();
  }

  function renderLeagueMatchItem(m) {
    const pA = participantMap.get(m.participant_a_id);
    const pB = participantMap.get(m.participant_b_id);
    const isCompleted = m.status === 'completed';
    const hasScores = m.score_a !== null && m.score_b !== null;
    const winnerId = getSingleMatchWinner(m);
    const isDraw =
      isCompleted && (m.is_draw || (hasScores && m.score_a === m.score_b));
    const canEdit = isAdmin && pA && pB;
    const formA = recentFormMap.get(m.participant_a_id) || [];
    const formB = recentFormMap.get(m.participant_b_id) || [];

    const RowTag = canEdit ? motion.button : motion.div;

    return (
      <RowTag
        key={m.id}
        {...(canEdit
          ? {
              type: 'button',
              whileTap: { scale: 0.995 },
              onClick: () => onOpenMatchModal(m, null),
            }
          : {})}
        className={`flex min-h-[54px] w-full items-center justify-between gap-2 px-3 py-3 text-left transition-colors sm:gap-3 sm:px-4 ${
          canEdit
            ? 'cursor-pointer hover:bg-emerald-50/50 dark:hover:bg-emerald-500/10'
            : ''
        }`}
      >
        <div className="grid flex-1 grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3">
          <div className="flex min-w-0 items-center justify-end gap-2">
            <div className="min-w-0 text-right">
              <span
                className={`block truncate text-xs sm:text-sm ${
                  winnerId === m.participant_a_id
                    ? 'font-extrabold text-emerald-700 dark:text-emerald-400'
                    : isDraw
                    ? 'font-semibold text-slate-700 dark:text-slate-300'
                    : 'font-medium text-slate-800 dark:text-slate-200'
                }`}
              >
                {pA?.name || 'Por definir'}
              </span>
              {formA.length > 0 && (
                <div className="hidden sm:block">
                  <FormMiniDots outcomes={formA} align="right" />
                </div>
              )}
            </div>
            <Avatar
              name={pA?.name || '?'}
              url={resolveParticipantAvatar(pA)}
              size="xs"
              className="hidden sm:inline-flex"
            />
          </div>

          <div className="flex min-w-[68px] justify-center sm:min-w-[78px]">
            {!isCompleted ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                <Clock className="h-3 w-3" />
                <span>vs</span>
              </span>
            ) : hasScores ? (
              <span className="rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-xs font-bold text-white shadow-2xs tabular-nums dark:border dark:border-emerald-500/30 dark:bg-emerald-500/20 dark:text-emerald-200">
                {m.score_a} - {m.score_b}
              </span>
            ) : isDraw ? (
              <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
                Empate
              </span>
            ) : (
              <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                {winnerId === m.participant_a_id ? 'G - P' : 'P - G'}
              </span>
            )}
          </div>

          <div className="flex min-w-0 items-center justify-start gap-2">
            <Avatar
              name={pB?.name || '?'}
              url={resolveParticipantAvatar(pB)}
              size="xs"
              className="hidden sm:inline-flex"
            />
            <div className="min-w-0 text-left">
              <span
                className={`block truncate text-xs sm:text-sm ${
                  winnerId === m.participant_b_id
                    ? 'font-extrabold text-emerald-700 dark:text-emerald-400'
                    : isDraw
                    ? 'font-semibold text-slate-700 dark:text-slate-300'
                    : 'font-medium text-slate-800 dark:text-slate-200'
                }`}
              >
                {pB?.name || 'Por definir'}
              </span>
              {formB.length > 0 && (
                <div className="hidden sm:block">
                  <FormMiniDots outcomes={formB} align="left" />
                </div>
              )}
            </div>
          </div>
        </div>

        {canEdit && (
          <span className="shrink-0 rounded-lg p-1 text-slate-400">
            <Pencil className="h-3.5 w-3.5" />
          </span>
        )}
      </RowTag>
    );
  }

  function renderKnockoutBracketBlock(koMatchesSubset) {
    const koSummary = computeKnockoutSummary(participants, koMatchesSubset);
    const roundsMap = new Map();
    let thirdPlaceMatch = null;

    koMatchesSubset.forEach((m) => {
      if (m.round_name === 'Tercer puesto') {
        thirdPlaceMatch = m;
        return;
      }
      if (!roundsMap.has(m.round_number)) {
        roundsMap.set(m.round_number, {
          roundNumber: m.round_number,
          roundName: m.round_name,
          tiesMap: new Map(),
        });
      }
      const roundBucket = roundsMap.get(m.round_number);
      if (!roundBucket.tiesMap.has(m.match_order)) {
        roundBucket.tiesMap.set(m.match_order, []);
      }
      roundBucket.tiesMap.get(m.match_order).push(m);
    });

    const knockoutRounds = Array.from(roundsMap.values())
      .sort((a, b) => a.roundNumber - b.roundNumber)
      .map((round) => ({
        roundNumber: round.roundNumber,
        roundName: round.roundName,
        ties: Array.from(round.tiesMap.entries())
          .sort((a, b) => a[0] - b[0])
          .map(([matchOrder, tieMatches]) => ({
            matchOrder,
            tieMatches: [...tieMatches].sort((a, b) => a.leg - b.leg),
          })),
      }));

    return (
      <div>
        {koSummary.champion && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="podium-gold mb-5 flex items-center gap-3.5 rounded-2xl border p-4"
          >
            <Avatar
              name={koSummary.champion.name}
              url={resolveParticipantAvatar(koSummary.champion)}
              size="lg"
              highlight
            />
            <div>
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                <Crown className="h-3.5 w-3.5" />
                <span>¡Campeón de la Eliminatoria!</span>
              </span>
              <p className="text-lg font-black text-slate-900 dark:text-white">
                {koSummary.champion.name}
              </p>
            </div>
          </motion.div>
        )}

        <div className="flex gap-4 overflow-x-auto pb-3">
          {knockoutRounds.map((round, roundIdx) => (
            <motion.div
              key={round.roundNumber}
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{
                duration: 0.25,
                delay: Math.min(roundIdx * 0.06, 0.3),
              }}
              className="flex min-w-[285px] flex-1 flex-col gap-3"
            >
              <div className="rounded-xl border border-slate-200/80 bg-slate-100/85 px-3.5 py-2 text-center backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/90">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  {round.roundName}
                </h3>
              </div>

              <div className="flex flex-1 flex-col justify-around gap-3">
                {round.ties.map(({ matchOrder, tieMatches }) => {
                  const series = getKnockoutSeriesStatus(tieMatches);
                  const leg1 = tieMatches[0];
                  const leg2 = tieMatches[1] || null;
                  const player1 = participantMap.get(series.player1Id);
                  const player2 = participantMap.get(series.player2Id);

                  if (series.isBye) {
                    return (
                      <div
                        key={matchOrder}
                        className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/45"
                      >
                        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-400">
                          <span>Llave {matchOrder}</span>
                          <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            Pase libre (BYE)
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Avatar
                            name={player1?.name || 'Por definir'}
                            url={resolveParticipantAvatar(player1)}
                            size="xs"
                          />
                          <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                            {player1?.name || 'Por definir'}
                          </p>
                        </div>
                        <p className="mt-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                          Avanza automáticamente
                        </p>
                      </div>
                    );
                  }

                  const isSingleLeg = !leg2;

                  if (isSingleLeg) {
                    const canEdit =
                      isAdmin &&
                      Boolean(leg1.participant_a_id && leg1.participant_b_id);
                    const hasScores =
                      leg1.score_a !== null && leg1.score_b !== null;
                    const CardTag = canEdit ? motion.button : motion.div;

                    return (
                      <div
                        key={matchOrder}
                        className={`rounded-2xl border bg-white/85 p-3 backdrop-blur-sm transition-colors dark:bg-slate-900/75 ${
                          series.isCompleted
                            ? 'border-emerald-300/80 dark:border-emerald-500/35'
                            : 'border-slate-200/80 dark:border-slate-800'
                        }`}
                      >
                        <CardTag
                          {...(canEdit
                            ? {
                                type: 'button',
                                whileTap: { scale: 0.985 },
                                onClick: () => onOpenMatchModal(leg1, null),
                              }
                            : {})}
                          className={`min-h-[44px] w-full text-left ${
                            canEdit ? 'cursor-pointer' : ''
                          }`}
                        >
                          <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
                            <span className="font-semibold">Llave {matchOrder}</span>
                            <div className="flex items-center gap-1.5">
                              {canEdit && <Pencil className="h-3 w-3" />}
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <div
                              className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-sm ${
                                series.winnerId === leg1.participant_a_id
                                  ? 'bg-emerald-500/15 font-extrabold text-emerald-900 dark:text-emerald-200'
                                  : 'bg-slate-50/90 font-medium text-slate-700 dark:bg-slate-950/60 dark:text-slate-300'
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <Avatar
                                  name={player1?.name || '?'}
                                  url={resolveParticipantAvatar(player1)}
                                  size="xs"
                                />
                                <span className="truncate">
                                  {player1?.name || 'Por definir'}
                                </span>
                              </div>
                              <span className="ml-2 font-mono text-xs font-bold tabular-nums">
                                {hasScores
                                  ? leg1.score_a
                                  : series.winnerId === leg1.participant_a_id
                                  ? 'G'
                                  : ''}
                              </span>
                            </div>

                            <div
                              className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-sm ${
                                series.winnerId === leg1.participant_b_id
                                  ? 'bg-emerald-500/15 font-extrabold text-emerald-900 dark:text-emerald-200'
                                  : 'bg-slate-50/90 font-medium text-slate-700 dark:bg-slate-950/60 dark:text-slate-300'
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <Avatar
                                  name={player2?.name || '?'}
                                  url={resolveParticipantAvatar(player2)}
                                  size="xs"
                                />
                                <span className="truncate">
                                  {player2?.name || 'Por definir'}
                                </span>
                              </div>
                              <span className="ml-2 font-mono text-xs font-bold tabular-nums">
                                {hasScores
                                  ? leg1.score_b
                                  : series.winnerId === leg1.participant_b_id
                                  ? 'G'
                                  : ''}
                              </span>
                            </div>
                          </div>

                          {series.resolvedByTiebreak && (
                            <p className="mt-2 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                              Avanza por desempate:{' '}
                              {participantMap.get(series.winnerId)?.name}
                            </p>
                          )}
                        </CardTag>
                      </div>
                    );
                  }

                  const bothPlayersReady = Boolean(
                    leg1.participant_a_id && leg1.participant_b_id
                  );

                  return (
                    <div
                      key={matchOrder}
                      className={`rounded-2xl border bg-white/85 p-3 backdrop-blur-sm dark:bg-slate-900/75 ${
                        series.isCompleted
                          ? 'border-emerald-300/80 dark:border-emerald-500/35'
                          : 'border-slate-200/80 dark:border-slate-800'
                      }`}
                    >
                      <div className="mb-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-semibold">Llave {matchOrder}</span>
                        {series.hasAggregate && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 tabular-nums dark:bg-slate-800 dark:text-slate-200">
                            Global: {series.agg1} - {series.agg2}
                          </span>
                        )}
                      </div>

                      <div className="mb-2.5 space-y-1">
                        <div
                          className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-1 text-xs ${
                            series.winnerId === series.player1Id
                              ? 'bg-emerald-500/15 font-extrabold text-emerald-900 dark:text-emerald-200'
                              : 'bg-slate-50/90 font-medium text-slate-700 dark:bg-slate-950/60 dark:text-slate-300'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-1.5">
                            <Avatar
                              name={player1?.name || '?'}
                              url={resolveParticipantAvatar(player1)}
                              size="xs"
                            />
                            <span className="truncate">
                              {player1?.name || 'Por definir'}
                            </span>
                          </div>
                          {series.winnerId === series.player1Id && (
                            <span className="text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
                              Avanza
                            </span>
                          )}
                        </div>

                        <div
                          className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-1 text-xs ${
                            series.winnerId === series.player2Id
                              ? 'bg-emerald-500/15 font-extrabold text-emerald-900 dark:text-emerald-200'
                              : 'bg-slate-50/90 font-medium text-slate-700 dark:bg-slate-950/60 dark:text-slate-300'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-1.5">
                            <Avatar
                              name={player2?.name || '?'}
                              url={resolveParticipantAvatar(player2)}
                              size="xs"
                            />
                            <span className="truncate">
                              {player2?.name || 'Por definir'}
                            </span>
                          </div>
                          {series.winnerId === series.player2Id && (
                            <span className="text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
                              Avanza
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5 border-t border-slate-100 pt-2 dark:border-slate-800">
                        {[leg1, leg2].map((legMatch) => {
                          const sibling = legMatch.leg === 1 ? leg2 : leg1;
                          const canEditLeg = isAdmin && bothPlayersReady;
                          const LegTag = canEditLeg ? motion.button : motion.div;
                          const legHasScores =
                            legMatch.score_a !== null && legMatch.score_b !== null;
                          const legWinner = getSingleMatchWinner(legMatch);

                          return (
                            <LegTag
                              key={legMatch.id}
                              {...(canEditLeg
                                ? {
                                    type: 'button',
                                    whileTap: { scale: 0.985 },
                                    onClick: () =>
                                      onOpenMatchModal(legMatch, sibling),
                                  }
                                : {})}
                              className={`flex min-h-[44px] w-full items-center justify-between rounded-lg border border-slate-200/80 bg-slate-50/70 px-2.5 py-1.5 text-[11px] transition-colors dark:border-slate-800 dark:bg-slate-950/50 ${
                                canEditLeg
                                  ? 'cursor-pointer hover:border-emerald-400 hover:bg-emerald-50/50 dark:hover:border-emerald-500/40 dark:hover:bg-emerald-500/10'
                                  : ''
                              }`}
                            >
                              <span className="inline-flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300">
                                <span>{legMatch.leg === 1 ? 'Ida' : 'Vuelta'}</span>
                              </span>
                              <span className="font-mono font-bold text-slate-800 tabular-nums dark:text-slate-100">
                                {legMatch.status === 'pending'
                                  ? 'Pendiente'
                                  : legHasScores
                                  ? `${legMatch.score_a} - ${legMatch.score_b}`
                                  : legWinner
                                  ? `Ganó ${
                                      participantMap.get(legWinner)?.name || ''
                                    }`
                                  : 'Cargado'}
                              </span>
                            </LegTag>
                          );
                        })}
                      </div>

                      {series.resolvedByTiebreak && (
                        <p className="mt-2 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                          Desempate: {participantMap.get(series.winnerId)?.name}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </motion.div>
          ))}
        </div>

        {thirdPlaceMatch && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24 }}
            className="podium-bronze mt-5 rounded-2xl border p-4"
          >
            <div className="mb-2.5 flex items-center justify-between">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-orange-800 dark:text-orange-200">
                Partido por el 3.º puesto
              </h4>
              {isAdmin &&
                thirdPlaceMatch.participant_a_id &&
                thirdPlaceMatch.participant_b_id && (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => onOpenMatchModal(thirdPlaceMatch, null)}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-orange-300/80 bg-white/90 px-3 py-1.5 text-xs font-semibold text-orange-800 transition hover:bg-orange-100/70 dark:border-orange-500/35 dark:bg-slate-900/90 dark:text-orange-200 dark:hover:bg-orange-500/20"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>
                      {thirdPlaceMatch.status === 'completed'
                        ? 'Editar'
                        : 'Cargar resultado'}
                    </span>
                  </motion.button>
                )}
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-xl border border-orange-200/80 bg-white/90 px-4 py-3 text-sm dark:border-orange-500/25 dark:bg-slate-900/85">
              <div className="flex min-w-0 items-center justify-end gap-2">
                <span
                  className={`truncate text-right ${
                    getSingleMatchWinner(thirdPlaceMatch) ===
                    thirdPlaceMatch.participant_a_id
                      ? 'font-extrabold text-emerald-700 dark:text-emerald-400'
                      : 'font-semibold text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {participantMap.get(thirdPlaceMatch.participant_a_id)?.name ||
                    'Perdedor Semifinal 1'}
                </span>
                <Avatar
                  name={
                    participantMap.get(thirdPlaceMatch.participant_a_id)?.name ||
                    '?'
                  }
                  url={resolveParticipantAvatar(
                    participantMap.get(thirdPlaceMatch.participant_a_id)
                  )}
                  size="xs"
                />
              </div>

              <span className="rounded-lg bg-slate-100 px-3 py-1 font-mono text-xs font-bold text-slate-800 tabular-nums dark:bg-slate-800 dark:text-slate-100">
                {thirdPlaceMatch.status === 'completed'
                  ? thirdPlaceMatch.score_a !== null &&
                    thirdPlaceMatch.score_b !== null
                    ? `${thirdPlaceMatch.score_a} - ${thirdPlaceMatch.score_b}`
                    : 'Definido'
                  : 'vs'}
              </span>

              <div className="flex min-w-0 items-center justify-start gap-2">
                <Avatar
                  name={
                    participantMap.get(thirdPlaceMatch.participant_b_id)?.name ||
                    '?'
                  }
                  url={resolveParticipantAvatar(
                    participantMap.get(thirdPlaceMatch.participant_b_id)
                  )}
                  size="xs"
                />
                <span
                  className={`truncate text-left ${
                    getSingleMatchWinner(thirdPlaceMatch) ===
                    thirdPlaceMatch.participant_b_id
                      ? 'font-extrabold text-emerald-700 dark:text-emerald-400'
                      : 'font-semibold text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {participantMap.get(thirdPlaceMatch.participant_b_id)?.name ||
                    'Perdedor Semifinal 2'}
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    );
  }

  // FORMATO: ÚLTIMO EN PIE
  if (tournament.format === 'last_standing') {
    const ls = computeLastStandingStandings(participants, eliminations);
    const canEliminateMore =
      participants.length >= 2 && ls.stillStanding.length > 1;

    return (
      <div className="space-y-6">
        {participants.length < 2 && (
          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/80 p-4 text-xs font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/12 dark:text-amber-200">
            Agrega al menos 2 participantes para iniciar la dinámica de Último
            en pie.
          </div>
        )}

        <AnimatePresence>
          {ls.champion && (
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 360, damping: 26 }}
              className="podium-gold flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5"
            >
              <div className="flex items-center gap-3.5">
                <Avatar
                  name={ls.champion.name}
                  url={resolveParticipantAvatar(ls.champion)}
                  size="lg"
                  highlight
                />
                <div>
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    <Crown className="h-3.5 w-3.5" />
                    <span>¡Tenemos Campeón!</span>
                  </span>
                  <h3 className="text-xl font-black text-slate-900 dark:text-white">
                    {ls.champion.name}
                  </h3>
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Es el único jugador que permanece en pie.
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {isAdmin && eliminations.length > 0 && (
          <div className="flex justify-end">
            <AnimatePresence mode="wait">
              {!confirmResetEliminations ? (
                <motion.button
                  key="reset-elim-btn"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  type="button"
                  disabled={mutatingElimination}
                  onClick={() => setConfirmResetEliminations(true)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white/80 px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-rose-600 disabled:opacity-50 dark:border-slate-700/80 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-rose-400"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reiniciar eliminaciones</span>
                </motion.button>
              ) : (
                <motion.div
                  key="reset-elim-confirm"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs dark:border-rose-500/30 dark:bg-rose-500/15"
                >
                  <span className="font-semibold text-rose-700 dark:text-rose-200">
                    ¿Volver todos a En pie?
                  </span>
                  <button
                    type="button"
                    disabled={mutatingElimination}
                    onClick={async () => {
                      setConfirmResetEliminations(false);
                      await onResetAllEliminations();
                    }}
                    className="min-h-[44px] rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white hover:bg-rose-700"
                  >
                    Confirmar
                  </button>
                  <button
                    type="button"
                    disabled={mutatingElimination}
                    onClick={() => setConfirmResetEliminations(false)}
                    className="min-h-[44px] rounded-lg bg-white px-3 py-1 font-semibold text-slate-600 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    Cancelar
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/35 p-4 backdrop-blur-xs dark:border-emerald-500/25 dark:bg-emerald-500/8">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-emerald-900 dark:text-emerald-200">
                <Users className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>En pie ({ls.stillStanding.length})</span>
              </h3>
            </div>

            {ls.stillStanding.length === 0 ? (
              <p className="rounded-xl border border-dashed border-emerald-200 bg-white/70 px-3 py-6 text-center text-xs text-slate-500 dark:border-emerald-500/25 dark:bg-slate-900/50 dark:text-slate-400">
                No quedan jugadores en pie.
              </p>
            ) : (
              <ul className="space-y-2">
                <AnimatePresence initial={false}>
                  {ls.stillStanding.map((player) => {
                    const isMine = player.user_id === currentUserId;
                    const isChamp = ls.champion?.id === player.id;
                    return (
                      <motion.li
                        layout
                        key={player.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.94 }}
                        transition={{
                          type: 'spring',
                          stiffness: 380,
                          damping: 28,
                        }}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
                          isChamp
                            ? 'podium-gold'
                            : 'border-emerald-200/80 bg-white/90 dark:border-emerald-500/25 dark:bg-slate-900/85'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Avatar
                            name={player.name}
                            url={resolveParticipantAvatar(player)}
                            size="sm"
                            highlight={isChamp}
                          />
                          <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {player.name}
                          </span>
                          {isMine && (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              Tú
                            </span>
                          )}
                        </div>

                        {isAdmin && canEliminateMore && (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.95 }}
                            disabled={mutatingElimination}
                            onClick={() => onEliminateParticipant(player.id)}
                            className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
                          >
                            <UserX className="h-3.5 w-3.5" />
                            <span>Eliminar</span>
                          </motion.button>
                        )}
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/75 p-4 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/55">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-200">
                <UserX className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                <span>Eliminados ({ls.eliminated.length})</span>
              </h3>
            </div>

            {ls.eliminated.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 bg-white/80 px-3 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                Todavía no hay jugadores eliminados.
              </p>
            ) : (
              <ul className="space-y-2">
                <AnimatePresence initial={false}>
                  {ls.eliminated.map((player) => {
                    const elim = ls.eliminationMap.get(player.id);
                    return (
                      <motion.li
                        layout
                        key={player.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.94 }}
                        transition={{
                          type: 'spring',
                          stiffness: 380,
                          damping: 28,
                        }}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900/85"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-extrabold text-slate-600 tabular-nums dark:bg-slate-800 dark:text-slate-300">
                            #{elim?.elimination_order}
                          </span>
                          <Avatar
                            name={player.name}
                            url={resolveParticipantAvatar(player)}
                            size="xs"
                            className="opacity-70 grayscale"
                          />
                          <span className="truncate text-sm font-medium text-slate-500 line-through dark:text-slate-400">
                            {player.name}
                          </span>
                        </div>

                        {isAdmin && elim && (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.95 }}
                            disabled={mutatingElimination}
                            onClick={() => onRevertElimination(elim)}
                            className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Revertir</span>
                          </motion.button>
                        )}
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
            )}
          </div>
        </div>
      </div>
    );
  }

  // FORMATO: FASE DE GRUPOS Y ELIMINACIÓN (group_stage)
  if (tournament.format === 'group_stage') {
    if (matches.length === 0) {
      return (
        <GroupStageBuilder
          tournament={tournament}
          participants={participants}
          isAdmin={isAdmin}
          generating={generating}
          onGenerateGroupStage={onGenerateGroupStage}
        />
      );
    }

    const groupData = computeGroupStageStandings(
      tournament,
      participants,
      matches
    );
    const hasPlayoff = groupData.playoffMatches.length > 0;
    const regularAll = matches.filter((m) => !m.is_bye);
    const completedAll = regularAll.filter((m) => m.status === 'completed');
    const progressPct =
      regularAll.length > 0
        ? Math.round((completedAll.length / regularAll.length) * 100)
        : 0;

    return (
      <div className="space-y-5">
        {/* Barra progreso + botón reconfigurar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/75 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex flex-1 flex-col gap-1.5 sm:max-w-xs">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-600 tabular-nums dark:text-slate-300">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>
                  {completedAll.length} de {regularAll.length} partidos jugados
                </span>
              </span>
              <span className="font-bold text-emerald-700 dark:text-emerald-300">
                {progressPct}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {isAdmin && (
            <div>
              <AnimatePresence mode="wait">
                {!confirmRegenerate ? (
                  <button
                    type="button"
                    disabled={generating}
                    onClick={() => setConfirmRegenerate(true)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Reconfigurar grupos</span>
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs dark:border-amber-500/30 dark:bg-amber-500/15">
                    <span className="font-semibold text-amber-900 dark:text-amber-200">
                      Se borrarán los partidos actuales. ¿Continuar?
                    </span>
                    <button
                      type="button"
                      disabled={generating}
                      onClick={async () => {
                        setConfirmRegenerate(false);
                        if (onResetGroupStageMatches) {
                          await onResetGroupStageMatches();
                        }
                      }}
                      className="min-h-[44px] rounded-lg bg-amber-600 px-3 py-1 font-semibold text-white"
                    >
                      Sí, reconfigurar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRegenerate(false)}
                      className="min-h-[44px] rounded-lg bg-white px-3 py-1 font-semibold text-slate-700"
                    >
                      Cancelar
                    </button>
                  </div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>

        {/* Selector de Fase */}
        <div className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-slate-200/80 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-950/70">
          <button
            type="button"
            onClick={() => setGroupStageView('groups')}
            className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-bold transition ${
              groupStageView === 'groups'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Fase de Grupos
          </button>

          {hasPlayoff && (
            <button
              type="button"
              onClick={() => setGroupStageView('playoff')}
              className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-bold transition ${
                groupStageView === 'playoff'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Playoff
            </button>
          )}

          <button
            type="button"
            onClick={() => setGroupStageView('knockout')}
            className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-bold transition ${
              groupStageView === 'knockout'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Eliminatoria Final
          </button>
        </div>

        {groupStageView === 'groups' && (
          <div className="space-y-4">
            {/* Filtro de grupo */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedGroupFilter('all')}
                className={`min-h-[38px] rounded-xl border px-3 py-1 text-xs font-bold transition ${
                  selectedGroupFilter === 'all'
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                Todos los grupos
              </button>
              {groupData.groups.map((g) => (
                <button
                  key={g.groupName}
                  type="button"
                  onClick={() => setSelectedGroupFilter(g.groupName)}
                  className={`min-h-[38px] rounded-xl border px-3 py-1 text-xs font-bold transition ${
                    selectedGroupFilter === g.groupName
                      ? 'border-emerald-500 bg-emerald-600 text-white'
                      : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {g.groupName}
                </button>
              ))}
            </div>

            {groupData.groups
              .filter(
                (g) =>
                  selectedGroupFilter === 'all' ||
                  g.groupName === selectedGroupFilter
              )
              .map((g) => {
                const regularGroupMatches = g.matches.filter((m) => !m.is_bye);
                return (
                  <div
                    key={g.groupName}
                    className="border-y border-slate-200/80 dark:border-white/[0.08] classic:border-[#1E4638]/25"
                  >
                    <div className="flex items-center justify-between border-b border-slate-200/80 py-2 dark:border-white/[0.08] classic:border-[#1E4638]/20">
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {g.groupName}
                      </h3>
                      <span className="text-xs font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                        {g.completedMatches}/{g.totalMatches} jugados
                      </span>
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {regularGroupMatches.map((m) => (
                        <div key={m.id}>
                          <div className="bg-slate-50/40 px-4 pt-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:bg-slate-950/30">
                            {m.round_name}
                          </div>
                          {renderLeagueMatchItem(m)}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
          </div>
        )}

        {groupStageView === 'playoff' && hasPlayoff && (
          <div className="space-y-4">
            {!groupData.allGroupsCompleted && (
              <div className="rounded-2xl border border-sky-200 bg-sky-50 p-3.5 text-xs font-semibold text-sky-900 dark:border-sky-500/35 dark:bg-sky-500/15 dark:text-sky-200">
                Los cruces de Playoff se llenarán automáticamente apenas finalicen todos los partidos de la Fase de Grupos.
              </div>
            )}
            {renderKnockoutBracketBlock(groupData.playoffMatches)}
          </div>
        )}

        {groupStageView === 'knockout' && (
          <div className="space-y-4">
            {!groupData.allGroupsCompleted && (
              <div className="rounded-2xl border border-sky-200 bg-sky-50 p-3.5 text-xs font-semibold text-sky-900 dark:border-sky-500/35 dark:bg-sky-500/15 dark:text-sky-200">
                Los clasificados a la Eliminatoria Final se definirán automáticamente cuando termine la Fase de Grupos{hasPlayoff ? ' y los cruces de Playoff' : ''}.
              </div>
            )}
            {renderKnockoutBracketBlock(groupData.knockoutMatches)}
          </div>
        )}
      </div>
    );
  }

  if (tournament.format !== 'league' && tournament.format !== 'knockout') {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900/40">
        <Swords className="mx-auto mb-3 h-8 w-8 text-slate-400" />
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Formato personalizado
        </h3>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
          La generación automática de cruces está disponible para Liga,
          Eliminatoria, Grupos + Eliminación y Último en pie.
        </p>
      </div>
    );
  }

  if (
    matches.length === 0 &&
    effectiveFormat !== 'americano' &&
    effectiveFormat !== 'free_for_all'
  ) {
    const canGenerate =
      effectiveFormat === 'double_elimination'
        ? participants.length >= 3
        : participants.length >= 2;
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="border-y border-dashed border-slate-200 px-6 py-12 text-center dark:border-slate-800"
      >
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-emerald-600 shadow-xs dark:bg-slate-800 dark:text-emerald-400">
          <Swords className="h-6 w-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          {effectiveFormat === 'double_elimination'
            ? 'Llaves de Doble Eliminación sin generar'
            : effectiveFormat === 'swiss'
            ? 'Ronda Suiza 1 sin generar'
            : effectiveFormat === 'league'
            ? 'Fixture de Liga sin generar'
            : 'Llaves de Eliminatoria sin generar'}
        </h3>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
          {!canGenerate
            ? 'Necesitas al menos 2 participantes en la lista para poder sortear los cruces.'
            : isAdmin
            ? `Hay ${participants.length} participantes listos. Genera el fixture automáticamente para comenzar.`
            : 'El administrador todavía no generó los cruces del torneo.'}
        </p>

        {isAdmin && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            disabled={!canGenerate || generating}
            onClick={onGenerateMatches}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-600/20 transition hover:from-emerald-500 hover:to-teal-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {generating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            <span>{generating ? 'Generando cruces...' : 'Generar cruces'}</span>
          </motion.button>
        )}
      </motion.div>
    );
  }

  // ===== FORMATO AMERICANO (Rotación automática de parejas 2v2) =====
  if (effectiveFormat === 'americano') {
    const rounds = Array.isArray(tournament?.config?.americano_rounds)
      ? tournament.config.americano_rounds
      : [];
    const targetRounds = Number(tournament?.config?.americano_rounds_count) || 4;
    const canGenerateAm = participants.length >= 4;

    async function handleGenerateAmericano() {
      if (!isAdmin || !onUpdateTournamentConfig || !canGenerateAm) return;
      const generated = generateAmericanoRounds(participants, targetRounds);
      await onUpdateTournamentConfig({ americano_rounds: generated });
    }

    async function handleUpdateAmericanoScore(roundNumber, matchId, field, rawValue) {
      if (!isAdmin || !onUpdateTournamentConfig) return;
      const val = rawValue === '' ? null : Number(rawValue);
      const updated = rounds.map((r) => {
        if (r.roundNumber !== roundNumber) return r;
        return {
          ...r,
          matches: (r.matches || []).map((m) =>
            m.id === matchId ? { ...m, [field]: Number.isNaN(val) ? null : val } : m
          ),
        };
      });
      await onUpdateTournamentConfig({ americano_rounds: updated });
    }

    if (rounds.length === 0) {
      return (
        <div className="border-y border-dashed border-slate-200 px-6 py-12 text-center dark:border-slate-800">
          <Swords className="mx-auto mb-3 h-8 w-8 text-emerald-500" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Rondas Americano sin generar
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {!canGenerateAm
              ? 'Se necesitan al menos 4 participantes para armar parejas rotativas 2 vs 2.'
              : isAdmin
              ? `Hay ${participants.length} jugadores listos para rotar parejas durante ${targetRounds} rondas.`
              : 'El administrador todavía no generó las rondas rotativas.'}
          </p>
          {isAdmin && (
            <button
              type="button"
              disabled={!canGenerateAm}
              onClick={handleGenerateAmericano}
              className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-extrabold text-white uppercase shadow-sm hover:bg-emerald-700 disabled:opacity-50 dark:bg-[#CCFF00] dark:text-[#0B0E14] classic:bg-[#C85A38] classic:text-white"
            >
              <Play className="h-4 w-4" />
              <span>Generar {targetRounds} rondas Americano</span>
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-5">
        {isAdmin && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleGenerateAmericano}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Resortear parejas</span>
            </button>
          </div>
        )}

        {rounds.map((round) => (
          <div
            key={round.roundNumber}
            className="border-y border-slate-200/80 dark:border-white/[0.08] classic:border-[#184234]/20"
          >
            <div className="flex items-center justify-between border-b border-slate-200/80 py-2 dark:border-white/[0.08]">
              <h3 className="text-sm font-black text-slate-900 uppercase dark:text-white">
                {round.name}
              </h3>
              {round.resting?.length > 0 && (
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Descansa:{' '}
                  {round.resting
                    .map((id) => participantMap.get(id)?.name || '?')
                    .join(', ')}
                </span>
              )}
            </div>

            <div className="divide-y divide-slate-200/60 dark:divide-white/[0.06]">
              {(round.matches || []).map((m) => {
                const namesA = (m.teamA || [])
                  .map((id) => participantMap.get(id)?.name || '?')
                  .join(' & ');
                const namesB = (m.teamB || [])
                  .map((id) => participantMap.get(id)?.name || '?')
                  .join(' & ');
                return (
                  <div
                    key={m.id}
                    className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-3 text-xs sm:text-sm"
                  >
                    <p className="truncate text-right font-bold text-slate-900 dark:text-white">
                      {namesA}
                    </p>
                    <div className="flex items-center gap-1.5">
                      {isAdmin ? (
                        <>
                          <input
                            type="number"
                            min={0}
                            value={m.scoreA ?? ''}
                            onChange={(e) =>
                              handleUpdateAmericanoScore(
                                round.roundNumber,
                                m.id,
                                'scoreA',
                                e.target.value
                              )
                            }
                            placeholder="-"
                            className="h-9 w-12 rounded-lg border border-slate-200 bg-white text-center font-mono text-sm font-black text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-white/15 dark:bg-[#141923] dark:text-white"
                          />
                          <span className="font-bold text-slate-400">-</span>
                          <input
                            type="number"
                            min={0}
                            value={m.scoreB ?? ''}
                            onChange={(e) =>
                              handleUpdateAmericanoScore(
                                round.roundNumber,
                                m.id,
                                'scoreB',
                                e.target.value
                              )
                            }
                            placeholder="-"
                            className="h-9 w-12 rounded-lg border border-slate-200 bg-white text-center font-mono text-sm font-black text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-white/15 dark:bg-[#141923] dark:text-white"
                          />
                        </>
                      ) : (
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-black text-slate-900 dark:bg-white/10 dark:text-white">
                          {m.scoreA ?? '-'} - {m.scoreB ?? '-'}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-left font-bold text-slate-900 dark:text-white">
                      {namesB}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  }

  // ===== FORMATO PUNTAJE DIRECTO / CONTRARRELOJ (Free-for-All) =====
  if (effectiveFormat === 'free_for_all') {
    const ffaRounds = Array.isArray(tournament?.config?.ffa_rounds)
      ? tournament.config.ffa_rounds
      : [];
    const unit = tournament?.config?.ffa_unit || 'pts';

    async function handleAddFfaRound() {
      if (!isAdmin || !onUpdateTournamentConfig) return;
      const nextNum = ffaRounds.length + 1;
      const nextRounds = [
        ...ffaRounds,
        { id: `ffa-${Date.now()}`, name: `Ronda ${nextNum}`, scores: {} },
      ];
      await onUpdateTournamentConfig({ ffa_rounds: nextRounds });
    }

    async function handleUpdateFfaScore(roundId, participantId, rawVal) {
      if (!isAdmin || !onUpdateTournamentConfig) return;
      const updated = ffaRounds.map((r) => {
        if (r.id !== roundId) return r;
        const nextScores = { ...(r.scores || {}) };
        if (rawVal === '') delete nextScores[participantId];
        else nextScores[participantId] = Number(rawVal);
        return { ...r, scores: nextScores };
      });
      await onUpdateTournamentConfig({ ffa_rounds: updated });
    }

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Cargá los {unit} de cada participante por ronda. La tabla se actualiza sola.
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={handleAddFfaRound}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-extrabold text-white uppercase hover:bg-emerald-700 dark:bg-[#CCFF00] dark:text-[#0B0E14] classic:bg-[#C85A38] classic:text-white"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Nueva Ronda</span>
            </button>
          )}
        </div>

        {ffaRounds.length === 0 ? (
          <div className="border-y border-dashed border-slate-200 px-6 py-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            Todavía no hay rondas creadas. {isAdmin ? 'Tocá "Nueva Ronda" para cargar puntajes.' : ''}
          </div>
        ) : (
          ffaRounds.map((round) => (
            <div
              key={round.id}
              className="border-y border-slate-200/80 dark:border-white/[0.08] classic:border-[#184234]/20"
            >
              <div className="border-b border-slate-200/80 py-2 dark:border-white/[0.08]">
                <h3 className="text-sm font-black text-slate-900 uppercase dark:text-white">
                  {round.name}
                </h3>
              </div>
              <div className="divide-y divide-slate-200/60 dark:divide-white/[0.06]">
                {participants.map((p) => {
                  const val = round.scores?.[p.id] ?? '';
                  return (
                    <div
                      key={`${round.id}-${p.id}`}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar
                          name={p.name}
                          url={resolveParticipantAvatar(p)}
                          size="sm"
                        />
                        <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                          {p.name}
                        </span>
                      </div>
                      {isAdmin ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step="any"
                            value={val}
                            onChange={(e) =>
                              handleUpdateFfaScore(round.id, p.id, e.target.value)
                            }
                            placeholder="—"
                            className="h-9 w-24 rounded-lg border border-slate-200 bg-white px-2 text-right font-mono text-sm font-black text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-white/15 dark:bg-[#141923] dark:text-white"
                          />
                          <span className="text-xs font-bold text-slate-400">{unit}</span>
                        </div>
                      ) : (
                        <span className="font-mono text-sm font-black text-emerald-700 dark:text-[#CCFF00]">
                          {val !== '' ? `${val} ${unit}` : '—'}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    );
  }

  // ===== FORMATO DOBLE ELIMINACIÓN (Ganadores + Perdedores + Gran Final) =====
  if (effectiveFormat === 'double_elimination' && matches.length > 0) {
    const wbMatches = matches.filter((m) => m.round_number < 100 && !m.is_bye);
    const lbMatches = matches.filter(
      (m) => m.round_number >= 100 && m.round_number < 200 && !m.is_bye
    );
    const gfMatches = matches.filter((m) => m.round_number >= 200);

    const activeList =
      doubleElimView === 'winners'
        ? wbMatches
        : doubleElimView === 'losers'
        ? lbMatches
        : gfMatches;

    const groupedByRound = Array.from(
      activeList.reduce((acc, m) => {
        if (!acc.has(m.round_number)) {
          acc.set(m.round_number, {
            roundNumber: m.round_number,
            roundName: m.round_name,
            items: [],
          });
        }
        acc.get(m.round_number).items.push(m);
        return acc;
      }, new Map()).values()
    ).sort((a, b) => a.roundNumber - b.roundNumber);

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200/80 bg-slate-100/85 p-1 dark:border-white/[0.08] dark:bg-[#141923] classic:bg-[#F1EADF]">
          {[
            { id: 'winners', label: 'Ganadores' },
            { id: 'losers', label: 'Perdedores' },
            { id: 'final', label: 'Gran Final' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setDoubleElimView(tab.id)}
              className={`min-h-[36px] rounded-lg px-2 py-1.5 text-[11px] font-extrabold uppercase transition ${
                doubleElimView === tab.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#CCFF00] dark:text-[#0B0E14] classic:bg-[#184234] classic:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="space-y-4">
          {groupedByRound.map((grp) => (
            <div
              key={grp.roundNumber}
              className="border-y border-slate-200/80 dark:border-white/[0.08] classic:border-[#184234]/20"
            >
              <div className="border-b border-slate-200/80 py-2 dark:border-white/[0.08]">
                <h3 className="text-sm font-black text-slate-900 uppercase dark:text-white">
                  {grp.roundName}
                </h3>
              </div>
              <div className="divide-y divide-slate-200/60 dark:divide-white/[0.06]">
                {grp.items.map((m) => renderLeagueMatchItem(m))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const regularMatches = matches.filter((m) => !m.is_bye);
  const completedRegularMatches = regularMatches.filter(
    (m) => m.status === 'completed'
  );
  const progressPct =
    regularMatches.length > 0
      ? Math.round(
          (completedRegularMatches.length / regularMatches.length) * 100
        )
      : 0;

  const currentSwissRound = matches.reduce(
    (max, m) => Math.max(max, m.round_number || 0),
    0
  );
  const targetSwissRounds = Number(tournament?.config?.swiss_rounds) || 3;
  const allCurrentSwissDone =
    effectiveFormat === 'swiss' &&
    matches.length > 0 &&
    matches.every((m) => m.status === 'completed');

  const headerControls = (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-3 dark:border-white/[0.08]">
      {effectiveFormat === 'swiss' &&
        isAdmin &&
        onGenerateNextSwissRound &&
        allCurrentSwissDone &&
        currentSwissRound < targetSwissRounds && (
          <button
            type="button"
            disabled={generating}
            onClick={onGenerateNextSwissRound}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-1.5 text-xs font-extrabold text-white uppercase shadow-sm hover:bg-violet-700 disabled:opacity-50 dark:bg-[#CCFF00] dark:text-[#0B0E14] classic:bg-[#C85A38] classic:text-white"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Generar Ronda Suiza {currentSwissRound + 1}</span>
          </button>
        )}
      <div className="flex flex-1 flex-col gap-1.5 sm:max-w-xs">
        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-600 tabular-nums dark:text-slate-300">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>
              {completedRegularMatches.length} de {regularMatches.length}{' '}
              partidos completados
            </span>
          </span>
          <span className="font-bold text-emerald-700 dark:text-emerald-300">
            {progressPct}%
          </span>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500"
          />
        </div>
      </div>

      {isAdmin && (
        <div>
          <AnimatePresence mode="wait">
            {!confirmRegenerate ? (
              <motion.button
                key="regen-btn"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                type="button"
                disabled={generating || participants.length < 2}
                onClick={() => setConfirmRegenerate(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Regenerar cruces</span>
              </motion.button>
            ) : (
              <motion.div
                key="regen-confirm"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs dark:border-amber-500/30 dark:bg-amber-500/15"
              >
                <span className="font-semibold text-amber-900 dark:text-amber-200">
                  Se borrarán resultados actuales. ¿Regenerar?
                </span>
                <button
                  type="button"
                  disabled={generating}
                  onClick={handleConfirmGenerate}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-amber-600 px-3 py-1 font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  {generating && <Loader2 className="h-3 w-3 animate-spin" />}
                  <span>Sí, regenerar</span>
                </button>
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => setConfirmRegenerate(false)}
                  className="min-h-[44px] rounded-lg bg-white px-3 py-1 font-semibold text-slate-700 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Cancelar
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );

  // FORMATO: LIGA
  if (tournament.format === 'league') {
    const roundsMap = new Map();
    matches.forEach((m) => {
      if (!roundsMap.has(m.round_number)) {
        roundsMap.set(m.round_number, {
          roundNumber: m.round_number,
          roundName: m.round_name,
          regular: [],
          byeMatch: null,
        });
      }
      const bucket = roundsMap.get(m.round_number);
      if (m.is_bye) {
        bucket.byeMatch = m;
      } else {
        bucket.regular.push(m);
      }
    });

    const roundGroups = Array.from(roundsMap.values()).sort(
      (a, b) => a.roundNumber - b.roundNumber
    );

    const visibleGroups = roundGroups
      .map((group) => ({
        ...group,
        regular: group.regular.filter((m) => {
          if (leagueFilter === 'pending') return m.status === 'pending';
          if (leagueFilter === 'completed') return m.status === 'completed';
          return true;
        }),
      }))
      .filter((group) => group.regular.length > 0 || leagueFilter === 'all');

    return (
      <div>
        {headerControls}

        <div className="mb-4 inline-flex flex-wrap gap-1.5 rounded-2xl border border-slate-200/80 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-950/70">
          {[
            { id: 'all', label: 'Todas las fechas' },
            { id: 'pending', label: 'Pendientes' },
            { id: 'completed', label: 'Jugados' },
          ].map((filterItem) => {
            const active = leagueFilter === filterItem.id;
            return (
              <button
                key={filterItem.id}
                type="button"
                onClick={() => setLeagueFilter(filterItem.id)}
                className={`relative min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                  active
                    ? 'text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="league-filter-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 shadow-xs"
                  />
                )}
                <span className="relative z-10">{filterItem.label}</span>
              </button>
            );
          })}
        </div>

        {visibleGroups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 py-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
            No hay partidos para el filtro seleccionado.
          </div>
        ) : (
          <div className="space-y-4">
            {visibleGroups.map((group, groupIdx) => {
              const byePlayer = group.byeMatch
                ? participantMap.get(group.byeMatch.participant_a_id)
                : null;

              return (
                <motion.div
                  key={group.roundNumber}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.22,
                    delay: Math.min(groupIdx * 0.04, 0.3),
                  }}
                  className="border-y border-slate-200/80 dark:border-white/[0.08] classic:border-[#1E4638]/25"
                >
                  <div className="flex items-center justify-between border-b border-slate-200/80 py-2 dark:border-white/[0.08] classic:border-[#1E4638]/20">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {group.roundName}
                    </h3>
                    <span className="text-xs font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                      {
                        group.regular.filter((m) => m.status === 'completed')
                          .length
                      }
                      /{group.regular.length} jugados
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {group.regular.map((m) => renderLeagueMatchItem(m))}
                  </div>

                  {byePlayer && (
                    <div className="flex items-center gap-2 border-t border-slate-100 bg-slate-50/80 px-4 py-2 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Fecha libre:
                      </span>
                      <Avatar
                        name={byePlayer.name}
                        url={resolveParticipantAvatar(byePlayer)}
                        size="xs"
                      />
                      <span>{byePlayer.name}</span>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // FORMATO: ELIMINATORIA
  return (
    <div>
      {headerControls}
      {renderKnockoutBracketBlock(matches)}
    </div>
  );
}