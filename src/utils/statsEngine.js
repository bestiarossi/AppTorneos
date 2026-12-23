import { resolveParticipantAvatar } from './avatarUpload';
import {
  computeCustomGeneralStandings,
  getSubtournamentCategory,
} from './customTournamentEngine';
import {
  computeGroupStageStandings,
  computeKnockoutSummary,
  computeLastStandingStandings,
  computeLeagueStandings,
} from './tournamentEngine';
import { resolveMatchOutcome } from './tournamentStatsEngine';

function formatPts(value) {
  const num = Number(value) || 0;
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
}

/**
 * Reserva la palabra "goles" para categorías de fútbol (Fútbol, F5, F7, F11, Futsal, FIFA, etc.).
 * Cualquier otra categoría (Truco, Pádel, Ping-Pong, Básquet, etc.) usa "puntos".
 */
export function isGoalCategory(categoryName) {
  const normalized = String(categoryName || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (!normalized) return false;
  return /\b(futbol|futsal|soccer|f5|f6|f7|f8|f9|f11|fifa|efootball|pes|fc ?2[4-9]|futbol ?[0-9]+)\b/i.test(
    normalized
  );
}

export function getCategoryScoreLabels(categoryName) {
  const usesGoals = isGoalCategory(categoryName);
  return {
    usesGoals,
    plural: usesGoals ? 'goles' : 'puntos',
    singular: usesGoals ? 'gol' : 'punto',
    pluralCap: usesGoals ? 'Goles' : 'Puntos',
    forShort: usesGoals ? 'GF' : 'PF',
    againstShort: usesGoals ? 'GC' : 'PC',
    biggestTitle: usesGoals ? 'Mayor Goleada' : 'Mayor Diferencia',
    mostConcededTitle: usesGoals ? 'Equipo Más Goleado' : 'Equipo Más Vulnerado',
    highScoringTitle: usesGoals ? 'Partido con Más Goles' : 'Partido con Más Puntos',
    offenseVerb: usesGoals ? 'convierte' : 'suma',
  };
}

function getParticipantIdsForEntry(entry, membersByEntryId) {
  if (!entry) return [];
  const memberIds = membersByEntryId.get(entry.id);
  if (memberIds && memberIds.length > 0) return memberIds;
  return entry.participant_id ? [entry.participant_id] : [];
}

function pickAllTiedLeaders(list, getValue, mode = 'max') {
  if (!list || list.length === 0) return [];
  const bestVal =
    mode === 'max'
      ? Math.max(...list.map(getValue))
      : Math.min(...list.map(getValue));
  return list
    .filter((item) => getValue(item) === bestVal)
    .sort((a, b) => a.participant.name.localeCompare(b.participant.name, 'es'));
}

function buildChronologicalCustomMatches(
  matchdays = [],
  subtournaments = [],
  subMatches = []
) {
  const matchdayMap = new Map(matchdays.map((md) => [md.id, md]));
  const subMap = new Map(subtournaments.map((s) => [s.id, s]));

  return [...(subMatches || [])]
    .filter((m) => !m.is_bye && m.status === 'completed')
    .sort((a, b) => {
      const subA = subMap.get(a.subtournament_id);
      const subB = subMap.get(b.subtournament_id);
      const mdA = subA ? matchdayMap.get(subA.matchday_id)?.matchday_number ?? 0 : 0;
      const mdB = subB ? matchdayMap.get(subB.matchday_id)?.matchday_number ?? 0 : 0;
      if (mdA !== mdB) return mdA - mdB;

      const subCreatedA = String(subA?.created_at || '');
      const subCreatedB = String(subB?.created_at || '');
      if (subCreatedA !== subCreatedB) {
        return subCreatedA.localeCompare(subCreatedB);
      }

      if (a.round_number !== b.round_number) return a.round_number - b.round_number;
      if (a.match_order !== b.match_order) return a.match_order - b.match_order;
      if (a.leg !== b.leg) return a.leg - b.leg;
      return String(a.created_at || '').localeCompare(String(b.created_at || ''));
    });
}

function buildChronologicalStandardMatches(matches = []) {
  return [...(matches || [])]
    .filter((m) => !m.is_bye && m.status === 'completed')
    .sort((a, b) => {
      if (a.round_number !== b.round_number) return a.round_number - b.round_number;
      if (a.match_order !== b.match_order) return a.match_order - b.match_order;
      if (a.leg !== b.leg) return a.leg - b.leg;
      return String(a.created_at || '').localeCompare(String(b.created_at || ''));
    });
}

export function computeTournamentSummary({
  tournament,
  participants = [],
  matches = [],
  eliminations = [],
  customMatchdays = [],
  subtournaments = [],
  subEntries = [],
  subEntryMembers = [],
  subMatches = [],
  subPlayerStats = [],
}) {
  if (!tournament || participants.length === 0) {
    return {
      hasData: false,
      podium: [],
      mvp: null,
      woodenSpoon: null,
      customMvps: [],
      customWoodenSpoons: [],
      biggestDaddy: null,
      drawKing: null,
      goalMachine: null,
      sieveDefense: null,
      unbeatenStreak: null,
      rollerCoaster: null,
      categoryGoalMachines: [],
      biggestMatchByCategory: [],
      teamSubRecords: { bestAttackTeam: null, mostConcededTeam: null },
      teamSubRecordsByCategory: [],
      categoryTeamImpact: [],
      extraAwards: {
        mostTitles: null,
        mostPodiums: null,
        bestAverage: null,
        bestMatchday: null,
        biggestMatch: null,
        highestScoringMatch: null,
      },
      progressLabel: 'Sin actividad aún',
    };
  }

  const format = tournament.format;
  const participantMap = new Map(participants.map((p) => [p.id, p]));

  const membersByEntryId = new Map();
  subEntryMembers.forEach((em) => {
    if (!membersByEntryId.has(em.entry_id)) {
      membersByEntryId.set(em.entry_id, []);
    }
    membersByEntryId.get(em.entry_id).push(em.participant_id);
  });

  const subMap = new Map(subtournaments.map((s) => [s.id, s]));
  const matchdayMap = new Map(customMatchdays.map((md) => [md.id, md]));
  const entryMap = new Map(subEntries.map((e) => [e.id, e]));

  const pStats = new Map();
  participants.forEach((p) => {
    pStats.set(p.id, {
      participant: p,
      pj: 0,
      pg: 0,
      pe: 0,
      pp: 0,
      pts: 0,
      gf: 0,
      gc: 0,
      scoredMatches: 0,
      margins: [],
      outcomes: [],
      bestUnbeatenStreak: 0,
      currentUnbeatenStreak: 0,
      subRanks: [],
      customTotalPoints: 0,
      customCompletedSubs: 0,
      customFirstPlaces: 0,
      customPodiums: 0,
    });
  });

  const pairClashes = new Map();

  function recordPairClash(idA, idB, outcomeForA, scoreA = null, scoreB = null) {
    if (!idA || !idB || idA === idB) return;
    const [first, second] = idA < idB ? [idA, idB] : [idB, idA];
    const key = `${first}|${second}`;
    if (!pairClashes.has(key)) {
      pairClashes.set(key, {
        id1: first,
        id2: second,
        wins1: 0,
        wins2: 0,
        draws: 0,
        goals1: 0,
        goals2: 0,
        hasScores: false,
      });
    }
    const rec = pairClashes.get(key);
    const aIsFirst = idA === first;

    if (scoreA !== null && scoreB !== null) {
      rec.hasScores = true;
      rec.goals1 += aIsFirst ? scoreA : scoreB;
      rec.goals2 += aIsFirst ? scoreB : scoreA;
    }

    if (outcomeForA === 'D') {
      rec.draws += 1;
    } else if (outcomeForA === 'W') {
      if (aIsFirst) rec.wins1 += 1;
      else rec.wins2 += 1;
    } else if (outcomeForA === 'L') {
      if (aIsFirst) rec.wins2 += 1;
      else rec.wins1 += 1;
    }
  }

  let completedMatchesTotal = 0;
  let biggestMatch = null;
  let highestScoringMatch = null;
  const biggestMatchByCatMap = new Map();

  // Estadísticas internas por entry en cada subtorneo (para MVP/Cuchara y Récords de Equipos)
  const entryInternalStats = new Map();
  // Impacto individual en equipos por categoría
  const catTeamImpactMap = new Map();

  if (format === 'custom') {
    const orderedSubMatches = buildChronologicalCustomMatches(
      customMatchdays,
      subtournaments,
      subMatches
    );
    completedMatchesTotal = orderedSubMatches.length;

    orderedSubMatches.forEach((m) => {
      const adapted = {
        ...m,
        participant_a_id: m.entry_a_id,
        participant_b_id: m.entry_b_id,
        winner_id: m.winner_entry_id,
      };
      const outcome = resolveMatchOutcome(adapted);
      if (!outcome) return;

      const sub = subMap.get(m.subtournament_id);
      const md = sub ? matchdayMap.get(sub.matchday_id) : null;
      const entryA = entryMap.get(m.entry_a_id);
      const entryB = entryMap.get(m.entry_b_id);
      const idsA = getParticipantIdsForEntry(entryA, membersByEntryId);
      const idsB = getParticipantIdsForEntry(entryB, membersByEntryId);
      const isTeamSub =
        Boolean(sub?.config?.is_team_based) ||
        idsA.length > 1 ||
        idsB.length > 1;
      const catName = (sub && getSubtournamentCategory(sub)) || 'General';
      const catKey = catName.toLowerCase();
      const useTiebreaker = Boolean(sub?.config?.league_tiebreaker);

      const aWon = !outcome.isDraw && outcome.winnerId === m.entry_a_id;
      const bWon = !outcome.isDraw && outcome.winnerId === m.entry_b_id;

      // Acumular tabla interna por entry (sirve para MVP, Cuchara y Récords de Equipos)
      if (entryA && entryB && sub) {
        const ensureEntryRec = (entry, memberIds) => {
          if (!entryInternalStats.has(entry.id)) {
            entryInternalStats.set(entry.id, {
              entry,
              memberIds,
              sub,
              md,
              category: catName,
              catKey,
              isTeamSub,
              pj: 0,
              pg: 0,
              pe: 0,
              pp: 0,
              pts: 0,
              gf: 0,
              gc: 0,
              scoredPj: 0,
            });
          }
          return entryInternalStats.get(entry.id);
        };

        const recA = ensureEntryRec(entryA, idsA);
        const recB = ensureEntryRec(entryB, idsB);
        recA.pj += 1;
        recB.pj += 1;

        if (outcome.isDraw) {
          recA.pe += 1;
          recB.pe += 1;
          if (useTiebreaker && m.winner_entry_id) {
            if (m.winner_entry_id === entryA.id) {
              recA.pts += 2;
              recB.pts += 1;
            } else if (m.winner_entry_id === entryB.id) {
              recB.pts += 2;
              recA.pts += 1;
            } else {
              recA.pts += 1;
              recB.pts += 1;
            }
          } else {
            recA.pts += 1;
            recB.pts += 1;
          }
        } else if (aWon) {
          recA.pg += 1;
          recA.pts += 3;
          recB.pp += 1;
        } else if (bWon) {
          recB.pg += 1;
          recB.pts += 3;
          recA.pp += 1;
        }

        if (outcome.hasScores) {
          recA.scoredPj += 1;
          recB.scoredPj += 1;
          recA.gf += outcome.scoreA;
          recA.gc += outcome.scoreB;
          recB.gf += outcome.scoreB;
          recB.gc += outcome.scoreA;
        }
      }

      if (outcome.hasScores && entryA && entryB && sub) {
        const sum = outcome.scoreA + outcome.scoreB;
        const margin = Math.abs(outcome.scoreA - outcome.scoreB);

        if (sum > 0 && (!highestScoringMatch || sum > highestScoringMatch.total)) {
          highestScoringMatch = {
            subName: sub.name,
            matchdayName: md?.name || '',
            category: catName,
            nameA: entryA.entry_name,
            nameB: entryB.entry_name,
            scoreA: outcome.scoreA,
            scoreB: outcome.scoreB,
            total: sum,
          };
        }

        if (margin > 0) {
          const aWonScore = outcome.scoreA > outcome.scoreB;
          const candidate = {
            category: catName,
            subName: sub.name,
            matchdayName: md?.name || '',
            winnerName: aWonScore ? entryA.entry_name : entryB.entry_name,
            loserName: aWonScore ? entryB.entry_name : entryA.entry_name,
            winnerScore: aWonScore ? outcome.scoreA : outcome.scoreB,
            loserScore: aWonScore ? outcome.scoreB : outcome.scoreA,
            margin,
            total: sum,
          };

          if (
            !biggestMatch ||
            margin > biggestMatch.margin ||
            (margin === biggestMatch.margin && sum > biggestMatch.total)
          ) {
            biggestMatch = candidate;
          }

          const prevCatBest = biggestMatchByCatMap.get(catKey);
          if (
            !prevCatBest ||
            margin > prevCatBest.margin ||
            (margin === prevCatBest.margin && sum > prevCatBest.total)
          ) {
            biggestMatchByCatMap.set(catKey, candidate);
          }
        }
      }

      // Impacto individual en equipos por categoría
      if (isTeamSub && sub) {
        if (!catTeamImpactMap.has(catKey)) {
          catTeamImpactMap.set(catKey, {
            key: catKey,
            name: catName,
            playerMap: new Map(),
          });
        }
        const bucket = catTeamImpactMap.get(catKey);

        const applyTeamImpact = (ids, res, hasScores, gfVal, gcVal) => {
          ids.forEach((pid) => {
            const participant = participantMap.get(pid);
            if (!participant) return;
            if (!bucket.playerMap.has(pid)) {
              bucket.playerMap.set(pid, {
                participant,
                pj: 0,
                wins: 0,
                draws: 0,
                losses: 0,
                scoredPj: 0,
                teamGf: 0,
                teamGc: 0,
              });
            }
            const rec = bucket.playerMap.get(pid);
            rec.pj += 1;
            if (res === 'W') rec.wins += 1;
            else if (res === 'D') rec.draws += 1;
            else rec.losses += 1;

            if (hasScores) {
              rec.scoredPj += 1;
              rec.teamGf += gfVal;
              rec.teamGc += gcVal;
            }
          });
        };

        applyTeamImpact(
          idsA,
          outcome.isDraw ? 'D' : aWon ? 'W' : 'L',
          outcome.hasScores,
          outcome.scoreA ?? 0,
          outcome.scoreB ?? 0
        );
        applyTeamImpact(
          idsB,
          outcome.isDraw ? 'D' : bWon ? 'W' : 'L',
          outcome.hasScores,
          outcome.scoreB ?? 0,
          outcome.scoreA ?? 0
        );
      }

      const applySideStats = (ids, isWinner, isDraw, gfVal, gcVal) => {
        ids.forEach((pid) => {
          const st = pStats.get(pid);
          if (!st) return;
          st.pj += 1;
          if (isDraw) {
            st.pe += 1;
            st.pts += 1;
            st.outcomes.push('D');
          } else if (isWinner) {
            st.pg += 1;
            st.pts += 3;
            st.outcomes.push('W');
          } else {
            st.pp += 1;
            st.outcomes.push('L');
          }
          if (outcome.hasScores) {
            st.scoredMatches += 1;
            st.gf += gfVal;
            st.gc += gcVal;
            st.margins.push(gfVal - gcVal);
          }
        });
      };

      applySideStats(idsA, aWon, outcome.isDraw, outcome.scoreA ?? 0, outcome.scoreB ?? 0);
      applySideStats(idsB, bWon, outcome.isDraw, outcome.scoreB ?? 0, outcome.scoreA ?? 0);

      idsA.forEach((idA) => {
        idsB.forEach((idB) => {
          if (idA === idB) return;
          const outA = outcome.isDraw ? 'D' : aWon ? 'W' : 'L';
          recordPairClash(
            idA,
            idB,
            outA,
            outcome.hasScores ? outcome.scoreA : null,
            outcome.hasScores ? outcome.scoreB : null
          );
        });
      });
    });
  } else {
    const orderedStdMatches = buildChronologicalStandardMatches(matches);
    completedMatchesTotal = orderedStdMatches.length;

    orderedStdMatches.forEach((m) => {
      const outcome = resolveMatchOutcome(m);
      if (!outcome) return;

      const stA = pStats.get(m.participant_a_id);
      const stB = pStats.get(m.participant_b_id);
      if (!stA || !stB) return;

      const aWon = !outcome.isDraw && outcome.winnerId === m.participant_a_id;
      const bWon = !outcome.isDraw && outcome.winnerId === m.participant_b_id;

      stA.pj += 1;
      stB.pj += 1;

      if (outcome.isDraw) {
        stA.pe += 1;
        stB.pe += 1;
        stA.pts += 1;
        stB.pts += 1;
        stA.outcomes.push('D');
        stB.outcomes.push('D');
      } else if (aWon) {
        stA.pg += 1;
        stA.pts += 3;
        stB.pp += 1;
        stA.outcomes.push('W');
        stB.outcomes.push('L');
      } else if (bWon) {
        stB.pg += 1;
        stB.pts += 3;
        stA.pp += 1;
        stB.outcomes.push('W');
        stA.outcomes.push('L');
      }

      if (outcome.hasScores) {
        stA.scoredMatches += 1;
        stB.scoredMatches += 1;
        stA.gf += outcome.scoreA;
        stA.gc += outcome.scoreB;
        stB.gf += outcome.scoreB;
        stB.gc += outcome.scoreA;
        stA.margins.push(outcome.scoreA - outcome.scoreB);
        stB.margins.push(outcome.scoreB - outcome.scoreA);
      }

      const outA = outcome.isDraw ? 'D' : aWon ? 'W' : 'L';
      recordPairClash(
        m.participant_a_id,
        m.participant_b_id,
        outA,
        outcome.hasScores ? outcome.scoreA : null,
        outcome.hasScores ? outcome.scoreB : null
      );
    });
  }

  pStats.forEach((st) => {
    let run = 0;
    let best = 0;
    st.outcomes.forEach((out) => {
      if (out === 'W' || out === 'D') {
        run += 1;
        if (run > best) best = run;
      } else {
        run = 0;
      }
    });
    st.bestUnbeatenStreak = best;
    st.currentUnbeatenStreak = run;
  });

  const allStatsList = Array.from(pStats.values());

  let podium = [];
  let progressLabel = '';
  const biggestMatchByCategory = Array.from(biggestMatchByCatMap.values()).sort(
    (a, b) => a.category.localeCompare(b.category, 'es')
  );

  let extraAwards = {
    mostTitles: null,
    mostPodiums: null,
    bestAverage: null,
    bestMatchday: null,
    biggestMatch,
    highestScoringMatch,
  };

  let mvp = null;
  let woodenSpoon = null;
  const customMvps = [];
  const customWoodenSpoons = [];
  let rollerCoaster = null;

  if (format === 'custom') {
    const completedSubs = subtournaments.filter((s) => s.status === 'completed');
    const completedSubMap = new Map(completedSubs.map((s) => [s.id, s]));

    const entryCountBySub = new Map();
    subEntries.forEach((e) => {
      entryCountBySub.set(
        e.subtournament_id,
        (entryCountBySub.get(e.subtournament_id) || 0) + 1
      );
    });

    subEntries.forEach((entry) => {
      const sub = completedSubMap.get(entry.subtournament_id);
      if (!sub) return;
      const md = matchdayMap.get(sub.matchday_id);
      const totalInSub = entryCountBySub.get(sub.id) || 1;
      const pts = Number(entry.points_awarded || 0);
      const rank = entry.final_rank ?? null;
      const memberIds = getParticipantIdsForEntry(entry, membersByEntryId);

      memberIds.forEach((pid) => {
        const st = pStats.get(pid);
        if (st) {
          st.customTotalPoints += pts;
          st.customCompletedSubs += 1;
          if (rank === 1) st.customFirstPlaces += 1;
          if (rank !== null && rank <= 3) st.customPodiums += 1;
          if (rank !== null) {
            st.subRanks.push({
              subName: sub.name,
              matchdayName: md?.name || 'Jornada',
              rank,
              totalInSub,
              points: pts,
            });
          }
        }
      });
    });

    // MVP y Cuchara de Madera por Categoría y por Modalidad (Equipos vs Individual),
    // basados en los puntos de la TABLA INTERNA del subtorneo (no en la tabla general)
    const entryRecsByCatMod = new Map();
    entryInternalStats.forEach((rec) => {
      if (rec.pj <= 0) return;
      const modalityKey = rec.isTeamSub ? 'team' : 'individual';
      const bucketKey = `${rec.catKey}|${modalityKey}`;
      if (!entryRecsByCatMod.has(bucketKey)) {
        entryRecsByCatMod.set(bucketKey, {
          category: rec.category,
          isTeamSub: rec.isTeamSub,
          modalityLabel: rec.isTeamSub ? 'Equipos' : 'Individual',
          list: [],
        });
      }
      entryRecsByCatMod.get(bucketKey).list.push({
        ...rec,
        effPct: Math.round((rec.pts / (rec.pj * 3)) * 100),
        dg: rec.gf - rec.gc,
      });
    });

    entryRecsByCatMod.forEach((bucket) => {
      if (bucket.list.length === 0) return;

      const sortedBest = [...bucket.list].sort((a, b) => {
        if (b.pts !== a.pts) return b.pts - a.pts;
        if (b.effPct !== a.effPct) return b.effPct - a.effPct;
        if (b.dg !== a.dg) return b.dg - a.dg;
        return b.pg - a.pg;
      });

      const best = sortedBest[0];
      if (best && best.pts > 0) {
        const memberNames = best.memberIds
          .map((pid) => participantMap.get(pid)?.name)
          .filter(Boolean);
        const singleParticipant =
          !best.isTeamSub && best.memberIds.length === 1
            ? participantMap.get(best.memberIds[0]) || null
            : null;
        customMvps.push({
          key: `mvp-${bucket.category}-${bucket.modalityLabel}`,
          category: bucket.category,
          isTeamSub: bucket.isTeamSub,
          modalityLabel: bucket.modalityLabel,
          participant: singleParticipant,
          title: best.entry.entry_name,
          headline: `${best.pts} pts en tabla interna (${best.effPct}% · ${best.pg}G-${best.pe}E-${best.pp}P)`,
          detail: `En "${best.sub.name}"${best.md ? ` (${best.md.name})` : ''}${
            best.isTeamSub && memberNames.length > 0
              ? ` · ${memberNames.join(', ')}`
              : ''
          }`,
        });
      }

      if (bucket.list.length >= 2) {
        const sortedWorst = [...bucket.list].sort((a, b) => {
          if (a.pts !== b.pts) return a.pts - b.pts;
          if (a.effPct !== b.effPct) return a.effPct - b.effPct;
          if (a.dg !== b.dg) return a.dg - b.dg;
          return b.pp - a.pp;
        });

        const worst = sortedWorst[0];
        if (worst && worst.entry.id !== best?.entry.id) {
          const memberNames = worst.memberIds
            .map((pid) => participantMap.get(pid)?.name)
            .filter(Boolean);
          const singleParticipant =
            !worst.isTeamSub && worst.memberIds.length === 1
              ? participantMap.get(worst.memberIds[0]) || null
              : null;
          customWoodenSpoons.push({
            key: `spoon-${bucket.category}-${bucket.modalityLabel}`,
            category: bucket.category,
            isTeamSub: bucket.isTeamSub,
            modalityLabel: bucket.modalityLabel,
            participant: singleParticipant,
            title: worst.entry.entry_name,
            headline: `${worst.pts} pts en tabla interna (${worst.effPct}% · ${worst.pg}G-${worst.pe}E-${worst.pp}P)`,
            detail: `En "${worst.sub.name}"${worst.md ? ` (${worst.md.name})` : ''}${
              worst.isTeamSub && memberNames.length > 0
                ? ` · ${memberNames.join(', ')}`
                : ''
            }`,
          });
        }
      }
    });

    customMvps.sort(
      (a, b) =>
        a.category.localeCompare(b.category, 'es') ||
        a.modalityLabel.localeCompare(b.modalityLabel, 'es')
    );
    customWoodenSpoons.sort(
      (a, b) =>
        a.category.localeCompare(b.category, 'es') ||
        a.modalityLabel.localeCompare(b.modalityLabel, 'es')
    );

    const generalRows = computeCustomGeneralStandings(
      participants,
      customMatchdays,
      subtournaments,
      subEntries,
      subEntryMembers
    );

    if (completedSubs.length > 0) {
      podium = generalRows
        .filter((r) => r.totalPoints > 0 || completedSubs.length > 0)
        .slice(0, 3)
        .map((r, idx) => {
          const st = pStats.get(r.participant.id);
          const titles = st?.customFirstPlaces || 0;
          const pods = st?.customPodiums || 0;
          return {
            place: idx + 1,
            participant: r.participant,
            metric: `${formatPts(r.totalPoints)} pts`,
            subtext: `${titles} ${titles === 1 ? 'título' : 'títulos'} · ${pods} podios`,
          };
        });

      const mostTitlesSt = [...allStatsList]
        .filter((s) => s.customFirstPlaces > 0)
        .sort(
          (a, b) =>
            b.customFirstPlaces - a.customFirstPlaces ||
            b.customTotalPoints - a.customTotalPoints
        )[0];
      if (mostTitlesSt) {
        extraAwards.mostTitles = {
          participant: mostTitlesSt.participant,
          headline: `${mostTitlesSt.customFirstPlaces} ${
            mostTitlesSt.customFirstPlaces === 1
              ? 'subtorneo ganado'
              : 'subtorneos ganados'
          }`,
          detail: `${formatPts(mostTitlesSt.customTotalPoints)} pts totales acumulados`,
        };
      }

      const mostPodiumsSt = [...allStatsList]
        .filter((s) => s.customPodiums > 0)
        .sort(
          (a, b) =>
            b.customPodiums - a.customPodiums ||
            b.customTotalPoints - a.customTotalPoints
        )[0];
      if (mostPodiumsSt) {
        extraAwards.mostPodiums = {
          participant: mostPodiumsSt.participant,
          headline: `${mostPodiumsSt.customPodiums} ${
            mostPodiumsSt.customPodiums === 1 ? 'podio (Top 3)' : 'podios (Top 3)'
          }`,
          detail: `En ${mostPodiumsSt.customCompletedSubs} subtorneos finalizados`,
        };
      }

      const bestAvgSt = [...allStatsList]
        .filter((s) => s.customCompletedSubs > 0 && s.customTotalPoints > 0)
        .map((s) => ({
          ...s,
          avg: Number((s.customTotalPoints / s.customCompletedSubs).toFixed(2)),
        }))
        .sort(
          (a, b) =>
            b.avg - a.avg || b.customCompletedSubs - a.customCompletedSubs
        )[0];
      if (bestAvgSt) {
        extraAwards.bestAverage = {
          participant: bestAvgSt.participant,
          headline: `${bestAvgSt.avg} pts por subtorneo`,
          detail: `${formatPts(bestAvgSt.customTotalPoints)} pts en ${bestAvgSt.customCompletedSubs} participaciones`,
        };
      }

      let bestMd = null;
      generalRows.forEach((r) => {
        customMatchdays.forEach((md) => {
          const info = r.matchdayPoints.get(md.id);
          if (info?.participated && info.points > 0) {
            if (!bestMd || info.points > bestMd.points) {
              bestMd = {
                participant: r.participant,
                points: info.points,
                matchdayName: md.name,
              };
            }
          }
        });
      });
      if (bestMd) {
        extraAwards.bestMatchday = {
          participant: bestMd.participant,
          headline: `+${formatPts(bestMd.points)} pts en ${bestMd.matchdayName}`,
          detail: 'Mejor cosecha individual en una sola jornada',
        };
      }
    }

    progressLabel = `${completedSubs.length} de ${subtournaments.length} subtorneos finalizados`;

    const irregularCandidates = allStatsList
      .filter((st) => st.subRanks.length >= 2)
      .map((st) => {
        const ranks = st.subRanks.map((r) => r.rank);
        const mean = ranks.reduce((acc, r) => acc + r, 0) / ranks.length;
        const variance =
          ranks.reduce((acc, r) => acc + (r - mean) ** 2, 0) / ranks.length;
        const minRank = Math.min(...ranks);
        const maxRank = Math.max(...ranks);
        return {
          participant: st.participant,
          variance,
          spread: maxRank - minRank,
          minRank,
          maxRank,
          count: ranks.length,
        };
      })
      .filter((c) => c.spread > 0 && c.variance > 0)
      .sort((a, b) => {
        if (b.variance !== a.variance) return b.variance - a.variance;
        if (b.spread !== a.spread) return b.spread - a.spread;
        return b.count - a.count;
      });

    if (irregularCandidates.length > 0) {
      const rc = irregularCandidates[0];
      rollerCoaster = {
        participant: rc.participant,
        headline: `Del ${rc.minRank}.º al ${rc.maxRank}.º puesto`,
        detail: `Varianza ${rc.variance.toFixed(1)} en ${rc.count} subtorneos · ¡Impredecible!`,
      };
    }
  } else if (format === 'league') {
    const rows = computeLeagueStandings(participants, matches);
    const playedAny = rows.some((r) => r.pj > 0);
    if (playedAny) {
      podium = rows.slice(0, 3).map((r, idx) => ({
        place: idx + 1,
        participant: r.participant,
        metric: `${r.pts} pts`,
        subtext: `${r.pg}G ${r.pe}E ${r.pp}P · DG ${r.dg > 0 ? `+${r.dg}` : r.dg}`,
      }));
    }
    const nonBye = matches.filter((m) => !m.is_bye);
    const done = nonBye.filter((m) => m.status === 'completed');
    progressLabel = `${done.length} de ${nonBye.length} partidos completados`;
  } else if (format === 'knockout') {
    const summary = computeKnockoutSummary(participants, matches);
    if (summary.champion) {
      podium.push({
        place: 1,
        participant: summary.champion,
        metric: 'Campeón',
        subtext: 'Ganador de la llave final',
      });
    }
    if (summary.runnerUp) {
      podium.push({
        place: 2,
        participant: summary.runnerUp,
        metric: 'Subcampeón',
        subtext: 'Finalista',
      });
    }
    if (summary.thirdPlace) {
      podium.push({
        place: 3,
        participant: summary.thirdPlace,
        metric: '3.º Puesto',
        subtext: 'Ganador del 3.º puesto',
      });
    }
    progressLabel = `${summary.completedTies} de ${summary.totalTies} llaves definidas`;
  } else if (format === 'group_stage') {
    const gs = computeGroupStageStandings(tournament, participants, matches);
    if (gs?.knockoutSummary?.champion) {
      podium.push({
        place: 1,
        participant: gs.knockoutSummary.champion,
        metric: 'Campeón',
        subtext: 'Ganador de la llave final',
      });
    }
    if (gs?.knockoutSummary?.runnerUp) {
      podium.push({
        place: 2,
        participant: gs.knockoutSummary.runnerUp,
        metric: 'Subcampeón',
        subtext: 'Finalista',
      });
    }
    if (gs?.knockoutSummary?.thirdPlace) {
      podium.push({
        place: 3,
        participant: gs.knockoutSummary.thirdPlace,
        metric: '3.º Puesto',
        subtext: 'Ganador del 3.º puesto',
      });
    }
    const regularAll = matches.filter((m) => !m.is_bye);
    const doneAll = regularAll.filter((m) => m.status === 'completed');
    progressLabel = `${doneAll.length} de ${regularAll.length} partidos jugados`;
  } else if (format === 'last_standing') {
    const ls = computeLastStandingStandings(participants, eliminations);
    if (ls.champion) {
      podium.push({
        place: 1,
        participant: ls.champion,
        metric: 'Campeón',
        subtext: 'Último superviviente en pie',
      });
      const revElims = [...ls.eliminated];
      if (revElims[0]) {
        podium.push({
          place: 2,
          participant: revElims[0],
          metric: '2.º Puesto',
          subtext: 'Cayó en el mano a mano final',
        });
      }
      if (revElims[1]) {
        podium.push({
          place: 3,
          participant: revElims[1],
          metric: '3.º Puesto',
          subtext: 'Top 3 de resistencia',
        });
      }
    }
    progressLabel = `${ls.stillStanding.length} en pie de ${participants.length} jugadores`;
  }

  if (format !== 'custom' && format !== 'last_standing') {
    const playersPlayed = allStatsList.filter((s) => s.pj > 0);
    if (playersPlayed.length > 0) {
      const best = [...playersPlayed].sort((a, b) => {
        const effA = a.pts / (a.pj * 3);
        const effB = b.pts / (b.pj * 3);
        if (effB !== effA) return effB - effA;
        if (b.pts !== a.pts) return b.pts - a.pts;
        return b.gf - b.gc - (a.gf - a.gc);
      })[0];

      const bestEff = Math.round((best.pts / (best.pj * 3)) * 100);
      mvp = {
        participant: best.participant,
        headline: `${bestEff}% de efectividad`,
        detail: `${best.pg}G-${best.pe}E-${best.pp}P · ${best.pts} pts acumulados`,
      };

      if (playersPlayed.length > 1) {
        const worst = [...playersPlayed].sort((a, b) => {
          const effA = a.pts / (a.pj * 3);
          const effB = b.pts / (b.pj * 3);
          if (effA !== effB) return effA - effB;
          if (a.pts !== b.pts) return a.pts - b.pts;
          return a.gf - a.gc - (b.gf - b.gc);
        })[0];

        if (worst.participant.id !== best.participant.id) {
          const worstEff = Math.round((worst.pts / (worst.pj * 3)) * 100);
          woodenSpoon = {
            participant: worst.participant,
            headline: `${worstEff}% de efectividad (${worst.pts} pts)`,
            detail: `${worst.pg}G-${worst.pe}E-${worst.pp}P · ¡La próxima remontamos!`,
          };
        }
      }

      const marginSwings = playersPlayed
        .filter((s) => s.margins.length >= 2)
        .map((s) => {
          const mean =
            s.margins.reduce((acc, m) => acc + m, 0) / s.margins.length;
          const variance =
            s.margins.reduce((acc, m) => acc + (m - mean) ** 2, 0) /
            s.margins.length;
          const minM = Math.min(...s.margins);
          const maxM = Math.max(...s.margins);
          return {
            participant: s.participant,
            variance,
            spread: maxM - minM,
            minM,
            maxM,
          };
        })
        .filter((c) => c.spread > 0 && c.variance > 0)
        .sort((a, b) => b.variance - a.variance);

      if (marginSwings.length > 0) {
        const rc = marginSwings[0];
        rollerCoaster = {
          participant: rc.participant,
          headline: `De ${rc.maxM > 0 ? `+${rc.maxM}` : rc.maxM} a ${
            rc.minM > 0 ? `+${rc.minM}` : rc.minM
          } de diferencia`,
          detail: 'Un día golea, al otro sufre · Montaña rusa emocional',
        };
      }
    }
  } else if (format === 'last_standing') {
    const ls = computeLastStandingStandings(participants, eliminations);
    if (ls.champion) {
      mvp = {
        participant: ls.champion,
        headline: 'Superviviente absoluto',
        detail: 'Ganó el mano a mano definitivo sin caer nunca',
      };
    }
    const sortedElims = [...(eliminations || [])].sort(
      (a, b) => a.elimination_order - b.elimination_order
    );
    if (sortedElims[0]) {
      const firstOut = participantMap.get(sortedElims[0].participant_id);
      if (firstOut) {
        woodenSpoon = {
          participant: firstOut,
          headline: 'Primer eliminado (#1)',
          detail: 'Apenas alcanzó a acomodarse en la silla y ya quedó afuera',
        };
      }
    }
  }

  let biggestDaddy = null;
  const clashCandidates = Array.from(pairClashes.values())
    .map((c) => {
      const diff = Math.abs(c.wins1 - c.wins2);
      const firstIsParent = c.wins1 > c.wins2;
      const parentId = firstIsParent ? c.id1 : c.id2;
      const childId = firstIsParent ? c.id2 : c.id1;
      const winsParent = firstIsParent ? c.wins1 : c.wins2;
      const winsChild = firstIsParent ? c.wins2 : c.wins1;
      return {
        parent: participantMap.get(parentId) || null,
        child: participantMap.get(childId) || null,
        winsParent,
        winsChild,
        draws: c.draws,
        diff,
        total: winsParent + winsChild + c.draws,
        source: 'matches',
      };
    })
    .filter((item) => item.parent && item.child && item.diff >= 1)
    .sort((a, b) => {
      if (b.diff !== a.diff) return b.diff - a.diff;
      if (b.winsParent !== a.winsParent) return b.winsParent - a.winsParent;
      return b.total - a.total;
    });

  if (clashCandidates.length > 0) {
    const top = clashCandidates[0];
    biggestDaddy = {
      ...top,
      headline: `${top.parent.name} es papá de ${top.child.name}: ${top.winsParent} a ${top.winsChild}`,
      detail: `Historial ${top.winsParent}G - ${top.draws}E - ${top.winsChild}P (${top.total} cruces)`,
    };
  } else if (format === 'custom') {
    const completedSubs = subtournaments.filter((s) => s.status === 'completed');
    const rankCompMap = new Map();
    const entriesBySub = new Map();
    subEntries.forEach((e) => {
      if (!entriesBySub.has(e.subtournament_id)) {
        entriesBySub.set(e.subtournament_id, []);
      }
      entriesBySub.get(e.subtournament_id).push(e);
    });

    completedSubs.forEach((sub) => {
      const list = entriesBySub.get(sub.id) || [];
      for (let i = 0; i < list.length; i += 1) {
        for (let j = i + 1; j < list.length; j += 1) {
          const eA = list[i];
          const eB = list[j];
          if (eA.final_rank === null || eB.final_rank === null) continue;
          const idsA = getParticipantIdsForEntry(eA, membersByEntryId);
          const idsB = getParticipantIdsForEntry(eB, membersByEntryId);
          idsA.forEach((pA) => {
            idsB.forEach((pB) => {
              if (pA === pB) return;
              const [first, second] = pA < pB ? [pA, pB] : [pB, pA];
              const key = `${first}|${second}`;
              if (!rankCompMap.has(key)) {
                rankCompMap.set(key, { id1: first, id2: second, ahead1: 0, ahead2: 0 });
              }
              const rec = rankCompMap.get(key);
              const aIsFirst = pA === first;
              if (eA.final_rank < eB.final_rank) {
                if (aIsFirst) rec.ahead1 += 1;
                else rec.ahead2 += 1;
              } else if (eB.final_rank < eA.final_rank) {
                if (aIsFirst) rec.ahead2 += 1;
                else rec.ahead1 += 1;
              }
            });
          });
        }
      }
    });

    const rankDaddy = Array.from(rankCompMap.values())
      .map((c) => {
        const diff = Math.abs(c.ahead1 - c.ahead2);
        const firstIsParent = c.ahead1 > c.ahead2;
        return {
          parent: participantMap.get(firstIsParent ? c.id1 : c.id2),
          child: participantMap.get(firstIsParent ? c.id2 : c.id1),
          winsParent: firstIsParent ? c.ahead1 : c.ahead2,
          winsChild: firstIsParent ? c.ahead2 : c.ahead1,
          draws: 0,
          diff,
          source: 'ranks',
        };
      })
      .filter((x) => x.parent && x.child && x.diff >= 2)
      .sort((a, b) => b.diff - a.diff)[0];

    if (rankDaddy) {
      biggestDaddy = {
        ...rankDaddy,
        headline: `${rankDaddy.parent.name} supera a ${rankDaddy.child.name}: ${rankDaddy.winsParent} a ${rankDaddy.winsChild}`,
        detail: 'Veces mejor ubicado en subtorneos compartidos',
      };
    }
  }

  const drawCandidates = allStatsList
    .filter((s) => s.pe > 0 && s.pj > 0)
    .map((s) => ({
      ...s,
      drawPct: Math.round((s.pe / s.pj) * 100),
    }))
    .sort((a, b) => {
      if (b.pe !== a.pe) return b.pe - a.pe;
      if (b.drawPct !== a.drawPct) return b.drawPct - a.drawPct;
      return a.pj - b.pj;
    });

  const drawKing = drawCandidates[0]
    ? {
        participant: drawCandidates[0].participant,
        headline: `${drawCandidates[0].pe} ${
          drawCandidates[0].pe === 1 ? 'empate' : 'empates'
        } (${drawCandidates[0].drawPct}%)`,
        detail: `No pierde ni gana: abonado al reparto en ${drawCandidates[0].pj} partidos`,
      }
    : null;

  let goalMachine = null;
  let sieveDefense = null;
  const categoryGoalMachines = [];
  const teamSubRecords = { bestAttackTeam: null, mostConcededTeam: null };
  const teamSubRecordsByCategory = [];
  const categoryTeamImpact = [];

  if (format !== 'custom') {
    const scoredPlayers = allStatsList.filter((s) => s.scoredMatches > 0);
    if (scoredPlayers.length > 0) {
      const topAttack = [...scoredPlayers]
        .filter((s) => s.gf > 0)
        .sort((a, b) => {
          if (b.gf !== a.gf) return b.gf - a.gf;
          return b.gf / b.scoredMatches - a.gf / a.scoredMatches;
        })[0];

      if (topAttack) {
        const avg = (topAttack.gf / topAttack.scoredMatches).toFixed(2);
        goalMachine = {
          participant: topAttack.participant,
          headline: `${topAttack.gf} goles a favor`,
          detail: `Promedio de ${avg} por partido en ${topAttack.scoredMatches} jugados`,
        };
      }

      const worstDefense = [...scoredPlayers]
        .filter((s) => s.gc > 0)
        .sort((a, b) => {
          if (b.gc !== a.gc) return b.gc - a.gc;
          return b.gc / b.scoredMatches - a.gc / a.scoredMatches;
        })[0];

      if (worstDefense) {
        const avg = (worstDefense.gc / worstDefense.scoredMatches).toFixed(2);
        sieveDefense = {
          participant: worstDefense.participant,
          headline: `${worstDefense.gc} goles recibidos`,
          detail: `${avg} en contra por partido · ¡Hay que cerrar el arco!`,
        };
      }
    }
  } else {
    // 1) Máquina de Goles / Puntos por Categoría (desde tabla individual subtournament_player_stats)
    const goalsByCat = new Map();
    (subPlayerStats || []).forEach((row) => {
      const sub = subMap.get(row.subtournament_id);
      if (!sub) return;
      const goals = Number(row.goals || 0);
      if (goals <= 0) return;

      const catName = getSubtournamentCategory(sub) || 'General';
      const catKey = catName.toLowerCase();
      if (!goalsByCat.has(catKey)) {
        goalsByCat.set(catKey, { name: catName, players: new Map() });
      }
      const pKey = row.participant_id || `name:${row.player_name.toLowerCase()}`;
      const bucket = goalsByCat.get(catKey).players;
      if (!bucket.has(pKey)) {
        const linked = row.participant_id
          ? participantMap.get(row.participant_id)
          : null;
        bucket.set(pKey, {
          participant: linked || { id: pKey, name: row.player_name },
          goals: 0,
        });
      }
      bucket.get(pKey).goals += goals;
    });

    goalsByCat.forEach((cat) => {
      const labels = getCategoryScoreLabels(cat.name);
      const top = Array.from(cat.players.values()).sort(
        (a, b) => b.goals - a.goals
      )[0];
      if (top && top.goals > 0) {
        categoryGoalMachines.push({
          category: cat.name,
          participant: top.participant,
          goals: top.goals,
          badgeText: labels.usesGoals
            ? `Máquina de Goles · ${cat.name}`
            : `Máximo Anotador · ${cat.name}`,
          headline: `${top.goals} ${
            top.goals === 1 ? labels.singular : labels.plural
          } en ${cat.name}`,
          detail: `Líder individual de ${labels.plural} en ${cat.name}`,
        });
      }
    });

    // 2) Récords de equipo puntual en un subtorneo POR CATEGORÍA (usando goles o puntos según categoría)
    const buildTeamRecordObj = (rec, field) => {
      const labels = getCategoryScoreLabels(rec.category);
      const memberNames = rec.memberIds
        .map((pid) => participantMap.get(pid)?.name)
        .filter(Boolean);
      const val = rec[field];
      return {
        category: rec.category,
        teamName: rec.entry.entry_name,
        subName: rec.sub.name,
        matchdayName: rec.md?.name || '',
        goals: val,
        pj: rec.scoredPj,
        membersText: memberNames.join(', '),
        badgeText:
          field === 'gf'
            ? `Récord de ${labels.pluralCap} (Equipo) · ${rec.category}`
            : `${labels.mostConcededTitle} · ${rec.category}`,
        headline:
          field === 'gf'
            ? `${val} ${labels.plural} a favor en ${rec.scoredPj} PJ`
            : `${val} ${labels.plural} en contra en ${rec.scoredPj} PJ`,
        detail: `Subtorneo "${rec.sub.name}"${
          rec.md ? ` (${rec.md.name})` : ''
        }${memberNames.length > 0 ? ` · ${memberNames.join(', ')}` : ''}`,
      };
    };

    const teamRecList = Array.from(entryInternalStats.values()).filter(
      (r) => r.isTeamSub && r.scoredPj > 0
    );

    if (teamRecList.length > 0) {
      const topTeamGlobal = [...teamRecList]
        .filter((r) => r.gf > 0)
        .sort((a, b) => b.gf - a.gf || b.gf / b.scoredPj - a.gf / a.scoredPj)[0];
      if (topTeamGlobal) {
        teamSubRecords.bestAttackTeam = buildTeamRecordObj(topTeamGlobal, 'gf');
      }

      const worstTeamGlobal = [...teamRecList]
        .filter((r) => r.gc > 0)
        .sort((a, b) => b.gc - a.gc || b.gc / b.scoredPj - a.gc / a.scoredPj)[0];
      if (worstTeamGlobal) {
        teamSubRecords.mostConcededTeam = buildTeamRecordObj(worstTeamGlobal, 'gc');
      }

      const recsByCat = new Map();
      teamRecList.forEach((rec) => {
        if (!recsByCat.has(rec.catKey)) {
          recsByCat.set(rec.catKey, { category: rec.category, list: [] });
        }
        recsByCat.get(rec.catKey).list.push(rec);
      });

      recsByCat.forEach((bucket) => {
        const bestAtk = [...bucket.list]
          .filter((r) => r.gf > 0)
          .sort((a, b) => b.gf - a.gf || b.gf / b.scoredPj - a.gf / a.scoredPj)[0];
        const worstDef = [...bucket.list]
          .filter((r) => r.gc > 0)
          .sort((a, b) => b.gc - a.gc || b.gc / b.scoredPj - a.gc / a.scoredPj)[0];

        if (bestAtk || worstDef) {
          teamSubRecordsByCategory.push({
            category: bucket.category,
            bestAttackTeam: bestAtk ? buildTeamRecordObj(bestAtk, 'gf') : null,
            mostConcededTeam: worstDef ? buildTeamRecordObj(worstDef, 'gc') : null,
          });
        }
      });

      teamSubRecordsByCategory.sort((a, b) =>
        a.category.localeCompare(b.category, 'es')
      );
    }

    // 3) Impacto individual en equipos por categoría
    catTeamImpactMap.forEach((bucket) => {
      const list = Array.from(bucket.playerMap.values()).filter((p) => p.pj >= 1);
      if (list.length === 0) return;

      const enriched = list.map((p) => ({
        ...p,
        unbeatenCount: p.wins + p.draws,
        unbeatenPct: Math.round(((p.wins + p.draws) / p.pj) * 100),
        winlessCount: p.losses + p.draws,
        winlessPct: Math.round(((p.losses + p.draws) / p.pj) * 100),
        avgTeamGf:
          p.scoredPj > 0 ? Number((p.teamGf / p.scoredPj).toFixed(2)) : null,
        avgTeamGc:
          p.scoredPj > 0 ? Number((p.teamGc / p.scoredPj).toFixed(2)) : null,
      }));

      const unbeatenLeaders = pickAllTiedLeaders(
        enriched.filter((p) => p.unbeatenCount > 0),
        (p) => p.unbeatenPct,
        'max'
      );

      const winlessLeaders = pickAllTiedLeaders(
        enriched.filter((p) => p.winlessCount > 0),
        (p) => p.winlessPct,
        'max'
      );

      const scoredList = enriched.filter((p) => p.scoredPj > 0);
      const bestOffenseLeaders = pickAllTiedLeaders(
        scoredList,
        (p) => p.avgTeamGf,
        'max'
      );
      const worstOffenseLeaders = pickAllTiedLeaders(
        scoredList,
        (p) => p.avgTeamGf,
        'min'
      );
      const bestDefenseLeaders = pickAllTiedLeaders(
        scoredList,
        (p) => p.avgTeamGc,
        'min'
      );
      const worstDefenseLeaders = pickAllTiedLeaders(
        scoredList,
        (p) => p.avgTeamGc,
        'max'
      );

      if (
        unbeatenLeaders.length > 0 ||
        winlessLeaders.length > 0 ||
        bestOffenseLeaders.length > 0
      ) {
        categoryTeamImpact.push({
          category: bucket.name,
          labels: getCategoryScoreLabels(bucket.name),
          unbeatenLeaders,
          winlessLeaders,
          bestOffenseLeaders,
          worstOffenseLeaders,
          bestDefenseLeaders,
          worstDefenseLeaders,
        });
      }
    });

    categoryTeamImpact.sort((a, b) => a.category.localeCompare(b.category, 'es'));
  }

  const streakLeader = [...allStatsList]
    .filter((s) => s.bestUnbeatenStreak > 0)
    .sort((a, b) => {
      if (b.bestUnbeatenStreak !== a.bestUnbeatenStreak) {
        return b.bestUnbeatenStreak - a.bestUnbeatenStreak;
      }
      return b.pg - a.pg;
    })[0];

  const unbeatenStreak = streakLeader
    ? {
        participant: streakLeader.participant,
        headline: `${streakLeader.bestUnbeatenStreak} ${
          streakLeader.bestUnbeatenStreak === 1
            ? 'partido invicto'
            : 'partidos seguidos sin perder'
        }`,
        detail:
          streakLeader.currentUnbeatenStreak === streakLeader.bestUnbeatenStreak &&
          streakLeader.currentUnbeatenStreak > 0
            ? '¡Racha activa todavía en juego!'
            : `Cerró con ${streakLeader.pg}G y ${streakLeader.pe}E`,
      }
    : null;

  // ===== FACTOR CLUTCH (Finales / Semifinales) & QUÍMICA DE DUPLAS =====
  const clutchByPlayer = new Map();
  const ensureClutch = (pId) => {
    if (!clutchByPlayer.has(pId)) {
      clutchByPlayer.set(pId, {
        finalsPlayed: 0,
        finalsWon: 0,
        finalsLost: 0,
        runnerUpCount: 0,
      });
    }
    return clutchByPlayer.get(pId);
  };

  // Analizar partidos decisivos (Final, Gran Final, Semifinal)
  const allMatchPool =
    format === 'custom'
      ? (subMatches || []).map((m) => ({
          ...m,
          _isSub: true,
        }))
      : matches || [];

  const entryMembersMap = new Map();
  (subEntryMembers || []).forEach((em) => {
    if (!entryMembersMap.has(em.entry_id)) entryMembersMap.set(em.entry_id, []);
    entryMembersMap.get(em.entry_id).push(em.participant_id);
  });
  (subEntries || []).forEach((e) => {
    if (e.participant_id && !entryMembersMap.has(e.id)) {
      entryMembersMap.set(e.id, [e.participant_id]);
    }
  });

  allMatchPool.forEach((m) => {
    if (m.status !== 'completed' || m.is_bye) return;
    const rn = String(m.round_name || '').toLowerCase();
    const isDecisive =
      rn.includes('final') || rn.includes('semifinal') || rn.includes('3.º');
    if (!isDecisive) return;

    const idsA = m._isSub
      ? entryMembersMap.get(m.entry_a_id) || []
      : m.participant_a_id
      ? [m.participant_a_id]
      : [];
    const idsB = m._isSub
      ? entryMembersMap.get(m.entry_b_id) || []
      : m.participant_b_id
      ? [m.participant_b_id]
      : [];
    if (idsA.length === 0 || idsB.length === 0) return;

    const sA = m.score_a !== null ? Number(m.score_a) : null;
    const sB = m.score_b !== null ? Number(m.score_b) : null;
    const wId = m._isSub ? m.winner_entry_id : m.winner_id;
    const aWon =
      (wId && wId === (m._isSub ? m.entry_a_id : m.participant_a_id)) ||
      (sA !== null && sB !== null && sA > sB);
    const bWon =
      (wId && wId === (m._isSub ? m.entry_b_id : m.participant_b_id)) ||
      (sA !== null && sB !== null && sB > sA);
    if (!aWon && !bWon) return;

    idsA.forEach((pId) => {
      const c = ensureClutch(pId);
      c.finalsPlayed += 1;
      if (aWon) c.finalsWon += 1;
      else c.finalsLost += 1;
    });
    idsB.forEach((pId) => {
      const c = ensureClutch(pId);
      c.finalsPlayed += 1;
      if (bWon) c.finalsWon += 1;
      else c.finalsLost += 1;
    });
  });

  // También contar segundos puestos (subcampeonatos) en subtorneos finalizados
  if (format === 'custom') {
    const completedSet = new Set(
      (subtournaments || [])
        .filter((s) => s.status === 'completed')
        .map((s) => s.id)
    );
    (subEntries || []).forEach((e) => {
      if (!completedSet.has(e.subtournament_id)) return;
      const mIds = entryMembersMap.get(e.id) || [];
      mIds.forEach((pId) => {
        const c = ensureClutch(pId);
        if (e.final_rank === 2) c.runnerUpCount += 1;
      });
    });
  }

  const clutchList = Array.from(clutchByPlayer.entries())
    .map(([pId, c]) => {
      const p = participantMap.get(pId);
      if (!p) return null;
      const winPct =
        c.finalsPlayed > 0 ? Math.round((c.finalsWon / c.finalsPlayed) * 100) : 0;
      return { participant: p, ...c, winPct };
    })
    .filter(Boolean);

  const clutchKingRow = clutchList
    .filter((c) => c.finalsWon > 0)
    .sort((a, b) => b.finalsWon - a.finalsWon || b.winPct - a.winPct)[0];

  const clutchKing = clutchKingRow
    ? {
        participant: clutchKingRow.participant,
        headline: `${clutchKingRow.finalsWon}/${clutchKingRow.finalsPlayed} cruces decisivos ganados (${clutchKingRow.winPct}%)`,
        detail: 'Se agranda en semifinales y finales.',
      }
    : null;

  const runnerUpRow = clutchList
    .filter((c) => c.runnerUpCount >= 2 || c.finalsLost >= 2)
    .sort(
      (a, b) =>
        b.runnerUpCount + b.finalsLost - (a.runnerUpCount + a.finalsLost) ||
        a.finalsWon - b.finalsWon
    )[0];

  const eternalRunnerUp = runnerUpRow
    ? {
        participant: runnerUpRow.participant,
        headline:
          runnerUpRow.runnerUpCount >= 2
            ? `${runnerUpRow.runnerUpCount} subcampeonatos`
            : `${runnerUpRow.finalsLost} finales/semis perdidas`,
        detail: 'Siempre en la puerta de la gloria.',
      }
    : null;

  // Química de duplas (Synergy): comparar % victorias jugando juntos vs promedio individual
  const individualWinRate = new Map();
  allStatsList.forEach((st) => {
    const rate = st.pj > 0 ? (st.pg / st.pj) * 100 : 50;
    individualWinRate.set(st.participant.id, rate);
  });

  const pairStats = new Map();
  if (format === 'custom') {
    (subMatches || []).forEach((m) => {
      if (m.status !== 'completed' || m.is_bye) return;
      const sA = m.score_a !== null ? Number(m.score_a) : null;
      const sB = m.score_b !== null ? Number(m.score_b) : null;
      const aWon =
        (m.winner_entry_id && m.winner_entry_id === m.entry_a_id) ||
        (sA !== null && sB !== null && sA > sB);
      const bWon =
        (m.winner_entry_id && m.winner_entry_id === m.entry_b_id) ||
        (sA !== null && sB !== null && sB > sA);

      const recordTeamPairs = (memberIds, won) => {
        if (!memberIds || memberIds.length < 2) return;
        for (let i = 0; i < memberIds.length; i += 1) {
          for (let j = i + 1; j < memberIds.length; j += 1) {
            const [p1, p2] = [memberIds[i], memberIds[j]].sort();
            const key = `${p1}|${p2}`;
            if (!pairStats.has(key)) {
              pairStats.set(key, { p1, p2, played: 0, won: 0 });
            }
            const rec = pairStats.get(key);
            rec.played += 1;
            if (won) rec.won += 1;
          }
        }
      };

      recordTeamPairs(entryMembersMap.get(m.entry_a_id) || [], aWon);
      recordTeamPairs(entryMembersMap.get(m.entry_b_id) || [], bWon);
    });
  }

  const synergyRows = Array.from(pairStats.values())
    .filter((rec) => rec.played >= 2)
    .map((rec) => {
      const playerA = participantMap.get(rec.p1);
      const playerB = participantMap.get(rec.p2);
      if (!playerA || !playerB) return null;
      const togetherPct = Math.round((rec.won / rec.played) * 100);
      const avgIndividual =
        ((individualWinRate.get(rec.p1) ?? 50) +
          (individualWinRate.get(rec.p2) ?? 50)) /
        2;
      const deltaPct = Math.round(togetherPct - avgIndividual);
      return {
        playerA,
        playerB,
        played: rec.played,
        won: rec.won,
        togetherPct,
        deltaPct,
      };
    })
    .filter(Boolean);

  const bestSynergyRow = [...synergyRows]
    .filter((s) => s.deltaPct > 0)
    .sort((a, b) => b.deltaPct - a.deltaPct || b.togetherPct - a.togetherPct)[0];

  const bestSynergy = bestSynergyRow
    ? {
        playerA: bestSynergyRow.playerA,
        playerB: bestSynergyRow.playerB,
        headline: `+${bestSynergyRow.deltaPct}% más victorias juntos (${bestSynergyRow.togetherPct}%)`,
        detail: `${bestSynergyRow.won}G en ${bestSynergyRow.played} partidos compartiendo equipo.`,
      }
    : null;

  const worstSynergyRow = [...synergyRows]
    .filter((s) => s.deltaPct < 0)
    .sort((a, b) => a.deltaPct - b.deltaPct || a.togetherPct - b.togetherPct)[0];

  const worstSynergy = worstSynergyRow
    ? {
        playerA: worstSynergyRow.playerA,
        playerB: worstSynergyRow.playerB,
        headline: `${worstSynergyRow.deltaPct}% vs su promedio (${worstSynergyRow.togetherPct}% victorias)`,
        detail: `${worstSynergyRow.won}G en ${worstSynergyRow.played} partidos juntos · ¡Mejor separarlos!`,
      }
    : null;

  const hasData =
    completedMatchesTotal > 0 ||
    podium.length > 0 ||
    Boolean(mvp) ||
    Boolean(woodenSpoon) ||
    Boolean(clutchKing) ||
    Boolean(bestSynergy) ||
    customMvps.length > 0 ||
    customWoodenSpoons.length > 0 ||
    categoryGoalMachines.length > 0 ||
    categoryTeamImpact.length > 0 ||
    teamSubRecordsByCategory.length > 0 ||
    (eliminations && eliminations.length > 0);

  return {
    hasData,
    progressLabel,
    podium,
    mvp,
    woodenSpoon,
    customMvps,
    customWoodenSpoons,
    biggestDaddy,
    drawKing,
    goalMachine,
    sieveDefense,
    unbeatenStreak,
    rollerCoaster,
    clutchKing,
    eternalRunnerUp,
    bestSynergy,
    worstSynergy,
    categoryGoalMachines,
    biggestMatchByCategory,
    teamSubRecords,
    teamSubRecordsByCategory,
    categoryTeamImpact,
    extraAwards,
  };
}

export function computeQuickH2H({
  tournament,
  participantMap,
  playerAId,
  playerBId,
  matches = [],
  customMatchdays = [],
  subtournaments = [],
  subEntries = [],
  subEntryMembers = [],
  subMatches = [],
}) {
  if (!playerAId || !playerBId || playerAId === playerBId) return null;
  const playerA = participantMap.get(playerAId) || null;
  const playerB = participantMap.get(playerBId) || null;
  if (!playerA || !playerB) return null;

  const membersByEntryId = new Map();
  subEntryMembers.forEach((em) => {
    if (!membersByEntryId.has(em.entry_id)) {
      membersByEntryId.set(em.entry_id, []);
    }
    membersByEntryId.get(em.entry_id).push(em.participant_id);
  });

  let winsA = 0;
  let winsB = 0;
  let draws = 0;
  let goalsA = 0;
  let goalsB = 0;
  let hasScores = false;
  const recentClashes = [];

  if (tournament?.format === 'custom') {
    const entryMap = new Map(subEntries.map((e) => [e.id, e]));
    const subMap = new Map(subtournaments.map((s) => [s.id, s]));
    const ordered = buildChronologicalCustomMatches(
      customMatchdays,
      subtournaments,
      subMatches
    );

    ordered.forEach((m) => {
      const entryA = entryMap.get(m.entry_a_id);
      const entryB = entryMap.get(m.entry_b_id);
      const idsA = getParticipantIdsForEntry(entryA, membersByEntryId);
      const idsB = getParticipantIdsForEntry(entryB, membersByEntryId);

      const aInSideA = idsA.includes(playerAId);
      const aInSideB = idsB.includes(playerAId);
      const bInSideA = idsA.includes(playerBId);
      const bInSideB = idsB.includes(playerBId);

      const areOpponents = (aInSideA && bInSideB) || (aInSideB && bInSideA);
      if (!areOpponents) return;

      const adapted = {
        ...m,
        participant_a_id: m.entry_a_id,
        participant_b_id: m.entry_b_id,
        winner_id: m.winner_entry_id,
      };
      const outcome = resolveMatchOutcome(adapted);
      if (!outcome) return;

      const sA = outcome.hasScores
        ? aInSideA
          ? outcome.scoreA
          : outcome.scoreB
        : null;
      const sB = outcome.hasScores
        ? aInSideA
          ? outcome.scoreB
          : outcome.scoreA
        : null;

      if (outcome.hasScores) {
        hasScores = true;
        goalsA += sA;
        goalsB += sB;
      }

      let winnerSide = 'draw';
      if (outcome.isDraw) {
        draws += 1;
      } else {
        const playerASideEntryId = aInSideA ? m.entry_a_id : m.entry_b_id;
        if (outcome.winnerId === playerASideEntryId) {
          winsA += 1;
          winnerSide = 'A';
        } else {
          winsB += 1;
          winnerSide = 'B';
        }
      }

      recentClashes.push({
        id: m.id,
        label: `${subMap.get(m.subtournament_id)?.name || 'Subtorneo'} · ${m.round_name}`,
        scoreA: sA,
        scoreB: sB,
        hasScores: outcome.hasScores,
        winnerSide,
      });
    });
  } else {
    const ordered = buildChronologicalStandardMatches(matches);
    ordered.forEach((m) => {
      const isDirect =
        (m.participant_a_id === playerAId && m.participant_b_id === playerBId) ||
        (m.participant_a_id === playerBId && m.participant_b_id === playerAId);
      if (!isDirect) return;

      const outcome = resolveMatchOutcome(m);
      if (!outcome) return;

      const aIsHome = m.participant_a_id === playerAId;
      const sA = outcome.hasScores
        ? aIsHome
          ? outcome.scoreA
          : outcome.scoreB
        : null;
      const sB = outcome.hasScores
        ? aIsHome
          ? outcome.scoreB
          : outcome.scoreA
        : null;

      if (outcome.hasScores) {
        hasScores = true;
        goalsA += sA;
        goalsB += sB;
      }

      let winnerSide = 'draw';
      if (outcome.isDraw) {
        draws += 1;
      } else if (outcome.winnerId === playerAId) {
        winsA += 1;
        winnerSide = 'A';
      } else {
        winsB += 1;
        winnerSide = 'B';
      }

      recentClashes.push({
        id: m.id,
        label: m.round_name,
        scoreA: sA,
        scoreB: sB,
        hasScores: outcome.hasScores,
        winnerSide,
      });
    });
  }

  return {
    playerA,
    playerB,
    avatarA: resolveParticipantAvatar(playerA),
    avatarB: resolveParticipantAvatar(playerB),
    totalPlayed: recentClashes.length,
    winsA,
    winsB,
    draws,
    goalsA,
    goalsB,
    hasScores,
    recentClashes: recentClashes.slice(-6).reverse(),
  };
}

export function buildTournamentSummaryWhatsAppText(tournament, summary) {
  if (!tournament || !summary) return '';

  const lines = [
    `🏆 *RESUMEN: ${tournament.name}*`,
    summary.progressLabel ? `📊 _${summary.progressLabel}_` : null,
    '',
  ].filter((x) => x !== null);

  if (summary.podium?.length > 0) {
    lines.push('🏅 *PODIO ACTUAL*');
    summary.podium.forEach((p) => {
      const medal = p.place === 1 ? '🥇' : p.place === 2 ? '🥈' : '🥉';
      lines.push(`${medal} *${p.participant.name}* — ${p.metric}`);
    });
    lines.push('');
  }

  const awards = [];
  if (summary.customMvps?.length > 0) {
    summary.customMvps.forEach((m) => {
      awards.push(
        `⭐ *MVP (${m.category} · ${m.modalityLabel}):* ${m.title} (${m.headline})`
      );
    });
  } else if (summary.mvp) {
    awards.push(`⭐ *MVP:* ${summary.mvp.participant.name} (${summary.mvp.headline})`);
  }

  if (summary.extraAwards?.mostTitles) {
    awards.push(
      `👑 *Más Títulos:* ${summary.extraAwards.mostTitles.participant.name} (${summary.extraAwards.mostTitles.headline})`
    );
  }
  if (summary.extraAwards?.mostPodiums) {
    awards.push(
      `🏅 *Más Podios:* ${summary.extraAwards.mostPodiums.participant.name} (${summary.extraAwards.mostPodiums.headline})`
    );
  }
  if (summary.categoryGoalMachines?.length > 0) {
    summary.categoryGoalMachines.forEach((gm) => {
      awards.push(`🔥 *${gm.badgeText}:* ${gm.participant.name} (${gm.headline})`);
    });
  } else if (summary.goalMachine) {
    awards.push(
      `⚽ *Máquina de Goles:* ${summary.goalMachine.participant.name} (${summary.goalMachine.headline})`
    );
  }
  if (summary.teamSubRecordsByCategory?.length > 0) {
    summary.teamSubRecordsByCategory.forEach((rec) => {
      if (rec.bestAttackTeam) {
        awards.push(
          `🔥 *${rec.bestAttackTeam.badgeText}:* ${rec.bestAttackTeam.teamName} (${rec.bestAttackTeam.headline})`
        );
      }
      if (rec.mostConcededTeam) {
        awards.push(
          `🥅 *${rec.mostConcededTeam.badgeText}:* ${rec.mostConcededTeam.teamName} (${rec.mostConcededTeam.headline})`
        );
      }
    });
  }
  if (summary.biggestDaddy) {
    awards.push(`👶 *Mayor Paternidad:* ${summary.biggestDaddy.headline}`);
  }
  if (summary.customWoodenSpoons?.length > 0) {
    summary.customWoodenSpoons.forEach((ws) => {
      awards.push(
        `🥄 *Cuchara (${ws.category} · ${ws.modalityLabel}):* ${ws.title} (${ws.headline})`
      );
    });
  } else if (summary.woodenSpoon) {
    awards.push(
      `🥄 *Cuchara de Madera:* ${summary.woodenSpoon.participant.name} (${summary.woodenSpoon.headline})`
    );
  }
  if (summary.unbeatenStreak) {
    awards.push(
      `🛡️ *Racha Imbatible:* ${summary.unbeatenStreak.participant.name} (${summary.unbeatenStreak.headline})`
    );
  }
  if (summary.rollerCoaster) {
    awards.push(
      `🎢 *Montaña Rusa:* ${summary.rollerCoaster.participant.name} (${summary.rollerCoaster.headline})`
    );
  }

  if (awards.length > 0) {
    lines.push('🎭 *PREMIOS Y CURIOSIDADES*');
    lines.push(...awards);
  }

  return lines.join('\n').trim();
}