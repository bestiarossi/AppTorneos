import { getSingleMatchWinner, shuffleArray } from './tournamentEngine';

/**
 * ============================================================
 * 1. DOBLE ELIMINACIÓN (Winners Bracket + Losers Bracket + Gran Final)
 *    Usa rangos de round_number:
 *    - 1..99: Llave de Ganadores
 *    - 101..199: Llave de Perdedores
 *    - 201: Gran Final
 * ============================================================
 */
export function generateDoubleEliminationMatches(tournament, participants) {
  if (!participants || participants.length < 3) {
    throw new Error(
      'Se necesitan al menos 3 participantes para generar Doble Eliminación.'
    );
  }

  const shuffled = shuffleArray(participants);
  const count = shuffled.length;
  const bracketSize = Math.max(4, 2 ** Math.ceil(Math.log2(count)));
  const wbRounds = Math.log2(bracketSize); // 2 (4p), 3 (8p), 4 (16p)...

  const rows = [];

  // 1. Llave de Ganadores (Ronda 1..wbRounds)
  const r1Matches = bracketSize / 2;
  const r1Byes = new Map();

  for (let m = 1; m <= r1Matches; m += 1) {
    const pA = shuffled[(m - 1) * 2] || null;
    const pB = shuffled[(m - 1) * 2 + 1] || null;
    const roundName =
      wbRounds === 2 ? 'Ganadores · Semifinal' : `Ganadores · Ronda 1`;

    if (pA && !pB) {
      r1Byes.set(m, pA.id);
      rows.push({
        tournament_id: tournament.id,
        round_number: 1,
        round_name: roundName,
        match_order: m,
        leg: 1,
        participant_a_id: pA.id,
        participant_b_id: null,
        score_a: null,
        score_b: null,
        winner_id: pA.id,
        is_draw: false,
        is_bye: true,
        status: 'completed',
      });
    } else if (!pA && pB) {
      r1Byes.set(m, pB.id);
      rows.push({
        tournament_id: tournament.id,
        round_number: 1,
        round_name: roundName,
        match_order: m,
        leg: 1,
        participant_a_id: pB.id,
        participant_b_id: null,
        score_a: null,
        score_b: null,
        winner_id: pB.id,
        is_draw: false,
        is_bye: true,
        status: 'completed',
      });
    } else {
      rows.push({
        tournament_id: tournament.id,
        round_number: 1,
        round_name: roundName,
        match_order: m,
        leg: 1,
        participant_a_id: pA?.id || null,
        participant_b_id: pB?.id || null,
        score_a: null,
        score_b: null,
        winner_id: null,
        is_draw: false,
        is_bye: !pA && !pB,
        status: !pA && !pB ? 'completed' : 'pending',
      });
    }
  }

  for (let r = 2; r <= wbRounds; r += 1) {
    const matchCount = bracketSize / 2 ** r;
    const roundName =
      r === wbRounds
        ? 'Final Ganadores'
        : r === wbRounds - 1
        ? 'Ganadores · Semifinal'
        : `Ganadores · Ronda ${r}`;

    for (let m = 1; m <= matchCount; m += 1) {
      const pA = r === 2 ? r1Byes.get(m * 2 - 1) || null : null;
      const pB = r === 2 ? r1Byes.get(m * 2) || null : null;
      rows.push({
        tournament_id: tournament.id,
        round_number: r,
        round_name: roundName,
        match_order: m,
        leg: 1,
        participant_a_id: pA,
        participant_b_id: pB,
        score_a: null,
        score_b: null,
        winner_id: null,
        is_draw: false,
        is_bye: false,
        status: 'pending',
      });
    }
  }

  // 2. Llave de Perdedores: 2 * (wbRounds - 1) rondas (round_number 101..)
  const lbTotalRounds = Math.max(1, 2 * (wbRounds - 1));
  for (let lr = 1; lr <= lbTotalRounds; lr += 1) {
    // Cantidad de partidos en cada ronda de perdedores
    const power = Math.floor((lr - 1) / 2);
    const matchCount = Math.max(1, bracketSize / 4 / 2 ** power);
    const roundName =
      lr === lbTotalRounds ? 'Final Perdedores' : `Perdedores · Ronda ${lr}`;

    for (let m = 1; m <= matchCount; m += 1) {
      rows.push({
        tournament_id: tournament.id,
        round_number: 100 + lr,
        round_name: roundName,
        match_order: m,
        leg: 1,
        participant_a_id: null,
        participant_b_id: null,
        score_a: null,
        score_b: null,
        winner_id: null,
        is_draw: false,
        is_bye: false,
        status: 'pending',
      });
    }
  }

  // 3. Gran Final (round_number 201)
  rows.push({
    tournament_id: tournament.id,
    round_number: 201,
    round_name: 'Gran Final',
    match_order: 1,
    leg: 1,
    participant_a_id: null,
    participant_b_id: null,
    score_a: null,
    score_b: null,
    winner_id: null,
    is_draw: false,
    is_bye: false,
    status: 'pending',
  });

  return rows;
}

