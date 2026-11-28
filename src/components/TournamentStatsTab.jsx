import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Calendar,
  CheckCircle2,
  Crown,
  Flame,
  Handshake,
  Medal,
  ShieldCheck,
  Star,
  Swords,
  Tag,
  TrendingUp,
  Trophy,
  User,
  Users,
  Zap,
} from 'lucide-react';
import { resolveParticipantAvatar } from '../utils/avatarUpload';
import {
  computeCustomCategoryStats,
  computeCustomPairStats,
  computeCustomStats,
  computeLastStandingStats,
  computeMatchBasedStats,
  computeMatchH2H,
} from '../utils/tournamentStatsEngine';
import Avatar from './Avatar';

const CHART_COLORS = [
  '#10b981', // emerald
  '#6366f1', // indigo
  '#f59e0b', // amber
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#ef4444', // red
  '#8b5cf6', // violet
  '#84cc16', // lime
  '#f97316', // orange
  '#14b8a6', // teal
];

function FormBadge({ item }) {
  const styles =
    item.outcome === 'W'
      ? 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/35'
      : item.outcome === 'D'
      ? 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/35'
      : 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/35';

  const letter = item.outcome === 'W' ? 'G' : item.outcome === 'D' ? 'E' : 'P';

  return (
    <span
      title={`${item.roundName}: vs ${item.opponentName} (${item.scoreText})`}
      className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border text-xs font-extrabold ${styles}`}
    >
      {letter}
    </span>
  );
}

function KpiCard({ icon: Icon, iconBg, label, value, subtext }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-white/[0.08] dark:bg-[#141923] classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {label}
        </span>
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${iconBg}`}
        >
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <p className="mt-2 truncate font-mono text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white classic:text-[#1E4638]">
        {value}
      </p>
      {subtext && (
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          {subtext}
        </p>
      )}
    </div>
  );
}

function HighlightCard({
  icon: Icon,
  iconClass,
  title,
  primary,
  secondary,
  participant = null,
}) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/55">
      {participant ? (
        <Avatar
          name={participant.name}
          url={resolveParticipantAvatar(participant)}
          size="md"
        />
      ) : (
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-700 dark:bg-slate-800 ${iconClass}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      )}
      <div className="min-w-0">
        <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {participant && <Icon className={`h-3.5 w-3.5 ${iconClass}`} />}
          <span>{title}</span>
        </p>
        <p className="mt-0.5 truncate text-sm font-extrabold text-slate-900 dark:text-white">
          {primary}
        </p>
        {secondary && (
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
            {secondary}
          </p>
        )}
      </div>
    </div>
  );
}

