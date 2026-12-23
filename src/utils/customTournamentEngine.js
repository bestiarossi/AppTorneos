import {
  computeAmericanoStandings,
  computeDoubleEliminationStandings,
  computeFreeForAllStandings,
  computeSwissStandings,
  generateDoubleEliminationMatches,
  generateSwissNextRoundMatches,
} from './extendedFormatsEngine';
import {
  computeGroupStageStandings,
  computeKnockoutSummary,
  computeLastStandingStandings,
  computeLeagueStandings,
  generateGroupStageMatches,
  generateKnockoutMatches,
  generateLeagueMatches,
} from './tournamentEngine';

export const DEFAULT_POINTS_TEMPLATE = [10, 7, 5, 4, 3, 2, 1];

export const SUBTOURNAMENT_CATEGORY_PRESETS = [
  'Fútbol / FIFA',
  'Pádel / Tenis',
  'Truco / Cartas',
  'Ping Pong',
  'Pool / Metegol',
  'Básquet',
  'Carreras',
  'Gaming',
];

export function getSubtournamentCategory(subtournament) {
  const raw = subtournament?.category ?? subtournament?.config?.category ?? '';
  const clean = String(raw || '').trim();
  return clean || null;
}

export const SUBTOURNAMENT_FORMATS = {
  league: {
    value: 'league',
    label: 'Liga',
    description: 'Todos contra todos acumulando puntos en tabla interna.',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  knockout: {
    value: 'knockout',
    label: 'Eliminatoria',
    description: 'Llaves directas con avance automático hasta la final.',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  double_elimination: {
    value: 'double_elimination',
    label: 'Doble Eliminación',
    description: 'Llave de Ganadores y Perdedores hasta la Gran Final.',
    badgeClass:
      'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/35',
  },
  group_stage: {
    value: 'group_stage',
    label: 'Grupos + Eliminación',
    description: 'Fase de grupos configurable hacia llaves de eliminación final.',
    badgeClass:
      'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-500/35',
  },
  swiss: {
    value: 'swiss',
    label: 'Sistema Suizo',
    description: 'Rondas dinámicas cruzando jugadores con puntaje parecido.',
    badgeClass:
      'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/35',
  },
  americano: {
    value: 'americano',
    label: 'Americano (Parejas)',
    description: 'Rotación automática de parejas 2 vs 2 con tabla individual.',
    badgeClass:
      'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/35',
  },
  free_for_all: {
    value: 'free_for_all',
    label: 'Puntaje Directo / Tiempo',
    description: 'Carga directa de puntos o tiempos por ronda (bowling, karting...).',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/35',
  },
  last_standing: {
    value: 'last_standing',
    label: 'Último en pie',
    description: 'Se eliminan competidores en orden hasta quedar el ganador.',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  manual: {
    value: 'manual',
    label: 'Posiciones manuales',
    description: 'Asigna directamente los puestos 1.º, 2.º, 3.º... al finalizar.',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
};

export const SUBTOURNAMENT_FORMAT_LIST = Object.values(SUBTOURNAMENT_FORMATS);

export function getSubtournamentFormatMeta(format, config = null) {
  const effective = config?.format_mode || format;
  return (
    SUBTOURNAMENT_FORMATS[effective] || {
      value: effective,
      label: 'Personalizado',
      description: '',
      badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    }
  );
}

export const POINTS_WEIGHT_PRESETS = [
  { value: 0.5, label: 'x0.5', hint: 'Menor' },
  { value: 1, label: 'x1', hint: 'Normal' },
  { value: 1.5, label: 'x1.5', hint: 'Alta' },
  { value: 2, label: 'x2', hint: 'Doble' },
  { value: 3, label: 'x3', hint: 'Triple' },
];

/**
 * Genera una escala de puntos para todos los participantes (1.º a N.º):
 * - Todos suman puntos (>= 1).
 * - Premia fuerte los primeros puestos (plus de podio arriba),
 *   pero penaliza todavía más los últimos puestos (curva cóncava),
 *   favoreciendo la regularidad (ej. para N=15: 2×7.º = 40 pts > 1.º + 13.º = 37 pts).
 * - Multiplicable por `weight` (ponderación de importancia del subtorneo).
 */
export function buildDefaultPointsScale(count, existingScale = [], weight = 1) {
  const safeCount = Math.max(0, Number(count) || 0);
  if (safeCount === 0) return [];

  const parsedWeight = Number(weight);
  const safeWeight =
    Number.isFinite(parsedWeight) && parsedWeight > 0 ? parsedWeight : 1;

  const computed = [];
  if (safeCount === 1) {
    computed.push(Math.max(1, Math.round(10 * safeWeight)));
  } else {
    const maxBase = Math.max(10, Math.round(safeCount * 2));
    const minBase = 1;
    for (let i = 0; i < safeCount; i += 1) {
      const t = i / (safeCount - 1);
      const concave = 1 - Math.pow(t, 2.0);
      const podiumBonus = 0.28 * Math.exp(-8 * t);
      const normalized = (concave + podiumBonus) / 1.28;
      const baseVal = minBase + (maxBase - minBase) * normalized;
      computed.push(Math.max(1, Math.round(baseVal * safeWeight)));
    }
  }

  if (!Array.isArray(existingScale) || existingScale.length === 0) {
    return computed;
  }

  return computed.map((fallbackVal, idx) =>
    idx < existingScale.length &&
    existingScale[idx] !== undefined &&
    existingScale[idx] !== null
      ? existingScale[idx]
      : fallbackVal
  );
}

export function getPointsForRank(pointsScale, rank) {
  const numericRank = Number(rank);
  if (
    !Array.isArray(pointsScale) ||
    Number.isNaN(numericRank) ||
    numericRank < 1
  ) {
    return 0;
  }
  const index = numericRank - 1;
  if (index >= pointsScale.length) return 0;
  const val = Number(pointsScale[index]);
  return Number.isNaN(val) ? 0 : val;
}

export function adaptEntriesToParticipants(
  entries,
  entryMembers,
  currentUserId,
  participantMap
) {
  const membersByEntry = new Map();
  (entryMembers || []).forEach((em) => {
    if (!membersByEntry.has(em.entry_id)) {
      membersByEntry.set(em.entry_id, []);
    }
    membersByEntry.get(em.entry_id).push(em.participant_id);
  });

  return (entries || []).map((entry) => {
    const memberIds = membersByEntry.get(entry.id) || [];
    const effectiveMemberIds =
      memberIds.length > 0
        ? memberIds
        : entry.participant_id
        ? [entry.participant_id]
        : [];

    const containsCurrentUser = effectiveMemberIds.some((pId) => {
      const p = participantMap?.get(pId);
      return p?.user_id && p.user_id === currentUserId;
    });

    return {
      ...entry,
      id: entry.id,
      name: entry.entry_name,
      user_id: containsCurrentUser ? currentUserId : null,
      memberIds: effectiveMemberIds,
    };
  });
}

export function adaptSubMatchesToMatches(subMatches) {
  return (subMatches || []).map((m) => ({
    ...m,
    tournament_id: m.subtournament_id,
    participant_a_id: m.entry_a_id,
    participant_b_id: m.entry_b_id,
    winner_id: m.winner_entry_id,
    stage: m.stage || (m.round_name?.includes('Grupo') ? 'group' : 'knockout'),
    group_name: m.group_name || null,
  }));
}

export function adaptSubEliminationsToEliminations(subEliminations) {
  return (subEliminations || []).map((el) => ({
    ...el,
    tournament_id: el.subtournament_id,
    participant_id: el.entry_id,
  }));
}

export function generateSubtournamentMatches(subtournament, entries) {
  const adaptedEntries = (entries || []).map((e) => ({
    id: e.id,
    name: e.entry_name || e.name,
  }));

  const pseudoTournament = {
    id: subtournament.id,
    config: subtournament.config || {},
  };

  const effectiveFormat = subtournament.config?.format_mode || subtournament.format;
  let rawMatches = [];
  if (effectiveFormat === 'double_elimination') {
    rawMatches = generateDoubleEliminationMatches(pseudoTournament, adaptedEntries);
  } else if (effectiveFormat === 'swiss') {
    rawMatches = generateSwissNextRoundMatches(pseudoTournament, adaptedEntries, []);
  } else if (effectiveFormat === 'league') {
    rawMatches = generateLeagueMatches(pseudoTournament, adaptedEntries);
  } else if (effectiveFormat === 'knockout') {
    rawMatches = generateKnockoutMatches(pseudoTournament, adaptedEntries);
  } else if (effectiveFormat === 'group_stage') {
    rawMatches = generateGroupStageMatches(
      pseudoTournament,
      adaptedEntries,
      subtournament.config?.group_assignments || null
    );
  } else {
    return [];
  }

  return rawMatches.map((m) => ({
    subtournament_id: subtournament.id,
    stage: m.stage || null,
    group_name: m.group_name || null,
    round_number: m.round_number,
    round_name: m.round_name,
    match_order: m.match_order,
    leg: m.leg,
    entry_a_id: m.participant_a_id,
    entry_b_id: m.participant_b_id,
    score_a: m.score_a,
    score_b: m.score_b,
    winner_entry_id: m.winner_id,
    is_draw: m.is_draw,
    is_bye: m.is_bye,
    status: m.status,
  }));
}

export function computeSuggestedSubtournamentRanks(
  subtournament,
  entries,
  subMatches,
  subEliminations,
  manualRanks = {},
  participantMap = null,
  entryMembers = [],
  currentUserId = null
) {
  const adaptedEntries = adaptEntriesToParticipants(
    entries,
    entryMembers,
    currentUserId,
    participantMap
  );
  const adaptedMatches = adaptSubMatchesToMatches(subMatches);
  const adaptedEliminations = adaptSubEliminationsToEliminations(subEliminations);
  const pointsScale = Array.isArray(subtournament.points_scale)
    ? subtournament.points_scale
    : [];
  const effectiveFormat = subtournament.config?.format_mode || subtournament.format;

  if (effectiveFormat === 'double_elimination') {
    const rows = computeDoubleEliminationStandings(adaptedEntries, adaptedMatches);
    return rows.map((row, index) => {
      const rank = row.rank || index + 1;
      return {
        entry: row.participant,
        rank,
        points: getPointsForRank(pointsScale, rank),
        detail: row.statusLabel,
      };
    });
  }

  if (effectiveFormat === 'swiss') {
    const rows = computeSwissStandings(adaptedEntries, adaptedMatches);
    return rows.map((row, index) => {
      const rank = index + 1;
      return {
        entry: row.participant,
        rank,
        points: getPointsForRank(pointsScale, rank),
        detail: `${row.points} pts · BH ${row.buchholz}`,
      };
    });
  }

  if (effectiveFormat === 'americano') {
    const rows = computeAmericanoStandings(
      adaptedEntries,
      subtournament.config?.americano_rounds || []
    );
    return rows.map((row, index) => {
      const rank = index + 1;
      return {
        entry: row.participant,
        rank,
        points: getPointsForRank(pointsScale, rank),
        detail: `${row.points} pts · Diff ${row.diff >= 0 ? `+${row.diff}` : row.diff}`,
      };
    });
  }

  if (effectiveFormat === 'free_for_all') {
    const rows = computeFreeForAllStandings(
      adaptedEntries,
      subtournament.config?.ffa_rounds || [],
      subtournament.config?.ffa_sort_order || 'desc'
    );
    const unit = subtournament.config?.ffa_unit || 'pts';
    return rows.map((row, index) => {
      const rank = index + 1;
      return {
        entry: row.participant,
        rank,
        points: getPointsForRank(pointsScale, rank),
        detail: `${row.total} ${unit} (${row.roundsPlayed} rondas)`,
      };
    });
  }

  if (effectiveFormat === 'league') {
    const rows = computeLeagueStandings(adaptedEntries, adaptedMatches);
    return rows.map((row, index) => {
      const rank = index + 1;
      return {
        entry: row.participant,
        rank,
        points: getPointsForRank(pointsScale, rank),
        detail: `${row.pts} pts · DG ${row.dg >= 0 ? `+${row.dg}` : row.dg}`,
      };
    });
  }

  if (subtournament.format === 'knockout') {
    const summary = computeKnockoutSummary(adaptedEntries, adaptedMatches);
    let currentRank = 1;
    let lastGroupKey = null;

    return summary.rows.map((row, index) => {
      const groupKey =
        row.statusLabel === 'Campeón' ||
        row.statusLabel === 'Subcampeón' ||
        row.statusLabel === '3.º puesto' ||
        row.statusLabel === '4.º puesto'
          ? row.statusLabel
          : row.eliminatedInRound
          ? `elim-${row.eliminatedRoundNumber}`
          : `idx-${index}`;

      if (index > 0 && groupKey !== lastGroupKey) {
        currentRank = index + 1;
      }
      lastGroupKey = groupKey;

      return {
        entry: row.participant,
        rank: currentRank,
        points: getPointsForRank(pointsScale, currentRank),
        detail: row.statusLabel,
      };
    });
  }

  if (subtournament.format === 'group_stage') {
    const pseudoTournament = {
      id: subtournament.id,
      config: subtournament.config || {},
    };
    const gs = computeGroupStageStandings(
      pseudoTournament,
      adaptedEntries,
      adaptedMatches
    );

    // Si la llave final tiene resultados
    if (gs.knockoutSummary?.rows?.length > 0) {
      const koRows = gs.knockoutSummary.rows;
      const seenIds = new Set();
      const result = [];

      koRows.forEach((r, idx) => {
        seenIds.add(r.participant.id);
        result.push({
          entry: r.participant,
          rank: idx + 1,
          points: getPointsForRank(pointsScale, idx + 1),
          detail: r.statusLabel,
        });
      });

      // Agregar los que no clasificaron a eliminación según su posición en grupos
      let fallbackRank = result.length + 1;
      gs.groups.forEach((g) => {
        g.rows.forEach((r) => {
          if (!seenIds.has(r.participant.id)) {
            result.push({
              entry: r.participant,
              rank: fallbackRank,
              points: getPointsForRank(pointsScale, fallbackRank),
              detail: `${g.groupName} · ${r.rank}.º puesto`,
            });
            fallbackRank += 1;
          }
        });
      });

      return result;
    }

    // Si aún solo se jugaron grupos
    let currentRank = 1;
    const fallbackList = [];
    gs.groups.forEach((g) => {
      g.rows.forEach((r) => {
        fallbackList.push({
          entry: r.participant,
          rank: currentRank,
          points: getPointsForRank(pointsScale, currentRank),
          detail: `${g.groupName} (${r.pts} pts)`,
        });
        currentRank += 1;
      });
    });
    return fallbackList;
  }

  if (subtournament.format === 'last_standing') {
    const ls = computeLastStandingStandings(adaptedEntries, adaptedEliminations);
    return ls.rows.map((row) => ({
      entry: row.participant,
      rank: row.rank,
      points: getPointsForRank(pointsScale, row.rank),
      detail: row.isChampion
        ? 'Campeón'
        : row.isAlive
        ? 'En pie'
        : `Eliminado #${row.eliminationOrder}`,
    }));
  }

  const sorted = [...adaptedEntries]
    .map((entry, idx) => {
      const assignedRank = Number.parseInt(
        manualRanks[entry.id] ?? entry.final_rank ?? idx + 1,
        10
      );
      const safeRank =
        Number.isNaN(assignedRank) || assignedRank < 1 ? idx + 1 : assignedRank;
      return { entry, safeRank };
    })
    .sort((a, b) => {
      if (a.safeRank !== b.safeRank) return a.safeRank - b.safeRank;
      return a.entry.name.localeCompare(b.entry.name, 'es');
    });

  return sorted.map(({ entry, safeRank }) => ({
    entry,
    rank: safeRank,
    points: getPointsForRank(pointsScale, safeRank),
    detail: `${safeRank}.º puesto`,
  }));
}

export function isSubtournamentNaturallyFinished(
  subtournament,
  entries,
  subMatches,
  subEliminations
) {
  if (subtournament.format === 'manual') return true;

  if (subtournament.format === 'last_standing') {
    const aliveCount = Math.max(0, entries.length - subEliminations.length);
    return entries.length >= 2 && aliveCount <= 1;
  }

  const regularMatches = subMatches.filter((m) => !m.is_bye);
  if (regularMatches.length === 0) return false;
  return regularMatches.every((m) => m.status === 'completed');
}

export function computeCustomGeneralStandings(
  participants,
  matchdays,
  subtournaments,
  entries,
  entryMembers
) {
  const subMap = new Map(subtournaments.map((s) => [s.id, s]));
  const membersByEntry = new Map();

  entryMembers.forEach((em) => {
    if (!membersByEntry.has(em.entry_id)) {
      membersByEntry.set(em.entry_id, new Set());
    }
    membersByEntry.get(em.entry_id).add(em.participant_id);
  });

  const statsMap = new Map();
  participants.forEach((p) => {
    const matchdayPoints = new Map();
    matchdays.forEach((md) => {
      matchdayPoints.set(md.id, { participated: false, points: 0 });
    });

    statsMap.set(p.id, {
      participant: p,
      totalPoints: 0,
      playedSubtournaments: 0,
      firstPlaces: 0,
      matchdayPoints,
    });
  });

  entries.forEach((entry) => {
    const sub = subMap.get(entry.subtournament_id);
    if (!sub || sub.status !== 'completed') return;

    const pts = Number(entry.points_awarded || 0);
    const memberSet = membersByEntry.get(entry.id);
    const targetParticipantIds =
      memberSet && memberSet.size > 0
        ? Array.from(memberSet)
        : entry.participant_id
        ? [entry.participant_id]
        : [];

    targetParticipantIds.forEach((pId) => {
      const pStats = statsMap.get(pId);
      if (!pStats) return;

      pStats.totalPoints += pts;
      pStats.playedSubtournaments += 1;
      if (entry.final_rank === 1) {
        pStats.firstPlaces += 1;
      }

      const mdEntry = pStats.matchdayPoints.get(sub.matchday_id) || {
        participated: false,
        points: 0,
      };
      pStats.matchdayPoints.set(sub.matchday_id, {
        participated: true,
        points: mdEntry.points + pts,
      });
    });
  });

  const rows = Array.from(statsMap.values());
  rows.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.firstPlaces !== a.firstPlaces) return b.firstPlaces - a.firstPlaces;
    if (b.playedSubtournaments !== a.playedSubtournaments) {
      return b.playedSubtournaments - a.playedSubtournaments;
    }
    return a.participant.name.localeCompare(b.participant.name, 'es');
  });

  return rows;
}

export function computeCustomMatchdayStandings(
  participants,
  matchdaySubtournaments,
  entries,
  entryMembers
) {
  const subIds = new Set(matchdaySubtournaments.map((s) => s.id));
  const subMap = new Map(matchdaySubtournaments.map((s) => [s.id, s]));
  const membersByEntry = new Map();

  entryMembers.forEach((em) => {
    if (!membersByEntry.has(em.entry_id)) {
      membersByEntry.set(em.entry_id, new Set());
    }
    membersByEntry.get(em.entry_id).add(em.participant_id);
  });

  const statsMap = new Map();
  participants.forEach((p) => {
    statsMap.set(p.id, {
      participant: p,
      totalPoints: 0,
      subResults: new Map(),
    });
  });

  entries.forEach((entry) => {
    if (!subIds.has(entry.subtournament_id)) return;
    const sub = subMap.get(entry.subtournament_id);
    if (!sub) return;

    const memberSet = membersByEntry.get(entry.id);
    const targetParticipantIds =
      memberSet && memberSet.size > 0
        ? Array.from(memberSet)
        : entry.participant_id
        ? [entry.participant_id]
        : [];

    const isCompleted = sub.status === 'completed';
    const pts = isCompleted ? Number(entry.points_awarded || 0) : 0;

    targetParticipantIds.forEach((pId) => {
      const pStats = statsMap.get(pId);
      if (!pStats) return;

      if (isCompleted) {
        pStats.totalPoints += pts;
      }

      pStats.subResults.set(sub.id, {
        participated: true,
        completed: isCompleted,
        points: pts,
        finalRank: entry.final_rank,
        entryName: entry.entry_name,
      });
    });
  });

  const rows = Array.from(statsMap.values());
  rows.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    return a.participant.name.localeCompare(b.participant.name, 'es');
  });

  return rows;
}