export function buildDoubleEliminationProgressionPatches(matches) {
  if (!Array.isArray(matches) || matches.length === 0) return [];

  const wbMatches = matches.filter((m) => m.round_number < 100);
  const lbMatches = matches.filter(
    (m) => m.round_number >= 100 && m.round_number < 200
  );
  const gfMatch = matches.find((m) => m.round_number >= 200) || null;

  const maxWbRound = wbMatches.reduce(
    (max, m) => Math.max(max, m.round_number),
    0
  );
  const maxLbRound = lbMatches.reduce(
    (max, m) => Math.max(max, m.round_number),
    100
  );

  const byKey = new Map();
  matches.forEach((m) => {
    byKey.set(`${m.round_number}:${m.match_order}`, m);
  });

  const desired = new Map(); // matchId -> { participant_a_id, participant_b_id }
  const setSlot = (targetMatch, slot, playerId) => {
    if (!targetMatch) return;
    if (!desired.has(targetMatch.id)) {
      desired.set(targetMatch.id, {
        participant_a_id: targetMatch.participant_a_id,
        participant_b_id: targetMatch.participant_b_id,
      });
    }
    desired.get(targetMatch.id)[slot] = playerId;
  };

  const getWinnerAndLoser = (m) => {
    if (!m || m.status !== 'completed') return { winnerId: null, loserId: null };
    if (m.is_bye) return { winnerId: m.winner_id || m.participant_a_id, loserId: null };
    const w = getSingleMatchWinner(m);
    if (!w) return { winnerId: null, loserId: null };
    const l =
      w === m.participant_a_id
        ? m.participant_b_id
        : w === m.participant_b_id
        ? m.participant_a_id
        : null;
    return { winnerId: w, loserId: l };
  };

  // Avance en Winners Bracket + caída a Losers Bracket
  wbMatches.forEach((m) => {
    const { winnerId, loserId } = getWinnerAndLoser(m);

    // Avance del ganador en WB o a Gran Final
    if (m.round_number < maxWbRound) {
      const nextOrder = Math.ceil(m.match_order / 2);
      const nextSlot =
        m.match_order % 2 === 1 ? 'participant_a_id' : 'participant_b_id';
      const nextWb = byKey.get(`${m.round_number + 1}:${nextOrder}`);
      if (nextWb && winnerId) {
        setSlot(nextWb, nextSlot, winnerId);
      }
    } else if (m.round_number === maxWbRound && gfMatch && winnerId) {
      setSlot(gfMatch, 'participant_a_id', winnerId);
    }

    // Caída del perdedor a LB
    if (loserId) {
      if (m.round_number === 1) {
        const lbOrder = Math.ceil(m.match_order / 2);
        const lbSlot =
          m.match_order % 2 === 1 ? 'participant_a_id' : 'participant_b_id';
        const lbTarget = byKey.get(`101:${lbOrder}`);
        if (lbTarget) setSlot(lbTarget, lbSlot, loserId);
      } else {
        // Perdedores de WB ronda r >= 2 caen a LB ronda 100 + 2*(r - 1)
        const targetLbRound = 100 + 2 * (m.round_number - 1);
        const lbTarget = byKey.get(`${targetLbRound}:${m.match_order}`);
        if (lbTarget) setSlot(lbTarget, 'participant_b_id', loserId);
      }
    }
  });

  // Avance interno en Losers Bracket + pase a Gran Final
  lbMatches.forEach((m) => {
    const { winnerId } = getWinnerAndLoser(m);
    if (!winnerId) return;

    if (m.round_number === maxLbRound) {
      if (gfMatch) setSlot(gfMatch, 'participant_b_id', winnerId);
      return;
    }

    const lr = m.round_number - 100;
    const nextRound = m.round_number + 1;
    if (lr % 2 === 1) {
      // Ronda impar -> misma cantidad de partidos, ocupa slot A (slot B viene de WB)
      const nextLb = byKey.get(`${nextRound}:${m.match_order}`);
      if (nextLb) setSlot(nextLb, 'participant_a_id', winnerId);
    } else {
      // Ronda par -> reduce a la mitad
      const nextOrder = Math.ceil(m.match_order / 2);
      const nextSlot =
        m.match_order % 2 === 1 ? 'participant_a_id' : 'participant_b_id';
      const nextLb = byKey.get(`${nextRound}:${nextOrder}`);
      if (nextLb) setSlot(nextLb, nextSlot, winnerId);
    }
  });

  const patches = [];
  desired.forEach((vals, id) => {
    const orig = matches.find((m) => m.id === id);
    if (!orig) return;
    if (
      orig.participant_a_id !== vals.participant_a_id ||
      orig.participant_b_id !== vals.participant_b_id
    ) {
      patches.push({
        id,
        patch: {
          participant_a_id: vals.participant_a_id,
          participant_b_id: vals.participant_b_id,
        },
      });
    }
  });

  return patches;
}