function GenericCustomRankingTable({ rows, currentUserId, emptyText }) {
  const activeRows = rows.filter((r) => r.totalSubtournamentsJoined > 0);
  if (activeRows.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 py-8 text-center text-xs text-slate-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-slate-400">
        {emptyText}
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-xs tabular-nums">
        <thead>
          <tr className="border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:text-slate-400">
            <th className="w-8 py-2.5 text-center">#</th>
            <th className="px-2 py-2.5">Jugador</th>
            <th className="px-2 py-2.5 text-center">Jug.</th>
            <th className="px-2 py-2.5 text-center">1.º</th>
            <th className="px-2 py-2.5 text-center">Podios</th>
            <th className="px-2 py-2.5 text-center">Cruces</th>
            <th className="px-2 py-2.5 text-right">Pts</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
          {activeRows.map((st, idx) => {
            const isMine = st.participant.user_id === currentUserId;
            return (
              <tr
                key={st.participant.id}
                className={
                  isMine
                    ? 'bg-emerald-50/60 dark:bg-[#CCFF00]/[0.07] classic:bg-[#EFE2CC]/75'
                    : ''
                }
              >
                <td className="py-2.5 text-center font-bold text-slate-500">
                  {idx + 1}
                </td>
                <td className="px-2 py-2.5">
                  <div className="flex items-center gap-2">
                    <Avatar
                      name={st.participant.name}
                      url={resolveParticipantAvatar(st.participant)}
                      size="xs"
                      highlight={isMine}
                    />
                    <span className="font-bold text-slate-900 dark:text-slate-100 classic:text-[#1E4638]">
                      {st.participant.name}
                    </span>
                  </div>
                </td>
                <td className="px-2 py-2.5 text-center font-semibold text-slate-600 dark:text-slate-300">
                  {st.completedSubtournamentsPlayed}
                </td>
                <td className="px-2 py-2.5 text-center font-bold text-amber-700 dark:text-amber-300">
                  {st.firstPlaces}
                </td>
                <td className="px-2 py-2.5 text-center text-slate-600 dark:text-slate-300">
                  {st.podiums}
                </td>
                <td className="px-2 py-2.5 text-center text-slate-500 dark:text-slate-400">
                  {st.internalMatchesPlayed > 0
                    ? `${st.internalWins}G-${st.internalDraws}E-${st.internalLosses}P`
                    : '—'}
                </td>
                <td className="px-2 py-2.5 text-right font-mono text-sm font-black text-emerald-700 dark:text-[#CCFF00] classic:text-[#D46F4D]">
                  {st.totalPoints}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Gráfica SVG responsiva de evolución de puntos acumulados por Jornada
 */
function MatchdayProgressionChart({ orderedPlayerStats, matchdays }) {
  const [focusedPlayerId, setFocusedPlayerId] = useState(null);

  if (!matchdays || matchdays.length === 0 || orderedPlayerStats.length === 0) {
    return null;
  }

  const playersToPlot = orderedPlayerStats.slice(0, 10);
  const maxPoints = Math.max(
    1,
    ...playersToPlot.flatMap((st) => st.timeline.map((t) => t.cumulativePoints))
  );

  const width = 620;
  const height = 240;
  const padLeft = 38;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const xForIdx = (idx) => {
    if (matchdays.length === 1) return padLeft + plotW / 2;
    return padLeft + (idx / (matchdays.length - 1)) * plotW;
  };

  const yForVal = (val) => padTop + plotH - (val / maxPoints) * plotH;

  const yTicks = [0, Math.round(maxPoints / 2), maxPoints];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#141923] classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white classic:text-[#1E4638]">
            <TrendingUp className="h-4 w-4 text-emerald-500 dark:text-[#CCFF00] classic:text-[#D46F4D]" />
            <span>Evolución de Puntos por Jornada</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Puntaje acumulado fecha a fecha · Tocá un nombre abajo para destacarlo
          </p>
        </div>
        {focusedPlayerId && (
          <button
            type="button"
            onClick={() => setFocusedPlayerId(null)}
            className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-300"
          >
            Ver todos
          </button>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full min-w-[360px]"
          role="img"
          aria-label="Gráfica de evolución de puntos acumulados por jornada"
        >
          {/* Líneas horizontales guía */}
          {yTicks.map((tick, idx) => {
            const y = yForVal(tick);
            return (
              <g key={`yt-${idx}`}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="currentColor"
                  className="text-slate-200 dark:text-white/10 classic:text-[#1E4638]/20"
                  strokeDasharray="3 3"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 font-mono text-[10px] font-bold"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Etiquetas de jornadas en eje X */}
          {matchdays.map((md, idx) => {
            const x = xForIdx(idx);
            return (
              <text
                key={md.id}
                x={x}
                y={height - 10}
                textAnchor="middle"
                className="fill-slate-500 text-[10px] font-bold dark:fill-slate-400"
              >
                J{md.matchday_number}
              </text>
            );
          })}

          {/* Líneas y puntos de cada jugador */}
          {playersToPlot.map((st, pIdx) => {
            const color = CHART_COLORS[pIdx % CHART_COLORS.length];
            const isFocused = focusedPlayerId === st.participant.id;
            const isDimmed = focusedPlayerId && !isFocused;
            const pointsStr = st.timeline
              .map((t, i) => `${xForIdx(i)},${yForVal(t.cumulativePoints)}`)
              .join(' ');

            return (
              <g key={st.participant.id} style={{ opacity: isDimmed ? 0.16 : 1 }}>
                {st.timeline.length > 1 && (
                  <polyline
                    fill="none"
                    stroke={color}
                    strokeWidth={isFocused ? 3.5 : 2.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={pointsStr}
                  />
                )}
                {st.timeline.map((t, i) => (
                  <circle
                    key={`${st.participant.id}-${t.matchdayId}`}
                    cx={xForIdx(i)}
                    cy={yForVal(t.cumulativePoints)}
                    r={isFocused ? 4.5 : 3.2}
                    fill={color}
                    stroke="#ffffff"
                    strokeWidth={1.2}
                  >
                    <title>
                      {st.participant.name} · {t.name}: {t.cumulativePoints} pts
                      (acum.)
                    </title>
                  </circle>
                ))}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Leyenda interactiva */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {playersToPlot.map((st, pIdx) => {
          const color = CHART_COLORS[pIdx % CHART_COLORS.length];
          const isFocused = focusedPlayerId === st.participant.id;
          return (
            <button
              key={st.participant.id}
              type="button"
              onClick={() =>
                setFocusedPlayerId(isFocused ? null : st.participant.id)
              }
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition ${
                isFocused
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-[#CCFF00] dark:bg-[#CCFF00] dark:text-[#0B0E14]'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-200'
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: color }}
              />
              <span>{st.participant.name}</span>
              <span className="font-mono opacity-75">({st.totalPoints})</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Gráfica de barras apiladas: Distribución de Puntos por Categoría
 */
function PointsByCategoryChart({ orderedPlayerStats, categoryBuckets }) {
  if (!categoryBuckets || categoryBuckets.length === 0) return null;

  const playersWithPoints = orderedPlayerStats.filter((p) => p.totalPoints > 0);
  if (playersWithPoints.length === 0) return null;

  const maxTotal = Math.max(1, ...playersWithPoints.map((p) => p.totalPoints));

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#141923] classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8]">
      <div className="mb-3">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white classic:text-[#1E4638]">
          <BarChart3 className="h-4 w-4 text-indigo-500 dark:text-[#CCFF00] classic:text-[#D46F4D]" />
          <span>Origen de Puntos por Categoría</span>
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          De qué disciplinas proviene el puntaje acumulado de cada participante
        </p>
      </div>

      {/* Leyenda de categorías */}
      <div className="mb-4 flex flex-wrap gap-2">
        {categoryBuckets.map((cat, idx) => (
          <span
            key={cat.key}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
          >
            <span
              className="h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
            />
            <span>{cat.name}</span>
          </span>
        ))}
      </div>

      <div className="space-y-3">
        {playersWithPoints.map((st) => (
          <div key={st.participant.id} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <Avatar
                  name={st.participant.name}
                  url={resolveParticipantAvatar(st.participant)}
                  size="xs"
                />
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  {st.participant.name}
                </span>
              </div>
              <span className="font-mono font-black text-emerald-700 tabular-nums dark:text-[#CCFF00]">
                {st.totalPoints} pts
              </span>
            </div>

            <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/[0.06]">
              {categoryBuckets.map((cat, cIdx) => {
                const catPts =
                  cat.playerStatsMap.get(st.participant.id)?.totalPoints || 0;
                if (catPts <= 0) return null;
                const widthPct = (catPts / maxTotal) * 100;
                return (
                  <div
                    key={`${st.participant.id}-${cat.key}`}
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor: CHART_COLORS[cIdx % CHART_COLORS.length],
                    }}
                    title={`${cat.name}: ${catPts} pts`}
                    className="h-full transition-all"
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function TournamentStatsTab({
  tournament,
  participants,
  matches,
  eliminations,
  customMatchdays,
  subtournaments,
  subEntries,
  subEntryMembers,
  subMatches,
  subEliminations,
  currentUserId,
}) {
  const myParticipant = useMemo(
    () => participants.find((p) => p.user_id === currentUserId) || null,
    [participants, currentUserId]
  );

  const [selectedPlayerId, setSelectedPlayerId] = useState('');
  const [h2hPlayerAId, setH2hPlayerAId] = useState('');
  const [h2hPlayerBId, setH2hPlayerBId] = useState('');

  const participantMap = useMemo(
    () => new Map(participants.map((p) => [p.id, p])),
    [participants]
  );

  useEffect(() => {
    if (participants.length === 0) {
      setSelectedPlayerId('');
      setH2hPlayerAId('');
      setH2hPlayerBId('');
      return;
    }

    if (!selectedPlayerId || !participantMap.has(selectedPlayerId)) {
      setSelectedPlayerId(myParticipant?.id || participants[0].id);
    }

    if (!h2hPlayerAId || !participantMap.has(h2hPlayerAId)) {
      setH2hPlayerAId(participants[0].id);
    }

    if (!h2hPlayerBId || !participantMap.has(h2hPlayerBId)) {
      const second = participants[1]?.id || participants[0].id;
      setH2hPlayerBId(second);
    }
  }, [
    participants,
    participantMap,
    myParticipant,
    selectedPlayerId,
    h2hPlayerAId,
    h2hPlayerBId,
  ]);

  if (participants.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900/40">
        <BarChart3 className="mx-auto mb-3 h-8 w-8 text-slate-400" />
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
          Sin datos estadísticos todavía
        </h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Agrega participantes al torneo para comenzar a registrar estadísticas.
        </p>
      </div>
    );
  }

  if (tournament.format === 'last_standing') {
    return (
      <LastStandingStatsView
        participants={participants}
        eliminations={eliminations}
        currentUserId={currentUserId}
      />
    );
  }

  if (tournament.format === 'custom') {
    return (
      <CustomStatsView
        participants={participants}
        participantMap={participantMap}
        matchdays={customMatchdays}
        subtournaments={subtournaments}
        subEntries={subEntries}
        subEntryMembers={subEntryMembers}
        subMatches={subMatches}
        subEliminations={subEliminations}
        currentUserId={currentUserId}
        h2hPlayerAId={h2hPlayerAId}
        h2hPlayerBId={h2hPlayerBId}
        onSelectH2HA={setH2hPlayerAId}
        onSelectH2HB={setH2hPlayerBId}
      />
    );
  }

  return (
    <MatchBasedStatsView
      tournament={tournament}
      participants={participants}
      participantMap={participantMap}
      matches={matches}
      currentUserId={currentUserId}
      selectedPlayerId={selectedPlayerId}
      onSelectPlayer={setSelectedPlayerId}
      h2hPlayerAId={h2hPlayerAId}
      h2hPlayerBId={h2hPlayerBId}
      onSelectH2HA={setH2hPlayerAId}
      onSelectH2HB={setH2hPlayerBId}
    />
  );
}

function MatchBasedStatsView({
  tournament,
  participants,
  participantMap,
  matches,
  currentUserId,
  selectedPlayerId,
  onSelectPlayer,
  h2hPlayerAId,
  h2hPlayerBId,
  onSelectH2HA,
  onSelectH2HB,
}) {
  const stats = useMemo(
    () => computeMatchBasedStats(tournament, participants, matches),
    [tournament, participants, matches]
  );

  const selectedStats =
    stats.playerStatsMap.get(selectedPlayerId) ||
    stats.orderedPlayerStats[0] ||
    null;

  const h2h = useMemo(
    () => computeMatchH2H(matches, participantMap, h2hPlayerAId, h2hPlayerBId),
    [matches, participantMap, h2hPlayerAId, h2hPlayerBId]
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiCard
          icon={CheckCircle2}
          iconBg="bg-emerald-50 text-emerald-600"
          label="Progreso"
          value={`${stats.progressPct}%`}
          subtext={`${stats.completedCount} de ${stats.totalMatches} partidos`}
        />
        <KpiCard
          icon={Activity}
          iconBg="bg-sky-50 text-sky-600"
          label="Goles / Puntos"
          value={stats.scoredMatchesCount > 0 ? stats.totalGoals : '—'}
          subtext={
            stats.avgGoalsPerMatch !== null
              ? `Promedio ${stats.avgGoalsPerMatch} por partido`
              : 'Sin marcadores exactos'
          }
        />
        <KpiCard
          icon={Handshake}
          iconBg="bg-amber-50 text-amber-600"
          label="Empates"
          value={stats.drawsCount}
          subtext={
            stats.completedCount > 0
              ? `${Math.round(
                  (stats.drawsCount / stats.completedCount) * 100
                )}% de los jugados`
              : 'Sin partidos jugados'
          }
        />
        <KpiCard
          icon={TrendingUp}
          iconBg="bg-indigo-50 text-indigo-600"
          label="Mayor eficacia"
          value={
            stats.bestEffectivenessLeader
              ? `${stats.bestEffectivenessLeader.effectivenessPct}%`
              : '—'
          }
          subtext={
            stats.bestEffectivenessLeader
              ? stats.bestEffectivenessLeader.participant.name
              : 'Aún sin datos'
          }
        />
      </div>

      {stats.completedCount > 0 ? (
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Award className="h-4 w-4 text-amber-500" />
            <span>Récords y líderes del torneo</span>
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {stats.bestAttack && (
              <HighlightCard
                icon={Zap}
                iconClass="text-emerald-600"
                title="Mejor ataque"
                participant={stats.bestAttack.participant}
                primary={stats.bestAttack.participant.name}
                secondary={`${stats.bestAttack.gf} a favor (${stats.bestAttack.avgGf} por partido)`}
              />
            )}

            {stats.bestDefense && (
              <HighlightCard
                icon={ShieldCheck}
                iconClass="text-sky-600"
                title="Mejor defensa"
                participant={stats.bestDefense.participant}
                primary={stats.bestDefense.participant.name}
                secondary={`${stats.bestDefense.gc} en contra (${stats.bestDefense.avgGc} por partido)`}
              />
            )}

            {stats.bestWinStreakLeader && (
              <HighlightCard
                icon={Flame}
                iconClass="text-orange-600"
                title="Mejor racha ganadora"
                participant={stats.bestWinStreakLeader.participant}
                primary={stats.bestWinStreakLeader.participant.name}
                secondary={`${stats.bestWinStreakLeader.bestWinStreak} ${
                  stats.bestWinStreakLeader.bestWinStreak === 1
                    ? 'victoria seguida'
                    : 'victorias seguidas'
                }`}
              />
            )}

            {stats.biggestMarginMatch && (
              <HighlightCard
                icon={Trophy}
                iconClass="text-amber-600"
                title="Mayor goleada / diferencia"
                primary={`${stats.biggestMarginMatch.winnerName} ${stats.biggestMarginMatch.winnerScore} - ${stats.biggestMarginMatch.loserScore} ${stats.biggestMarginMatch.loserName}`}
                secondary={`Diferencia de +${stats.biggestMarginMatch.margin} (${stats.biggestMarginMatch.roundName})`}
              />
            )}

            {stats.highestScoringMatch && (
              <HighlightCard
                icon={Star}
                iconClass="text-indigo-600"
                title="Partido con más anotaciones"
                primary={`${stats.highestScoringMatch.nameA} ${stats.highestScoringMatch.scoreA} - ${stats.highestScoringMatch.scoreB} ${stats.highestScoringMatch.nameB}`}
                secondary={`${stats.highestScoringMatch.total} goles/puntos totales (${stats.highestScoringMatch.roundName})`}
              />
            )}

            {stats.mostCleanSheetsLeader && (
              <HighlightCard
                icon={Medal}
                iconClass="text-teal-600"
                title="Más vallas invictas"
                participant={stats.mostCleanSheetsLeader.participant}
                primary={stats.mostCleanSheetsLeader.participant.name}
                secondary={`${stats.mostCleanSheetsLeader.cleanSheets} ${
                  stats.mostCleanSheetsLeader.cleanSheets === 1
                    ? 'arco en cero'
                    : 'arcos en cero'
                }`}
              />
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
          Carga el resultado de al menos un partido en{' '}
          <strong>Cruces / Jornadas</strong> para desbloquear los récords y
          estadísticas avanzadas.
        </div>
      )}

      {stats.completedCount > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900/70">
          <h3 className="mb-1 text-sm font-bold text-slate-900 dark:text-white">
            Efectividad por participante
          </h3>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Porcentaje de puntos obtenidos sobre el máximo posible en partidos
            jugados.
          </p>

          <div className="space-y-3">
            {stats.orderedPlayerStats.map((st) => {
              const isMine = st.participant.user_id === currentUserId;
              return (
                <div key={st.participant.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <Avatar
                        name={st.participant.name}
                        url={resolveParticipantAvatar(st.participant)}
                        size="xs"
                        highlight={isMine}
                      />
                      <span className="font-bold text-slate-800 dark:text-slate-100">
                        {st.participant.name}
                      </span>
                      {isMine && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          Tú
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300">
                      <span className="hidden text-[11px] sm:inline">
                        {st.pg}G · {st.pe}E · {st.pp}P
                      </span>
                      <span className="font-extrabold text-slate-900 dark:text-white">
                        {st.pj > 0 ? `${st.effectivenessPct}%` : '—'}
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isMine ? 'bg-emerald-600' : 'bg-slate-800 dark:bg-indigo-500'
                      }`}
                      style={{ width: `${st.effectivenessPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {selectedStats && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <Avatar
                name={selectedStats.participant.name}
                url={resolveParticipantAvatar(selectedStats.participant)}
                size="sm"
              />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Ficha individual del jugador
              </h3>
            </div>

            <select
              value={selectedStats.participant.id}
              onChange={(e) => onSelectPlayer(e.target.value)}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base font-bold text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none sm:text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {participants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/40">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                % Victorias
              </p>
              <p className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
                {selectedStats.pj > 0 ? `${selectedStats.winRate}%` : '—'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {selectedStats.pg} de {selectedStats.pj} partidos
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/40">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Prom. GF / GC
              </p>
              <p className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
                {selectedStats.avgGf !== null
                  ? `${selectedStats.avgGf} / ${selectedStats.avgGc}`
                  : '—'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {selectedStats.gf} GF · {selectedStats.gc} GC
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/40">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Racha invicto máx.
              </p>
              <p className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
                {selectedStats.bestUnbeatenStreak}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Actual: {selectedStats.currentUnbeatenStreak}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/40">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Arcos en cero
              </p>
              <p className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
                {selectedStats.cleanSheets}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Mejor racha G: {selectedStats.bestWinStreak}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/40">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Últimos partidos
              </p>
              {selectedStats.recentForm.length > 0 ? (
                <div className="mt-2 flex items-center gap-1.5">
                  {selectedStats.recentForm.map((f) => (
                    <FormBadge key={f.matchId} item={f} />
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-xs text-slate-400">
                  Sin partidos jugados aún.
                </p>
              )}
            </div>

            <div className="space-y-1 text-xs">
              {selectedStats.bestWin && (
                <p className="text-emerald-800 dark:text-emerald-300">
                  <strong>Mejor victoria:</strong> {selectedStats.bestWin.forScore}-
                  {selectedStats.bestWin.againstScore} vs{' '}
                  {selectedStats.bestWin.opponentName} (
                  {selectedStats.bestWin.roundName})
                </p>
              )}
              {selectedStats.worstLoss && (
                <p className="text-rose-700 dark:text-rose-300">
                  <strong>Peor derrota:</strong> {selectedStats.worstLoss.forScore}-
                  {selectedStats.worstLoss.againstScore} vs{' '}
                  {selectedStats.worstLoss.opponentName} (
                  {selectedStats.worstLoss.roundName})
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {participants.length >= 2 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Swords className="h-4 w-4 text-amber-600" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Cara a Cara (Historial directo)
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={h2hPlayerAId}
                onChange={(e) => onSelectH2HA(e.target.value)}
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base font-bold text-slate-800 focus:border-emerald-500 focus:outline-none sm:text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {participants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>

              <span className="text-xs font-bold text-slate-400">vs</span>

              <select
                value={h2hPlayerBId}
                onChange={(e) => onSelectH2HB(e.target.value)}
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base font-bold text-slate-800 focus:border-emerald-500 focus:outline-none sm:text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {participants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {h2hPlayerAId === h2hPlayerBId ? (
            <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
              Selecciona dos jugadores distintos para comparar su historial.
            </p>
          ) : !h2h || h2h.totalPlayed === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
              {participantMap.get(h2hPlayerAId)?.name} y{' '}
              {participantMap.get(h2hPlayerBId)?.name} todavía no tienen partidos
              completados entre sí en este torneo.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-3 items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-center dark:border-slate-800 dark:bg-slate-950/40">
                <div className="flex flex-col items-center gap-1">
                  <Avatar
                    name={h2h.playerA?.name}
                    url={resolveParticipantAvatar(h2h.playerA)}
                    size="sm"
                  />
                  <p className="max-w-full truncate text-xs font-bold text-slate-700 dark:text-slate-200">
                    {h2h.playerA?.name}
                  </p>
                  <p className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
                    {h2h.winsA}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Victorias
                  </p>
                </div>

                <div>
                  <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    Empates
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-slate-700 dark:text-slate-200">
                    {h2h.draws}
                  </p>
                  {h2h.hasAnyScore && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Goles: {h2h.goalsA} - {h2h.goalsB}
                    </p>
                  )}
                </div>

                <div className="flex flex-col items-center gap-1">
                  <Avatar
                    name={h2h.playerB?.name}
                    url={resolveParticipantAvatar(h2h.playerB)}
                    size="sm"
                  />
                  <p className="max-w-full truncate text-xs font-bold text-slate-700 dark:text-slate-200">
                    {h2h.playerB?.name}
                  </p>
                  <p className="text-2xl font-extrabold text-sky-700 dark:text-sky-400">
                    {h2h.winsB}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Victorias
                  </p>
                </div>
              </div>

              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {h2h.history.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                  >
                    <span className="font-semibold text-slate-500 dark:text-slate-400">
                      {item.roundName}
                    </span>
                    <span className="font-bold text-slate-900 dark:text-slate-100">
                      {item.hasScores
                        ? `${h2h.playerA?.name} ${item.scoreForA} - ${item.scoreForB} ${h2h.playerB?.name}`
                        : item.winnerSide === 'draw'
                        ? 'Empate'
                        : `Ganó ${
                            item.winnerSide === 'A'
                              ? h2h.playerA?.name
                              : h2h.playerB?.name
                          }`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function LastStandingStatsView({ participants, eliminations, currentUserId }) {
  const lsStats = useMemo(
    () => computeLastStandingStats(participants, eliminations),
    [participants, eliminations]
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiCard
          icon={Users}
          iconBg="bg-slate-100 text-slate-700"
          label="Participantes"
          value={lsStats.totalPlayers}
          subtext="Inscriptos totales"
        />
        <KpiCard
          icon={CheckCircle2}
          iconBg="bg-emerald-50 text-emerald-600"
          label="En pie"
          value={lsStats.aliveCount}
          subtext={`${lsStats.survivalRatePct}% sigue compitiendo`}
        />
        <KpiCard
          icon={Flame}
          iconBg="bg-rose-50 text-rose-600"
          label="Eliminados"
          value={lsStats.eliminatedCount}
          subtext={
            lsStats.aliveCount <= 1
              ? 'Competencia definida'
              : `Faltan ${Math.max(0, lsStats.aliveCount - 1)} bajas`
          }
        />
        <KpiCard
          icon={Crown}
          iconBg="bg-amber-50 text-amber-600"
          label="Campeón"
          value={lsStats.champion ? lsStats.champion.name : 'En juego'}
          subtext={
            lsStats.champion
              ? 'Último superviviente'
              : 'Se define al quedar 1'
          }
        />
      </div>

      {lsStats.eliminatedCount > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {lsStats.firstEliminated && (
            <HighlightCard
              icon={Zap}
              iconClass="text-rose-600"
              title="Primer eliminado"
              participant={lsStats.firstEliminated}
              primary={lsStats.firstEliminated.name}
              secondary="Baja #1 de la competencia"
            />
          )}

          {lsStats.lastEliminated && (
            <HighlightCard
              icon={Medal}
              iconClass="text-amber-600"
              title="Último eliminado"
              participant={lsStats.lastEliminated}
              primary={lsStats.lastEliminated.name}
              secondary={`Cayó en el orden #${lsStats.eliminatedCount}`}
            />
          )}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900/70">
        <h3 className="mb-1 text-sm font-bold text-slate-900 dark:text-white">
          Índice de resistencia
        </h3>
        <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
          Comparativa visual según el orden en que cada jugador permaneció en pie.
        </p>

        <div className="space-y-3">
          {lsStats.survivalRows.map((row) => {
            const isMine = row.participant.user_id === currentUserId;
            return (
              <div key={row.participant.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <Avatar
                      name={row.participant.name}
                      url={resolveParticipantAvatar(row.participant)}
                      size="xs"
                      highlight={row.isChampion || isMine}
                    />
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      {row.participant.name}
                    </span>
                    {isMine && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        Tú
                      </span>
                    )}
                  </div>
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    {row.isChampion
                      ? 'Campeón'
                      : row.isAlive
                      ? 'En pie'
                      : `Eliminado #${row.eliminationOrder}`}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full ${
                      row.isChampion
                        ? 'bg-amber-500'
                        : row.isAlive
                        ? 'bg-emerald-600'
                        : 'bg-slate-400'
                    }`}
                    style={{ width: `${row.barPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * Apartado GENERALES para torneos personalizados:
 * - Tablas: Por Categoría | Individuales | Por Equipos | Medallero
 * - Gráficas: Evolución de puntos por jornada + Origen de puntos por categoría
 * - H2H: Cara a Cara & Socios de Equipo
 */
function CustomStatsView({
  participants,
  participantMap,
  matchdays,
  subtournaments,
  subEntries,
  subEntryMembers,
  subMatches,
  subEliminations,
  currentUserId,
  h2hPlayerAId,
  h2hPlayerBId,
  onSelectH2HA,
  onSelectH2HB,
}) {
  const [tableMode, setTableMode] = useState('category'); // 'category' | 'individual' | 'team' | 'medals'
  const [selectedCategoryKey, setSelectedCategoryKey] = useState('');

  const stats = useMemo(
    () =>
      computeCustomStats(
        participants,
        matchdays,
        subtournaments,
        subEntries,
        subEntryMembers,
        subMatches,
        subEliminations
      ),
    [
      participants,
      matchdays,
      subtournaments,
      subEntries,
      subEntryMembers,
      subMatches,
      subEliminations,
    ]
  );

  const categoryBuckets = useMemo(
    () =>
      computeCustomCategoryStats(
        participants,
        matchdays,
        subtournaments,
        subEntries,
        subEntryMembers,
        subMatches,
        subEliminations
      ),
    [
      participants,
      matchdays,
      subtournaments,
      subEntries,
      subEntryMembers,
      subMatches,
      subEliminations,
    ]
  );

  useEffect(() => {
    if (
      categoryBuckets.length > 0 &&
      (!selectedCategoryKey ||
        !categoryBuckets.some((b) => b.key === selectedCategoryKey))
    ) {
      setSelectedCategoryKey(categoryBuckets[0].key);
    }
  }, [categoryBuckets, selectedCategoryKey]);

  const activeCategoryBucket = useMemo(
    () =>
      categoryBuckets.find((b) => b.key === selectedCategoryKey) ||
      categoryBuckets[0] ||
      null,
    [categoryBuckets, selectedCategoryKey]
  );

  // Subconjunto: Solo subtorneos Individuales
  const individualOnlyStats = useMemo(() => {
    const subs = subtournaments.filter((s) => !s.config?.is_team_based);
    const subIds = new Set(subs.map((s) => s.id));
    const entries = subEntries.filter((e) => subIds.has(e.subtournament_id));
    const entryIds = new Set(entries.map((e) => e.id));
    return computeCustomStats(
      participants,
      matchdays,
      subs,
      entries,
      subEntryMembers.filter((em) => entryIds.has(em.entry_id)),
      subMatches.filter((m) => subIds.has(m.subtournament_id)),
      subEliminations.filter((el) => subIds.has(el.subtournament_id))
    );
  }, [
    participants,
    matchdays,
    subtournaments,
    subEntries,
    subEntryMembers,
    subMatches,
    subEliminations,
  ]);

  // Subconjunto: Solo subtorneos Por Equipos
  const teamOnlyStats = useMemo(() => {
    const subs = subtournaments.filter((s) => Boolean(s.config?.is_team_based));
    const subIds = new Set(subs.map((s) => s.id));
    const entries = subEntries.filter((e) => subIds.has(e.subtournament_id));
    const entryIds = new Set(entries.map((e) => e.id));
    return computeCustomStats(
      participants,
      matchdays,
      subs,
      entries,
      subEntryMembers.filter((em) => entryIds.has(em.entry_id)),
      subMatches.filter((m) => subIds.has(m.subtournament_id)),
      subEliminations.filter((el) => subIds.has(el.subtournament_id))
    );
  }, [
    participants,
    matchdays,
    subtournaments,
    subEntries,
    subEntryMembers,
    subMatches,
    subEliminations,
  ]);

  // Medallero (1.º, 2.º, 3.º puestos)
  const medalRows = useMemo(() => {
    const map = new Map();
    participants.forEach((p) => {
      map.set(p.id, {
        participant: p,
        gold: 0,
        silver: 0,
        bronze: 0,
        totalPodiums: 0,
        played: 0,
      });
    });

    const completedSubIds = new Set(
      subtournaments.filter((s) => s.status === 'completed').map((s) => s.id)
    );
    const membersByEntry = new Map();
    subEntryMembers.forEach((em) => {
      if (!membersByEntry.has(em.entry_id)) membersByEntry.set(em.entry_id, []);
      membersByEntry.get(em.entry_id).push(em.participant_id);
    });

    subEntries.forEach((entry) => {
      if (!completedSubIds.has(entry.subtournament_id)) return;
      const mIds = membersByEntry.get(entry.id) || [];
      const ids =
        mIds.length > 0
          ? mIds
          : entry.participant_id
          ? [entry.participant_id]
          : [];

      ids.forEach((pid) => {
        const rec = map.get(pid);
        if (!rec) return;
        rec.played += 1;
        if (entry.final_rank === 1) {
          rec.gold += 1;
          rec.totalPodiums += 1;
        } else if (entry.final_rank === 2) {
          rec.silver += 1;
          rec.totalPodiums += 1;
        } else if (entry.final_rank === 3) {
          rec.bronze += 1;
          rec.totalPodiums += 1;
        }
      });
    });

    return Array.from(map.values()).sort((a, b) => {
      if (b.gold !== a.gold) return b.gold - a.gold;
      if (b.silver !== a.silver) return b.silver - a.silver;
      if (b.bronze !== a.bronze) return b.bronze - a.bronze;
      return a.participant.name.localeCompare(b.participant.name, 'es');
    });
  }, [participants, subtournaments, subEntries, subEntryMembers]);

  const pairStats = useMemo(
    () =>
      computeCustomPairStats(
        h2hPlayerAId,
        h2hPlayerBId,
        participantMap,
        subtournaments,
        subEntries,
        subEntryMembers,
        subMatches
      ),
    [
      h2hPlayerAId,
      h2hPlayerBId,
      participantMap,
      subtournaments,
      subEntries,
      subEntryMembers,
      subMatches,
    ]
  );

  return (
    <div className="space-y-6">
      {/* KPIs rápidos */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiCard
          icon={Calendar}
          iconBg="bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"
          label="Jornadas"
          value={stats.totalMatchdays}
          subtext={`${stats.totalSubtournaments} subtorneos`}
        />
        <KpiCard
          icon={CheckCircle2}
          iconBg="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"
          label="Finalizados"
          value={`${stats.completedSubtournamentsCount}/${stats.totalSubtournaments}`}
          subtext={`${stats.activeSubtournamentsCount} en juego`}
        />
        <KpiCard
          icon={Trophy}
          iconBg="bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300"
          label="Puntos"
          value={stats.totalPointsDistributed}
          subtext={`${stats.formatCounts.teamBased} equipos · ${stats.formatCounts.individual} indiv.`}
        />
        <KpiCard
          icon={Swords}
          iconBg="bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"
          label="Cruces"
          value={stats.totalInternalMatchesPlayed}
          subtext={`${stats.totalInternalEliminations} eliminados`}
        />
      </div>

      {/* Bloque 1: Selector de Tablas Generales */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#141923] classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8]">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white classic:text-[#1E4638]">
              Tablas Generales y Rankings
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Filtrá el rendimiento por categoría, modalidad o medallero
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'category', label: 'Categorías', icon: Tag },
              { id: 'individual', label: 'Individuales', icon: User },
              { id: 'team', label: 'Por Equipos', icon: Users },
              { id: 'medals', label: 'Medallero', icon: Medal },
            ].map((opt) => {
              const Icon = opt.icon;
              const active = tableMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTableMode(opt.id)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'border-emerald-500 bg-emerald-600 text-white shadow-2xs dark:border-[#CCFF00] dark:bg-[#CCFF00] dark:text-[#0B0E14] classic:border-[#1E4638] classic:bg-[#1E4638] classic:text-[#FBF5E8]'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Vista: Por Categoría */}
        {tableMode === 'category' && (
          <div className="space-y-4">
            {categoryBuckets.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
                Todavía no hay subtorneos creados.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {categoryBuckets.map((cat) => {
                    const active = activeCategoryBucket?.key === cat.key;
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => setSelectedCategoryKey(cat.key)}
                        className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-extrabold transition ${
                          active
                            ? 'border-indigo-500 bg-indigo-600 text-white dark:border-[#CCFF00] dark:bg-[#CCFF00]/15 dark:text-[#CCFF00]'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
                        }`}
                      >
                        <Tag className="h-3 w-3" />
                        <span>{cat.name}</span>
                        <span className="opacity-70">
                          ({cat.totalSubtournaments})
                        </span>
                      </button>
                    );
                  })}
                </div>

                {activeCategoryBucket && (
                  <GenericCustomRankingTable
                    rows={activeCategoryBucket.orderedPlayerStats}
                    currentUserId={currentUserId}
                    emptyText={`Todavía no hay participaciones en "${activeCategoryBucket.name}".`}
                  />
                )}
              </>
            )}
          </div>
        )}

        {/* Vista: Solo subtorneos Individuales */}
        {tableMode === 'individual' && (
          <GenericCustomRankingTable
            rows={individualOnlyStats.orderedPlayerStats}
            currentUserId={currentUserId}
            emptyText="No hay subtorneos individuales cargados todavía."
          />
        )}

        {/* Vista: Solo subtorneos Por Equipos */}
        {tableMode === 'team' && (
          <GenericCustomRankingTable
            rows={teamOnlyStats.orderedPlayerStats}
            currentUserId={currentUserId}
            emptyText="No hay subtorneos por equipos cargados todavía."
          />
        )}

        {/* Vista: Medallero / Podios */}
        {tableMode === 'medals' && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:text-slate-400">
                  <th className="w-8 py-2.5 text-center">#</th>
                  <th className="px-2 py-2.5">Jugador</th>
                  <th className="px-2 py-2.5 text-center">🥇 1.º</th>
                  <th className="px-2 py-2.5 text-center">🥈 2.º</th>
                  <th className="px-2 py-2.5 text-center">🥉 3.º</th>
                  <th className="px-2 py-2.5 text-center">Podios</th>
                  <th className="px-2 py-2.5 text-right">% Podio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {medalRows.map((row, idx) => {
                  const isMine = row.participant.user_id === currentUserId;
                  const pct =
                    row.played > 0
                      ? Math.round((row.totalPodiums / row.played) * 100)
                      : 0;
                  return (
                    <tr
                      key={row.participant.id}
                      className={
                        isMine
                          ? 'bg-emerald-50/60 dark:bg-[#CCFF00]/[0.07]'
                          : ''
                      }
                    >
                      <td className="py-2.5 text-center font-bold text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-2 py-2.5">
                        <div className="flex items-center gap-2">
                          <Avatar
                            name={row.participant.name}
                            url={resolveParticipantAvatar(row.participant)}
                            size="xs"
                            highlight={isMine}
                          />
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            {row.participant.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-2 py-2.5 text-center font-mono font-black text-amber-600 dark:text-amber-300">
                        {row.gold}
                      </td>
                      <td className="px-2 py-2.5 text-center font-mono font-bold text-slate-600 dark:text-slate-300">
                        {row.silver}
                      </td>
                      <td className="px-2 py-2.5 text-center font-mono font-bold text-orange-600 dark:text-orange-300">
                        {row.bronze}
                      </td>
                      <td className="px-2 py-2.5 text-center font-mono font-black text-slate-900 dark:text-white">
                        {row.totalPodiums}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono font-bold text-emerald-700 dark:text-[#CCFF00]">
                        {row.played > 0 ? `${pct}%` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Bloque 2: Gráfica de Evolución por Jornada */}
      {stats.completedSubtournamentsCount > 0 && matchdays.length > 0 && (
        <MatchdayProgressionChart
          orderedPlayerStats={stats.orderedPlayerStats}
          matchdays={matchdays}
        />
      )}

      {/* Bloque 3: Gráfica de Origen de Puntos por Categoría */}
      {stats.completedSubtournamentsCount > 0 && categoryBuckets.length > 0 && (
        <PointsByCategoryChart
          orderedPlayerStats={stats.orderedPlayerStats}
          categoryBuckets={categoryBuckets}
        />
      )}

      {/* Bloque 4: H2H (Cara a Cara & Socios de Equipo) */}
      {participants.length >= 2 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-white/[0.08] dark:bg-[#141923] classic:border-2 classic:border-[#1E4638] classic:bg-[#FBF5E8]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Swords className="h-4 w-4 text-amber-500" />
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white classic:text-[#1E4638]">
                Cara a Cara (H2H) &amp; Socios de Equipo
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={h2hPlayerAId}
                onChange={(e) => onSelectH2HA(e.target.value)}
                className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 focus:border-emerald-500 focus:outline-none dark:border-white/10 dark:bg-[#0B0E14] dark:text-slate-100"
              >
                {participants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>

              <span className="text-xs font-black text-slate-400">VS</span>

              <select
                value={h2hPlayerBId}
                onChange={(e) => onSelectH2HB(e.target.value)}
                className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 focus:border-emerald-500 focus:outline-none dark:border-white/10 dark:bg-[#0B0E14] dark:text-slate-100"
              >
                {participants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {h2hPlayerAId === h2hPlayerBId ? (
            <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-6 text-center text-xs text-slate-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-slate-400">
              Selecciona dos jugadores distintos para comparar su historial.
            </p>
          ) : !pairStats ? null : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-center dark:border-white/[0.08] dark:bg-[#0B0E14]">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Cruces directos
                  </p>
                  <p className="mt-1 font-mono text-lg font-extrabold text-slate-900 dark:text-white">
                    {pairStats.matchWinsA} - {pairStats.matchDraws} -{' '}
                    {pairStats.matchWinsB}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {pairStats.playerA?.name} / Empates / {pairStats.playerB?.name}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-center dark:border-white/[0.08] dark:bg-[#0B0E14]">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Tabla compartida
                  </p>
                  <p className="mt-1 font-mono text-lg font-extrabold text-slate-900 dark:text-white">
                    {pairStats.aheadCountA} - {pairStats.aheadCountB}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Veces mejor ubicado ({pairStats.timesOpponentsInCompletedSubs}{' '}
                    subtorneos)
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-center dark:border-white/[0.08] dark:bg-[#0B0E14]">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Como compañeros
                  </p>
                  <p className="mt-1 font-mono text-lg font-extrabold text-indigo-700 dark:text-[#CCFF00]">
                    {pairStats.timesTeammates}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {pairStats.teammateWins}{' '}
                    {pairStats.teammateWins === 1
                      ? 'subtorneo ganado juntos'
                      : 'subtorneos ganados juntos'}
                  </p>
                </div>
              </div>

              {pairStats.directMatches.length > 0 && (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-white/[0.06] dark:border-white/[0.08]">
                  {pairStats.directMatches.map((dm) => (
                    <div
                      key={dm.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                    >
                      <span className="text-slate-500 dark:text-slate-400">
                        <strong className="text-slate-700 dark:text-slate-200">
                          {dm.subName}
                        </strong>{' '}
                        · {dm.roundName}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {dm.hasScores
                          ? `${pairStats.playerA?.name} ${dm.scoreForA} - ${dm.scoreForB} ${pairStats.playerB?.name}`
                          : dm.winnerSide === 'draw'
                          ? 'Empate'
                          : `Ganó ${
                              dm.winnerSide === 'A'
                                ? pairStats.playerA?.name
                                : pairStats.playerB?.name
                            }`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}