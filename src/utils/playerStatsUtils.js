import { supabase } from '../lib/supabase';

export const INDIVIDUAL_STATS_CATALOG = [
  {
    id: 'goals',
    label: 'Goles',
    tableTitle: 'Tabla de Goleadores',
    shortLabel: 'Goles',
    field: 'goals',
    quickLabel: '+1 Gol',
    emoji: '⚽',
    accentText: 'text-emerald-700 dark:text-[#CCFF00] classic:text-[#1E4638]',
    accentBadge:
      'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-[#CCFF00]/35 dark:bg-[#CCFF00]/15 dark:text-[#CCFF00] classic:border-[#1E4638] classic:bg-[#EFE2CC] classic:text-[#1E4638]',
  },
  {
    id: 'assists',
    label: 'Asistencias',
    tableTitle: 'Tabla de Asistencias',
    shortLabel: 'Asist.',
    field: 'assists',
    quickLabel: '+1 Asist.',
    emoji: '👟',
    accentText: 'text-sky-700 dark:text-sky-300 classic:text-[#1E4638]',
    accentBadge:
      'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-400/35 dark:bg-sky-500/15 dark:text-sky-300 classic:border-[#1E4638] classic:bg-[#EFE2CC] classic:text-[#1E4638]',
  },
  {
    id: 'yellow_cards',
    label: 'Tarjetas Amarillas',
    tableTitle: 'Tarjetas Amarillas (TA)',
    shortLabel: 'TA',
    field: 'yellow_cards',
    quickLabel: '+1 TA',
    emoji: '🟨',
    accentText: 'text-amber-700 dark:text-amber-300 classic:text-[#7D5310]',
    accentBadge:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-300 classic:border-[#1E4638] classic:bg-[#EFE2CC] classic:text-[#1E4638]',
  },
  {
    id: 'red_cards',
    label: 'Tarjetas Rojas',
    tableTitle: 'Tarjetas Rojas (TR)',
    shortLabel: 'TR',
    field: 'red_cards',
    quickLabel: '+1 TR',
    emoji: '🟥',
    accentText: 'text-rose-700 dark:text-rose-400 classic:text-[#9E2A2B]',
    accentBadge:
      'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-300 classic:border-[#1E4638] classic:bg-[#EFE2CC] classic:text-[#1E4638]',
  },
  {
    id: 'clean_sheets',
    label: 'Arcos en 0 (PI)',
    tableTitle: 'Arcos en Cero (PI)',
    shortLabel: 'PI',
    field: 'clean_sheets',
    quickLabel: '+1 PI',
    emoji: '🧤',
    accentText: 'text-indigo-700 dark:text-indigo-300 classic:text-[#1E4638]',
    accentBadge:
      'border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-400/35 dark:bg-indigo-500/15 dark:text-indigo-300 classic:border-[#1E4638] classic:bg-[#EFE2CC] classic:text-[#1E4638]',
  },
];

export const VALID_STAT_IDS = INDIVIDUAL_STATS_CATALOG.map((s) => s.id);

export function getStatMeta(statId) {
  return (
    INDIVIDUAL_STATS_CATALOG.find((s) => s.id === statId) ||
    INDIVIDUAL_STATS_CATALOG[0]
  );
}

/**
 * Devuelve la lista de estadísticas individuales habilitadas en el config de un torneo o subtorneo.
 * Para torneos viejos sin `enabled_stats`, si ya tenían `player_stats_mode` activado,
 * devolvemos todas las 5 para no romper retrocompatibilidad.
 */
export function getEnabledStatsFromConfig(config, { fallbackAllIfLegacyMode = false } = {}) {
  if (Array.isArray(config?.enabled_stats)) {
    return config.enabled_stats.filter((id) => VALID_STAT_IDS.includes(id));
  }
  if (fallbackAllIfLegacyMode && config?.player_stats_mode) {
    return [...VALID_STAT_IDS];
  }
  return [];
}

/**
 * Calcula las diferencias (deltas) entre el player_events anterior de un partido
 * y el nuevo player_events, y aplica los cambios en tournament_player_stats o subtournament_player_stats.
 *
 * Estructura de player_events:
 * {
 *   goals: { [participantId]: number },
 *   assists: { [participantId]: number }
 * }
 */
export async function applyMatchPlayerEventsDelta({
  tournamentId,
  subtournamentId = null,
  previousEvents = {},
  nextEvents = {},
  playerLookup = new Map(), // Map<participantId, { id, name, teamName? }>
}) {
  if (!supabase || !tournamentId) return;

  const prevGoals = previousEvents?.goals || {};
  const nextGoals = nextEvents?.goals || {};
  const prevAssists = previousEvents?.assists || {};
  const nextAssists = nextEvents?.assists || {};

  const affectedIds = new Set([
    ...Object.keys(prevGoals),
    ...Object.keys(nextGoals),
    ...Object.keys(prevAssists),
    ...Object.keys(nextAssists),
  ]);

  if (affectedIds.size === 0) return;

  const deltasByPlayer = new Map();
  affectedIds.forEach((pid) => {
    const dGoals = Number(nextGoals[pid] || 0) - Number(prevGoals[pid] || 0);
    const dAssists = Number(nextAssists[pid] || 0) - Number(prevAssists[pid] || 0);
    if (dGoals !== 0 || dAssists !== 0) {
      deltasByPlayer.set(pid, { goals: dGoals, assists: dAssists });
    }
  });

  if (deltasByPlayer.size === 0) return;

  const tableName = subtournamentId
    ? 'subtournament_player_stats'
    : 'tournament_player_stats';

  let query = supabase
    .from(tableName)
    .select('*')
    .eq('tournament_id', tournamentId);

  if (subtournamentId) {
    query = query.eq('subtournament_id', subtournamentId);
  }

  const { data: existingRows, error: fetchErr } = await query;
  if (fetchErr) throw fetchErr;

  const rowByParticipantId = new Map();
  (existingRows || []).forEach((r) => {
    if (r.participant_id) {
      rowByParticipantId.set(r.participant_id, r);
    }
  });

  const ops = [];

  deltasByPlayer.forEach((delta, pid) => {
    const existing = rowByParticipantId.get(pid);
    if (existing) {
      const nextG = Math.max(0, Number(existing.goals || 0) + delta.goals);
      const nextA = Math.max(0, Number(existing.assists || 0) + delta.assists);
      ops.push(
        supabase
          .from(tableName)
          .update({ goals: nextG, assists: nextA })
          .eq('id', existing.id)
      );
    } else if (delta.goals > 0 || delta.assists > 0) {
      const info = playerLookup.get(pid);
      const insertRow = {
        tournament_id: tournamentId,
        ...(subtournamentId ? { subtournament_id: subtournamentId } : {}),
        participant_id: pid,
        player_name: info?.name || 'Jugador',
        team_name: info?.teamName || null,
        goals: Math.max(0, delta.goals),
        assists: Math.max(0, delta.assists),
        yellow_cards: 0,
        red_cards: 0,
        clean_sheets: 0,
      };
      ops.push(supabase.from(tableName).insert(insertRow));
    }
  });

  if (ops.length > 0) {
    await Promise.all(ops);
  }
}