export function computeDoubleEliminationStandings(participants, matches) {
  const statsMap = new Map();
  (participants || []).forEach((p) => {
    statsMap.set(p.id, {
      participant: p,
      played: 0,
      won: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDiff: 0,
      finalPlace: null,
      statusLabel: 'Llave Ganadores',
      isEliminated: false,
      maxStageScore: 0,
    });
  });

  const maxLbRound = (matches || [])
    .filter((m) => m.round_number >= 100 && m.round_number < 200)
    .reduce((max, m) => Math.max(max, m.round_number), 100);

  (matches || []).forEach((m) => {
    if (m.status !== 'completed' || m.is_bye) return;
    const w = getSingleMatchWinner(m);
    const l =
      w === m.participant_a_id
        ? m.participant_b_id
        : w === m.participant_b_id
        ? m.participant_a_id
        : null;

    const rA = statsMap.get(m.participant_a_id);
    const rB = statsMap.get(m.participant_b_id);
    const sA = Number(m.score_a) || 0;
    const sB = Number(m.score_b) || 0;

    if (rA) {
      rA.played += 1;
      rA.goalsFor += sA;
      rA.goalsAgainst += sB;
      rA.maxStageScore = Math.max(rA.maxStageScore, m.round_number);
      if (w === rA.participant.id) rA.won += 1;
      else if (l === rA.participant.id) rA.lost += 1;
    }
    if (rB) {
      rB.played += 1;
      rB.goalsFor += sB;
      rB.goalsAgainst += sA;
      rB.maxStageScore = Math.max(rB.maxStageScore, m.round_number);
      if (w === rB.participant.id) rB.won += 1;
      else if (l === rB.participant.id) rB.lost += 1;
    }

    if (m.round_number >= 200) {
      // Gran Final
      if (w && statsMap.has(w)) {
        const rec = statsMap.get(w);
        rec.finalPlace = 1;
        rec.statusLabel = 'Campeón';
      }
      if (l && statsMap.has(l)) {
        const rec = statsMap.get(l);
        rec.finalPlace = 2;
        rec.statusLabel = 'Subcampeón';
        rec.isEliminated = true;
      }
    } else if (m.round_number >= 100 && l && statsMap.has(l)) {
      const rec = statsMap.get(l);
      rec.isEliminated = true;
      if (m.round_number === maxLbRound) {
        rec.finalPlace = 3;
        rec.statusLabel = '3.º Puesto';
      } else {
        rec.statusLabel = `Eliminado (${m.round_name})`;
      }
    } else if (m.round_number < 100 && l && statsMap.has(l)) {
      const rec = statsMap.get(l);
      if (!rec.isEliminated && !rec.finalPlace) {
        rec.statusLabel = 'Llave Perdedores';
      }
    }
  });

  const rows = Array.from(statsMap.values()).map((r) => ({
    ...r,
    goalDiff: r.goalsFor - r.goalsAgainst,
  }));

  rows.sort((a, b) => {
    const pA = a.finalPlace ?? 999;
    const pB = b.finalPlace ?? 999;
    if (pA !== pB) return pA - pB;
    if (a.isEliminated !== b.isEliminated) return a.isEliminated ? 1 : -1;
    if (b.won !== a.won) return b.won - a.won;
    if (a.lost !== b.lost) return a.lost - b.lost;
    if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
    return a.participant.name.localeCompare(b.participant.name, 'es');
  });

  return rows.map((r, idx) => ({ ...r, rank: r.finalPlace ?? idx + 1 }));
}

