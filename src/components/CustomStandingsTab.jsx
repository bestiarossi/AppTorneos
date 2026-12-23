import { Fragment, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  ChevronDown,
  Info,
  Medal,
  Trophy,
  Users,
} from 'lucide-react';
import { resolveParticipantAvatar } from '../utils/avatarUpload';
import { computeCustomTitleScenarios } from '../utils/extendedFormatsEngine';
import Avatar from './Avatar';
import PlayerBadges from './PlayerBadges';
import WhatsAppShareButton from './WhatsAppShareButton';

function formatPoints(value) {
  const num = Number(value) || 0;
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
}

export default function CustomStandingsTab({
  tournament,
  participants = [],
  matchdays = [],
  subtournaments = [],
  subEntries = [],
  subEntryMembers = [],
  currentUserId,
  badgesMap = null,
}) {
  const [expandedParticipantId, setExpandedParticipantId] = useState(null);

  const completedSubtournaments = useMemo(
    () => subtournaments.filter((s) => s.status === 'completed'),
    [subtournaments]
  );

  const sortedMatchdays = useMemo(
    () =>
      [...matchdays].sort(
        (a, b) => (a.matchday_number ?? 0) - (b.matchday_number ?? 0)
      ),
    [matchdays]
  );

  const standings = useMemo(() => {
    const completedSubMap = new Map(
      completedSubtournaments.map((s) => [s.id, s])
    );
    const matchdayMap = new Map(matchdays.map((m) => [m.id, m]));

    const membersByEntryId = new Map();
    subEntryMembers.forEach((em) => {
      if (!membersByEntryId.has(em.entry_id)) {
        membersByEntryId.set(em.entry_id, new Set());
      }
      membersByEntryId.get(em.entry_id).add(em.participant_id);
    });

    subEntries.forEach((entry) => {
      if (entry.participant_id) {
        if (!membersByEntryId.has(entry.id)) {
          membersByEntryId.set(entry.id, new Set());
        }
        membersByEntryId.get(entry.id).add(entry.participant_id);
      }
    });

    const statsMap = new Map();
    participants.forEach((p) => {
      statsMap.set(p.id, {
        participant: p,
        totalPoints: 0,
        playedCount: 0,
        firstPlaces: 0,
        podiums: 0,
        pointsByMatchday: {},
        history: [],
      });
    });

    subEntries.forEach((entry) => {
      const sub = completedSubMap.get(entry.subtournament_id);
      if (!sub) return;

      const memberIds = membersByEntryId.get(entry.id);
      if (!memberIds || memberIds.size === 0) return;

      const pts = Number(entry.points_awarded) || 0;
      const rank = entry.final_rank ?? null;
      const md = matchdayMap.get(sub.matchday_id);

      memberIds.forEach((pId) => {
        const row = statsMap.get(pId);
        if (!row) return;

        row.totalPoints += pts;
        row.playedCount += 1;
        if (rank === 1) row.firstPlaces += 1;
        if (rank !== null && rank >= 1 && rank <= 3) row.podiums += 1;

        if (sub.matchday_id) {
          row.pointsByMatchday[sub.matchday_id] =
            (row.pointsByMatchday[sub.matchday_id] || 0) + pts;
        }

        row.history.push({
          subtournamentId: sub.id,
          subtournamentName: sub.name,
          matchdayNumber: md?.matchday_number ?? 0,
          matchdayName: md?.name || 'Jornada',
          entryName: entry.entry_name,
          isTeamBased: Boolean(sub.config?.is_team_based),
          rank,
          points: pts,
        });
      });
    });

    const rows = Array.from(statsMap.values()).map((row) => ({
      ...row,
      history: row.history.sort(
        (a, b) => a.matchdayNumber - b.matchdayNumber
      ),
    }));

    rows.sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      if (b.firstPlaces !== a.firstPlaces) return b.firstPlaces - a.firstPlaces;
      if (b.podiums !== a.podiums) return b.podiums - a.podiums;
      if (b.playedCount !== a.playedCount) return b.playedCount - a.playedCount;
      return a.participant.name.localeCompare(b.participant.name, 'es');
    });

    return rows.map((row, idx) => {
      if (idx === 0) {
        return { ...row, rank: 1 };
      }
      const prev = rows[idx - 1];
      const isTied =
        row.totalPoints === prev.totalPoints &&
        row.firstPlaces === prev.firstPlaces &&
        row.podiums === prev.podiums;

      return {
        ...row,
        rank: isTied ? null : idx + 1,
      };
    });
  }, [
    participants,
    matchdays,
    completedSubtournaments,
    subEntries,
    subEntryMembers,
  ]);

  const resolvedStandings = useMemo(() => {
    let lastRank = 1;
    return standings.map((row, idx) => {
      if (row.rank !== null) {
        lastRank = row.rank;
        return { ...row, displayRank: row.rank };
      }
      return { ...row, displayRank: idx === 0 ? 1 : lastRank };
    });
  }, [standings]);

  function buildWhatsAppStandingsText() {
    const lines = [
      `🏆 *${tournament?.name || 'Torneo'}* — Tabla General`,
      `📊 ${completedSubtournaments.length} de ${subtournaments.length} subtorneos finalizados`,
      '',
    ];

    resolvedStandings.forEach((row) => {
      const medal =
        row.totalPoints > 0 && row.displayRank === 1
          ? '🥇 '
          : row.totalPoints > 0 && row.displayRank === 2
          ? '🥈 '
          : row.totalPoints > 0 && row.displayRank === 3
          ? '🥉 '
          : '';
      lines.push(
        `${row.displayRank}. ${medal}${row.participant.name} — *${formatPoints(
          row.totalPoints
        )} pts*`
      );
    });

    return lines.join('\n');
  }

  const showMatchdayColumns =
    sortedMatchdays.length > 0 && sortedMatchdays.length <= 6;

  const leader =
    resolvedStandings.length > 0 && resolvedStandings[0].totalPoints > 0
      ? resolvedStandings[0]
      : null;

  const titleScenario = useMemo(
    () => computeCustomTitleScenarios(resolvedStandings, subtournaments),
    [resolvedStandings, subtournaments]
  );

  return (
    <div className="space-y-4">
      {completedSubtournaments.length === 0 && participants.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-xl border border-sky-200/80 bg-sky-50/70 p-3 text-xs text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/12 dark:text-sky-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
          <span>
            Aún no hay subtorneos finalizados. Cuando cierres un subtorneo y
            repartas los puntos, la tabla general se actualizará
            automáticamente.
          </span>
        </div>
      )}

      {participants.length === 0 ? (
        <div className="border-y border-dashed border-slate-200 py-10 text-center dark:border-slate-800">
          <Users className="mx-auto mb-2.5 h-8 w-8 text-slate-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            No hay participantes inscritos
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Agrega participantes para comenzar a sumar puntos.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto border-y border-slate-200/80 dark:border-white/[0.08] classic:border-[#1E4638]/25">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 text-[10px] font-bold uppercase tracking-wider text-slate-500 sm:text-[11px] dark:border-white/[0.08] dark:text-slate-400 classic:border-[#1E4638]/20 classic:text-[#315E4E]">
                <th className="w-10 px-1.5 py-2.5 text-center sm:w-12 sm:px-3">Pos</th>
                <th className="px-2 py-2.5 sm:px-3">Participante</th>
                <th
                  className="px-1.5 py-2.5 text-center sm:px-2.5"
                  title="Subtorneos finalizados jugados"
                >
                  Jug
                </th>
                <th
                  className="px-1.5 py-2.5 text-center sm:px-2.5"
                  title="Primeros puestos"
                >
                  1.º
                </th>
                <th
                  className="hidden px-2.5 py-2.5 text-center sm:table-cell"
                  title="Podios (Top 3)"
                >
                  Podios
                </th>
                {showMatchdayColumns &&
                  sortedMatchdays.map((md) => (
                    <th
                      key={md.id}
                      className="hidden px-2.5 py-2.5 text-center md:table-cell"
                      title={md.name}
                    >
                      J{md.matchday_number}
                    </th>
                  ))}
                <th className="px-2 py-2.5 text-right sm:px-4">Pts</th>
                <th className="w-7 px-1 py-2.5 sm:w-9 sm:px-2" />
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200/60 tabular-nums dark:divide-white/[0.06] classic:divide-[#1E4638]/15">
                {resolvedStandings.map((row, idx) => {
                  const isCurrentUser =
                    Boolean(currentUserId) &&
                    row.participant.user_id === currentUserId;
                  const isExpanded =
                    expandedParticipantId === row.participant.id;
                  const hasPoints = row.totalPoints > 0;
                  const playerBadges = badgesMap?.get(row.participant.id) || [];

                  let rankBadgeClass =
                    'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
                  if (hasPoints && row.displayRank === 1) {
                    rankBadgeClass =
                      'podium-gold text-amber-800 dark:text-amber-200';
                  } else if (hasPoints && row.displayRank === 2) {
                    rankBadgeClass =
                      'podium-silver text-slate-800 dark:text-slate-200';
                  } else if (hasPoints && row.displayRank === 3) {
                    rankBadgeClass =
                      'podium-bronze text-orange-800 dark:text-orange-200';
                  }

                  const totalColSpan =
                    6 + (showMatchdayColumns ? sortedMatchdays.length : 0);

                  return (
                    <Fragment key={row.participant.id}>
                      <motion.tr
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.2,
                          delay: Math.min(idx * 0.035, 0.35),
                        }}
                        onClick={() =>
                          setExpandedParticipantId(
                            isExpanded ? null : row.participant.id
                          )
                        }
                        className={`cursor-pointer transition-colors ${
                          isCurrentUser
                            ? 'bg-emerald-50/60 hover:bg-emerald-50/90 dark:bg-emerald-500/12 dark:hover:bg-emerald-500/18'
                            : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <td className="px-1.5 py-2.5 text-center sm:px-3">
                          <span
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-xs font-extrabold ${rankBadgeClass}`}
                          >
                            {row.displayRank}
                          </span>
                        </td>

                        <td className="px-2 py-2.5 sm:px-3">
                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                            <Avatar
                              name={row.participant.name}
                              url={resolveParticipantAvatar(row.participant)}
                              size="sm"
                              highlight={isCurrentUser}
                            />
                            <span className="font-bold text-slate-900 dark:text-slate-100 classic:text-[#1E4638]">
                              {row.participant.name}
                            </span>
                            <PlayerBadges badges={playerBadges} max={2} compact />
                            {isCurrentUser && (
                              <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                Tú
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-1.5 py-2.5 text-center text-xs font-semibold text-slate-600 sm:px-2.5 dark:text-slate-300">
                          {row.playedCount}
                        </td>

                        <td className="px-1.5 py-2.5 text-center text-xs font-bold text-amber-700 sm:px-2.5 dark:text-amber-300">
                          {row.firstPlaces}
                        </td>

                        <td className="hidden px-2.5 py-2.5 text-center text-xs font-semibold text-slate-600 sm:table-cell dark:text-slate-300">
                          {row.podiums}
                        </td>

                        {showMatchdayColumns &&
                          sortedMatchdays.map((md) => {
                            const mdPts = row.pointsByMatchday[md.id];
                            return (
                              <td
                                key={md.id}
                                className="hidden px-2.5 py-2.5 text-center text-xs font-medium text-slate-500 md:table-cell dark:text-slate-400"
                              >
                                {mdPts !== undefined ? formatPoints(mdPts) : '—'}
                              </td>
                            );
                          })}

                        <td className="px-2 py-2.5 text-right sm:px-4">
                          <span className="inline-flex rounded-lg bg-emerald-500/15 px-2 py-0.5 text-sm font-black text-emerald-700 sm:px-2.5 sm:py-1 dark:text-emerald-300 classic:bg-[#D46F4D]/15 classic:text-[#1E4638]">
                            {formatPoints(row.totalPoints)}
                          </span>
                        </td>

                        <td className="px-1 py-2.5 text-center text-slate-400 sm:px-2">
                          <motion.span
                            animate={{ rotate: isExpanded ? 180 : 0 }}
                            transition={{ duration: 0.2 }}
                            className="inline-flex items-center justify-center"
                          >
                            <ChevronDown className="h-4 w-4" />
                          </motion.span>
                        </td>
                      </motion.tr>

                      <AnimatePresence initial={false}>
                        {isExpanded && (
                          <tr
                            key={`${row.participant.id}-details`}
                            className="bg-slate-50/85 dark:bg-slate-950/60"
                          >
                            <td colSpan={totalColSpan} className="p-0">
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ duration: 0.22, ease: 'easeOut' }}
                                className="overflow-hidden"
                              >
                                <div className="space-y-2.5 px-4 py-3.5">
                                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    <Award className="h-3.5 w-3.5 text-emerald-500" />
                                    <span>
                                      Historial de puntos de{' '}
                                      {row.participant.name}
                                    </span>
                                  </p>

                                  {row.history.length === 0 ? (
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                      Todavía no sumó puntos en subtorneos
                                      finalizados.
                                    </p>
                                  ) : (
                                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                      {row.history.map((item) => (
                                        <div
                                          key={`${row.participant.id}-${item.subtournamentId}`}
                                          className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900/90"
                                        >
                                          <div className="min-w-0">
                                            <p className="truncate font-bold text-slate-800 dark:text-slate-100">
                                              {item.subtournamentName}
                                            </p>
                                            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                              {item.matchdayName}
                                              {item.isTeamBased
                                                ? ` · Equipo: ${item.entryName}`
                                                : ''}
                                            </p>
                                          </div>

                                          <div className="ml-2 flex shrink-0 items-center gap-1.5">
                                            <span className="inline-flex items-center gap-0.5 rounded-md bg-slate-100 px-2 py-0.5 font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                                              <Medal className="h-3 w-3 text-slate-500 dark:text-slate-400" />
                                              <span>{item.rank ?? '-'}°</span>
                                            </span>
                                            <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-extrabold text-emerald-800 dark:text-emerald-300">
                                              +{formatPoints(item.points)}
                                            </span>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </motion.div>
                            </td>
                          </tr>
                        )}
                      </AnimatePresence>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
      )}

      {/* Escenario de título en Torneo por Jornadas */}
      {titleScenario && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-xs dark:border-amber-500/30 dark:bg-amber-500/10 classic:border-[#C68B2C]/35 classic:bg-[#FBF0D1]/70">
          <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300 classic:text-[#7A4F0D]" />
          <div className="min-w-0">
            <p className="font-extrabold text-slate-900 dark:text-white classic:text-[#132E25]">
              {titleScenario.headline}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 classic:text-[#425E53]">
              {titleScenario.detail}
            </p>
          </div>
        </div>
      )}

      {/* Resumen compacto y botón de WhatsApp debajo de la tabla */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-slate-600 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
          <span>
            <strong className="font-extrabold text-slate-900 dark:text-white classic:text-[#1E4638]">
              {completedSubtournaments.length}/{subtournaments.length}
            </strong>{' '}
            subtorneos
          </span>
          <span>
            <strong className="font-extrabold text-slate-900 dark:text-white classic:text-[#1E4638]">
              {sortedMatchdays.length}
            </strong>{' '}
            {sortedMatchdays.length === 1 ? 'jornada' : 'jornadas'}
          </span>
          {leader && (
            <span className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-amber-300">
              <Trophy className="h-3.5 w-3.5" />
              <span>
                {leader.participant.name} ({formatPoints(leader.totalPoints)} pts)
              </span>
            </span>
          )}
        </div>

        {resolvedStandings.length > 0 && (
          <WhatsAppShareButton
            compact
            label="Compartir Tabla"
            getText={buildWhatsAppStandingsText}
          />
        )}
      </div>
    </div>
  );
}