/**
 * ============================================================
 * 2. SISTEMA SUIZO (Emparejamiento por puntaje + Buchholz)
 * ============================================================
 */
export function computeSwissStandings(participants, matches) {
  const statsMap = new Map();
  (participants || []).forEach((p) => {
    statsMap.set(p.id, {
      participant: p,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDiff: 0,
      points: 0,
      buchholz: 0,
      opponents: [],
    });
  });

  (matches || []).forEach((m) => {
    if (m.status !== 'completed') return;
    if (m.is_bye && m.participant_a_id) {
      const rA = statsMap.get(m.participant_a_id);
      if (rA) {
        rA.played += 1;
        rA.won += 1;
        rA.points += 3;
      }
      return;
    }
    if (!m.participant_a_id || !m.participant_b_id) return;
    const rA = statsMap.get(m.participant_a_id);
    const rB = statsMap.get(m.participant_b_id);
    if (!rA || !rB) return;

    rA.opponents.push(m.participant_b_id);
    rB.opponents.push(m.participant_a_id);
    rA.played += 1;
    rB.played += 1;

    const hasScores = m.score_a !== null && m.score_b !== null;
    const sA = hasScores ? Number(m.score_a) || 0 : 0;
    const sB = hasScores ? Number(m.score_b) || 0 : 0;
    if (hasScores) {
      rA.goalsFor += sA;
      rA.goalsAgainst += sB;
      rB.goalsFor += sB;
      rB.goalsAgainst += sA;
    }

    const isDraw = Boolean(m.is_draw) || (hasScores && sA === sB);
    if (isDraw) {
      rA.drawn += 1;
      rB.drawn += 1;
      rA.points += 1;
      rB.points += 1;
    } else if ((hasScores && sA > sB) || m.winner_id === m.participant_a_id) {
      rA.won += 1;
      rA.points += 3;
      rB.lost += 1;
    } else if ((hasScores && sB > sA) || m.winner_id === m.participant_b_id) {
      rB.won += 1;
      rB.points += 3;
      rA.lost += 1;
    }
  });

  // Buchholz = suma de puntos de los rivales enfrentados
  statsMap.forEach((row) => {
    row.buchholz = row.opponents.reduce(
      (sum, oppId) => sum + (statsMap.get(oppId)?.points || 0),
      0
    );
    row.goalDiff = row.goalsFor - row.goalsAgainst;
  });

  const rows = Array.from(statsMap.values());
  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.buchholz !== a.buchholz) return b.buchholz - a.buchholz;
    if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return a.participant.name.localeCompare(b.participant.name, 'es');
  });

  return rows.map((r, idx) => ({ ...r, rank: idx + 1 }));
}

export function generateSwissNextRoundMatches(
  tournament,
  participants,
  existingMatches = []
) {
  if (!participants || participants.length < 2) {
    throw new Error('Se necesitan al menos 2 participantes para el Sistema Suizo.');
  }

  const currentMaxRound = existingMatches.reduce(
    (max, m) => Math.max(max, m.round_number || 0),
    0
  );
  const nextRound = currentMaxRound + 1;
  const roundName = `Ronda Suiza ${nextRound}`;

  // Construir historial de cruces y byes
  const playedPairs = new Set();
  const hadBye = new Set();
  existingMatches.forEach((m) => {
    if (m.is_bye && m.participant_a_id) {
      hadBye.add(m.participant_a_id);
    } else if (m.participant_a_id && m.participant_b_id) {
      const k = [m.participant_a_id, m.participant_b_id].sort().join('|');
      playedPairs.add(k);
    }
  });

  const ordered =
    nextRound === 1
      ? shuffleArray(participants)
      : computeSwissStandings(participants, existingMatches).map(
          (r) => r.participant
        );

  const pool = [...ordered];
  const rows = [];
  let byePlayer = null;

  // Si es impar, dar fecha libre al último del ranking que aún no tuvo bye
  if (pool.length % 2 === 1) {
    let byeIdx = pool.length - 1;
    for (let i = pool.length - 1; i >= 0; i -= 1) {
      if (!hadBye.has(pool[i].id)) {
        byeIdx = i;
        break;
      }
    }
    byePlayer = pool.splice(byeIdx, 1)[0];
  }

  let matchOrder = 1;
  while (pool.length >= 2) {
    const pA = pool.shift();
    let partnerIdx = 0;
    for (let i = 0; i < pool.length; i += 1) {
      const key = [pA.id, pool[i].id].sort().join('|');
      if (!playedPairs.has(key)) {
        partnerIdx = i;
        break;
      }
    }
    const pB = pool.splice(partnerIdx, 1)[0];

    rows.push({
      tournament_id: tournament.id,
      round_number: nextRound,
      round_name: roundName,
      match_order: matchOrder,
      leg: 1,
      participant_a_id: pA.id,
      participant_b_id: pB.id,
      score_a: null,
      score_b: null,
      winner_id: null,
      is_draw: false,
      is_bye: false,
      status: 'pending',
    });
    matchOrder += 1;
  }

  if (byePlayer) {
    rows.push({
      tournament_id: tournament.id,
      round_number: nextRound,
      round_name: roundName,
      match_order: matchOrder,
      leg: 1,
      participant_a_id: byePlayer.id,
      participant_b_id: null,
      score_a: null,
      score_b: null,
      winner_id: byePlayer.id,
      is_draw: false,
      is_bye: true,
      status: 'completed',
    });
  }

  return rows;
}

/**
 * ============================================================
 * 3. FORMATO AMERICANO (Rotación automática de parejas 2v2)
 * ============================================================
 */
export function generateAmericanoRounds(participants, totalRounds = 4) {
  if (!participants || participants.length < 4) {
    throw new Error(
      'Se necesitan al menos 4 participantes para armar un torneo Americano.'
    );
  }

  const safeRounds = Math.max(1, Math.min(20, Number(totalRounds) || 4));
  const partnerCount = new Map();
  const playCount = new Map(participants.map((p) => [p.id, 0]));

  const pairKey = (a, b) => [a, b].sort().join('|');
  const rounds = [];

  for (let r = 1; r <= safeRounds; r += 1) {
    // Priorizar a los que menos partidos jugaron para equilibrar descansos
    const sortedPool = shuffleArray(participants).sort(
      (a, b) => (playCount.get(a.id) || 0) - (playCount.get(b.id) || 0)
    );

    const activeCount = Math.floor(sortedPool.length / 4) * 4;
    const active = sortedPool.slice(0, activeCount);
    const resting = sortedPool.slice(activeCount).map((p) => p.id);

    // Armar parejas minimizando repetición de compañeros
    const available = [...active];
    const pairs = [];
    while (available.length >= 2) {
      const p1 = available.shift();
      let bestIdx = 0;
      let bestScore = Infinity;
      for (let i = 0; i < available.length; i += 1) {
        const sc = partnerCount.get(pairKey(p1.id, available[i].id)) || 0;
        if (sc < bestScore) {
          bestScore = sc;
          bestIdx = i;
        }
      }
      const p2 = available.splice(bestIdx, 1)[0];
      pairs.push([p1.id, p2.id]);
      const k = pairKey(p1.id, p2.id);
      partnerCount.set(k, (partnerCount.get(k) || 0) + 1);
      playCount.set(p1.id, (playCount.get(p1.id) || 0) + 1);
      playCount.set(p2.id, (playCount.get(p2.id) || 0) + 1);
    }

    const matches = [];
    for (let i = 0; i < pairs.length; i += 2) {
      if (pairs[i + 1]) {
        matches.push({
          id: `am-r${r}-m${i / 2 + 1}`,
          teamA: pairs[i],
          teamB: pairs[i + 1],
          scoreA: null,
          scoreB: null,
        });
      }
    }

    rounds.push({
      roundNumber: r,
      name: `Ronda ${r}`,
      matches,
      resting,
    });
  }

  return rounds;
}

export function computeAmericanoStandings(participants, americanoRounds = []) {
  const map = new Map();
  (participants || []).forEach((p) => {
    map.set(p.id, {
      participant: p,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      diff: 0,
      points: 0,
    });
  });

  (americanoRounds || []).forEach((round) => {
    (round.matches || []).forEach((m) => {
      if (
        m.scoreA === null ||
        m.scoreA === '' ||
        m.scoreB === null ||
        m.scoreB === ''
      ) {
        return;
      }
      const sA = Number(m.scoreA);
      const sB = Number(m.scoreB);
      if (Number.isNaN(sA) || Number.isNaN(sB)) return;

      const isDraw = sA === sB;
      const aWon = sA > sB;

      (m.teamA || []).forEach((id) => {
        const rec = map.get(id);
        if (!rec) return;
        rec.played += 1;
        rec.pointsFor += sA;
        rec.pointsAgainst += sB;
        if (isDraw) {
          rec.drawn += 1;
          rec.points += 1;
        } else if (aWon) {
          rec.won += 1;
          rec.points += 3;
        } else {
          rec.lost += 1;
        }
      });

      (m.teamB || []).forEach((id) => {
        const rec = map.get(id);
        if (!rec) return;
        rec.played += 1;
        rec.pointsFor += sB;
        rec.pointsAgainst += sA;
        if (isDraw) {
          rec.drawn += 1;
          rec.points += 1;
        } else if (!aWon) {
          rec.won += 1;
          rec.points += 3;
        } else {
          rec.lost += 1;
        }
      });
    });
  });

  const rows = Array.from(map.values()).map((r) => ({
    ...r,
    diff: r.pointsFor - r.pointsAgainst,
  }));

  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.diff !== a.diff) return b.diff - a.diff;
    if (b.pointsFor !== a.pointsFor) return b.pointsFor - a.pointsFor;
    return a.participant.name.localeCompare(b.participant.name, 'es');
  });

  return rows.map((r, idx) => ({ ...r, rank: idx + 1 }));
}

/**
 * ============================================================
 * 4. PUNTAJE DIRECTO / CONTRARRELOJ (Free-for-All)
 * ============================================================
 */
export function computeFreeForAllStandings(
  participants,
  ffaRounds = [],
  sortOrder = 'desc'
) {
  const isAsc = sortOrder === 'asc';
  const map = new Map();

  (participants || []).forEach((p) => {
    map.set(p.id, {
      participant: p,
      roundsPlayed: 0,
      total: 0,
      best: null,
      scoresByRound: {},
    });
  });

  (ffaRounds || []).forEach((round) => {
    const scores = round.scores || {};
    Object.entries(scores).forEach(([pId, rawVal]) => {
      if (rawVal === null || rawVal === '' || rawVal === undefined) return;
      const num = Number(rawVal);
      if (Number.isNaN(num)) return;
      const rec = map.get(pId);
      if (!rec) return;
      rec.roundsPlayed += 1;
      rec.total += num;
      rec.scoresByRound[round.id] = num;
      if (rec.best === null) {
        rec.best = num;
      } else {
        rec.best = isAsc ? Math.min(rec.best, num) : Math.max(rec.best, num);
      }
    });
  });

  const rows = Array.from(map.values());
  rows.sort((a, b) => {
    if (a.roundsPlayed === 0 && b.roundsPlayed > 0) return 1;
    if (b.roundsPlayed === 0 && a.roundsPlayed > 0) return -1;
    if (a.total !== b.total) {
      return isAsc ? a.total - b.total : b.total - a.total;
    }
    if (a.best !== null && b.best !== null && a.best !== b.best) {
      return isAsc ? a.best - b.best : b.best - a.best;
    }
    return a.participant.name.localeCompare(b.participant.name, 'es');
  });

  return rows.map((r, idx) => ({ ...r, rank: idx + 1 }));
}

/**
 * ============================================================
 * 5. ESCENARIOS DE TÍTULO ("¿Qué necesito para salir campeón?")
 * ============================================================
 */
export function computeLeagueTitleScenarios(standings = [], matches = []) {
  if (!standings || standings.length < 2) return null;
  const nonBye = (matches || []).filter((m) => !m.is_bye);
  if (nonBye.length === 0) return null;

  const completedCount = nonBye.filter((m) => m.status === 'completed').length;
  if (completedCount === 0) return null;

  const pendingMatches = nonBye.filter((m) => m.status !== 'completed');
  const pendingByPlayer = new Map();
  pendingMatches.forEach((m) => {
    if (m.participant_a_id) {
      pendingByPlayer.set(
        m.participant_a_id,
        (pendingByPlayer.get(m.participant_a_id) || 0) + 1
      );
    }
    if (m.participant_b_id) {
      pendingByPlayer.set(
        m.participant_b_id,
        (pendingByPlayer.get(m.participant_b_id) || 0) + 1
      );
    }
  });

  const leader = standings[0];
  const runnerUp = standings[1];
  const leaderPending = pendingByPlayer.get(leader.participant.id) || 0;
  const runnerMaxPts =
    runnerUp.points + (pendingByPlayer.get(runnerUp.participant.id) || 0) * 3;

  const contenders = standings.filter((row) => {
    const maxPossible =
      row.points + (pendingByPlayer.get(row.participant.id) || 0) * 3;
    return maxPossible >= leader.points;
  });

  if (pendingMatches.length === 0) {
    return {
      isClinched: true,
      headline: `🏆 ¡${leader.participant.name} es el campeón con ${leader.points} pts!`,
      detail: 'Todos los partidos fueron disputados.',
      contendersCount: 1,
    };
  }

  if (leader.points > runnerMaxPts) {
    return {
      isClinched: true,
      headline: `🏆 ¡${leader.participant.name} ya es matemáticamente campeón!`,
      detail: `${runnerUp.participant.name} ya no puede alcanzarlo (máx. ${runnerMaxPts} pts).`,
      contendersCount: 1,
    };
  }

  const ptsNeededToClinch = Math.max(0, runnerMaxPts - leader.points + 1);
  const gap = leader.points - runnerUp.points;

  return {
    isClinched: false,
    headline:
      gap === 0
        ? `Punta compartida: ${leader.participant.name} y ${runnerUp.participant.name} (${leader.points} pts)`
        : `${leader.participant.name} lidera por +${gap} ${gap === 1 ? 'pt' : 'pts'} sobre ${runnerUp.participant.name}`,
    detail:
      leaderPending > 0
        ? `Con ${ptsNeededToClinch} ${ptsNeededToClinch === 1 ? 'pt' : 'pts'} más asegura el título · ${contenders.length} con chances matemáticas.`
        : `${contenders.length} jugadores siguen con chances matemáticas.`,
    contendersCount: contenders.length,
  };
}

export function computeCustomTitleScenarios(standings = [], subtournaments = []) {
  if (!standings || standings.length < 2 || !subtournaments || subtournaments.length === 0) {
    return null;
  }
  const completed = subtournaments.filter((s) => s.status === 'completed');
  if (completed.length === 0) return null;

  const pending = subtournaments.filter((s) => s.status !== 'completed');
  const maxRemainingPoints = pending.reduce((sum, s) => {
    const scale = Array.isArray(s.points_scale) ? s.points_scale : [];
    const firstPts = Number(scale[0]) || 10;
    return sum + firstPts;
  }, 0);

  const leader = standings[0];
  const runnerUp = standings[1];
  if (!leader || leader.totalPoints <= 0) return null;

  if (pending.length === 0) {
    return {
      isClinched: true,
      headline: `🏆 ¡${leader.participant.name} lidera con ${leader.totalPoints} pts!`,
      detail: 'Todos los subtorneos creados ya finalizaron.',
      contendersCount: 1,
    };
  }

  const runnerMax = runnerUp.totalPoints + maxRemainingPoints;
  if (leader.totalPoints > runnerMax) {
    return {
      isClinched: true,
      headline: `🏆 ¡${leader.participant.name} ya es inalcanzable!`,
      detail: `Quedan máx. ${maxRemainingPoints} pts en juego en ${pending.length} ${
        pending.length === 1 ? 'subtorneo' : 'subtorneos'
      }.`,
      contendersCount: 1,
    };
  }

  const contenders = standings.filter(
    (r) => r.totalPoints + maxRemainingPoints >= leader.totalPoints
  );
  const gap = leader.totalPoints - runnerUp.totalPoints;

  return {
    isClinched: false,
    headline:
      gap === 0
        ? `Empate en la cima: ${leader.participant.name} y ${runnerUp.participant.name}`
        : `${leader.participant.name} saca +${Number.isInteger(gap) ? gap : gap.toFixed(1)} pts a ${runnerUp.participant.name}`,
    detail: `Quedan ~${maxRemainingPoints} pts en ${pending.length} ${
      pending.length === 1 ? 'subtorneo pendiente' : 'subtorneos pendientes'
    } · ${contenders.length} con chances.`,
    contendersCount: contenders.length,
  };
}
