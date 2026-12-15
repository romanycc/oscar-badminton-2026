import {
  MatchDefinition,
  ParticipantRef,
  PoolStandingsResult,
  ResolvedMatch,
  ResolvedSide,
  TeamStandingRow,
  TournamentData,
} from '../types/tournament';
import { createDefaultTournament } from '../data/defaultTournament';
import { computePoolStandings, evaluateMatchOutcome, RawSlotStats } from './tiebreaker';

export interface DirectQualifierSummary {
  poolId: 'O1' | 'O2' | 'O3';
  label: string;
  isComplete: boolean;
  row: TeamStandingRow | null;
}

export interface ResolvedTournament {
  standingsByPool: Record<string, PoolStandingsResult>;
  oDirectQualifiers: DirectQualifierSummary[];
  matchesById: Record<string, ResolvedMatch>;
  resolvedMatches: ResolvedMatch[];
}

const GROUP_POOL_META: Record<string, { division: 'O' | 'S'; title: string }> = {
  O1: { division: 'O', title: 'O1 小組積分榜' },
  O2: { division: 'O', title: 'O2 小組積分榜' },
  O3: { division: 'O', title: 'O3 小組積分榜' },
  S1: { division: 'S', title: 'S1 小組積分榜' },
  S2: { division: 'S', title: 'S2 小組積分榜' },
};

const CANONICAL_GROUP_PAIRINGS: Record<string, [string, string]> = {
  // O1, O2, O3 (3-team round-robin, 3 matches each)
  'O1-M1': ['O1-A', 'O1-B'],
  'O1-M2': ['O1-A', 'O1-C'],
  'O1-M3': ['O1-B', 'O1-C'],
  'O2-M1': ['O2-A', 'O2-B'],
  'O2-M2': ['O2-A', 'O2-C'],
  'O2-M3': ['O2-B', 'O2-C'],
  'O3-M1': ['O3-A', 'O3-B'],
  'O3-M2': ['O3-A', 'O3-C'],
  'O3-M3': ['O3-B', 'O3-C'],
  // S1, S2 (4-team round-robin, 6 matches each)
  'S1-M1': ['S1-A', 'S1-B'],
  'S1-M2': ['S1-C', 'S1-D'],
  'S1-M3': ['S1-A', 'S1-C'],
  'S1-M4': ['S1-B', 'S1-D'],
  'S1-M5': ['S1-A', 'S1-D'],
  'S1-M6': ['S1-B', 'S1-C'],
  'S2-M1': ['S2-A', 'S2-B'],
  'S2-M2': ['S2-C', 'S2-D'],
  'S2-M3': ['S2-A', 'S2-C'],
  'S2-M4': ['S2-B', 'S2-D'],
  'S2-M5': ['S2-A', 'S2-D'],
  'S2-M6': ['S2-B', 'S2-C'],
};

/**
 * Normalizes group match refs and semifinal refs to the v2 format:
 * - O1/O2/O3: 3-team round-robin -> O_PAIRING (same-group avoidance)
 * - S1/S2: 4-team round-robin -> cross-group (#1 vs #2)
 */
export function normalizeMatchRef(m: MatchDefinition): MatchDefinition {
  const canonicalPair = CANONICAL_GROUP_PAIRINGS[m.id];
  if (canonicalPair) {
    const [a, b] = canonicalPair;
    return {
      ...m,
      poolId: m.groupLabel,
      sideA: { type: 'slot', slotId: a, label: a },
      sideB: { type: 'slot', slotId: b, label: b },
    };
  }
  if (m.id === 'O-SF1') {
    return {
      ...m,
      sideA: { type: 'standing', poolId: 'O_PAIRING', rank: 1, label: '雙晉級組第 1' },
      sideB: { type: 'standing', poolId: 'O_PAIRING', rank: 2, label: '他組積分較低者' },
    };
  }
  if (m.id === 'O-SF2') {
    return {
      ...m,
      sideA: { type: 'standing', poolId: 'O_PAIRING', rank: 3, label: '雙晉級組外卡' },
      sideB: { type: 'standing', poolId: 'O_PAIRING', rank: 4, label: '他組積分較高者' },
    };
  }
  if (m.id === 'S-SF1') {
    return {
      ...m,
      sideA: { type: 'standing', poolId: 'S1', rank: 1, label: 'S1 #1' },
      sideB: { type: 'standing', poolId: 'S2', rank: 2, label: 'S2 #2' },
    };
  }
  if (m.id === 'S-SF2') {
    return {
      ...m,
      sideA: { type: 'standing', poolId: 'S2', rank: 1, label: 'S2 #1' },
      sideB: { type: 'standing', poolId: 'S1', rank: 2, label: 'S1 #2' },
    };
  }
  return m;
}

export function normalizeTournamentData(data: TournamentData): TournamentData {
  const hasV2Slots =
    data.slots.some((s) => s.id === 'O3-A') &&
    data.slots.some((s) => s.id === 'S1-D') &&
    data.slots.some((s) => s.id === 'S2-D');

  if (!hasV2Slots || (data.version ?? 1) < 2) {
    const base = createDefaultTournament();
    return {
      ...base,
      title: data.title || base.title,
      subtitle: data.subtitle || base.subtitle,
      date: data.date || base.date,
      startTime: data.startTime || base.startTime,
      config: data.config || base.config,
      teams: Array.isArray(data.teams) && data.teams.length > 0 ? data.teams : base.teams,
      updatedAt: data.updatedAt || base.updatedAt,
    };
  }

  return {
    ...data,
    version: 2,
    slots: data.slots.map((s) => ({ ...s, poolId: s.blockLabel })),
    matches: data.matches
      .filter((m) => m.stage !== 'third_place')
      .map(normalizeMatchRef),
  };
}

export function resolveTournament(data: TournamentData): ResolvedTournament {
  const teamById = new Map(data.teams.map((t) => [t.id, t]));
  const normalizedMatches = data.matches
    .filter((m) => m.stage !== 'third_place')
    .map(normalizeMatchRef);

  // 1. Group slots by blockLabel ('O1', 'O2', 'O3', 'S1', 'S2')
  const poolSlotMap: Record<string, string[]> = {
    O1: [],
    O2: [],
    O3: [],
    S1: [],
    S2: [],
  };
  for (const slot of data.slots) {
    const key = slot.blockLabel;
    if (!poolSlotMap[key]) poolSlotMap[key] = [];
    poolSlotMap[key].push(slot.id);
  }

  // Compute standings for O1, O2, O3 (3 teams each) and S1, S2 (4 teams each) independently
  const standingsByPool: Record<string, PoolStandingsResult> = {};
  for (const [poolId, slotIds] of Object.entries(poolSlotMap)) {
    const meta = GROUP_POOL_META[poolId] ?? { division: 'O', title: poolId };
    const ownMatches = normalizedMatches.filter(
      (m) => m.stage === 'group' && m.groupLabel === poolId
    );
    standingsByPool[poolId] = computePoolStandings({
      poolId,
      division: meta.division,
      title: meta.title,
      slotIds,
      matches: ownMatches,
      teams: data.teams,
      slotAssignments: data.slotAssignments,
      config: data.config,
      playoffs: data.playoffs,
    });
  }

  // 2. O-group Direct Qualifiers (O1 #1, O2 #1, O3 #1) + Remaining 6 Wildcard Pool (O_WILDCARD)
  const oPools = (['O1', 'O2', 'O3'] as const).map((pid) => standingsByPool[pid]);

  const oDirectQualifiers: DirectQualifierSummary[] = (['O1', 'O2', 'O3'] as const).map(
    (pid) => {
      const pool = standingsByPool[pid];
      return {
        poolId: pid,
        label: `${pid} #1`,
        isComplete: pool.isComplete && !pool.rows[0]?.needsPlayoff,
        row: pool.completedMatches > 0 ? pool.rows[0] ?? null : null,
      };
    }
  );

  // Gather the 6 remaining O-group teams (rank 2 & rank 3 from O1, O2, O3) with their own group stats
  const remainingSlotIds: string[] = [];
  const remainingPrecomputed: Record<string, RawSlotStats> = {};
  for (const pool of oPools) {
    const nonWinners = pool.rows.slice(1); // rank #2 and #3 in each 3-team group
    for (const row of nonWinners) {
      remainingSlotIds.push(row.slotId);
      remainingPrecomputed[row.slotId] = {
        slotId: row.slotId,
        played: row.played,
        wins: row.wins,
        losses: row.losses,
        points: row.points,
        setsWon: row.setsWon,
        setsLost: row.setsLost,
        setDiff: row.setDiff,
        pointsWon: row.pointsWon,
        pointsLost: row.pointsLost,
        pointDiff: row.pointDiff,
      };
    }
  }

  const oTotalMatches = oPools.reduce((sum, p) => sum + p.totalMatches, 0);
  const oCompletedMatches = oPools.reduce((sum, p) => sum + p.completedMatches, 0);
  const oAllGroupsDone =
    oPools.every((p) => p.isComplete && p.pendingPlayoffs.length === 0);

  standingsByPool['O_WILDCARD'] = computePoolStandings({
    poolId: 'O_WILDCARD',
    division: 'O',
    title: '剩餘 6 組擇優榜（取積分最高 1 組晉級）',
    slotIds: remainingSlotIds,
    matches: [],
    teams: data.teams,
    slotAssignments: data.slotAssignments,
    config: data.config,
    playoffs: data.playoffs,
    precomputedStats: remainingPrecomputed,
    crossGroupMode: true,
    matchCountOverride: {
      total: oTotalMatches,
      completed: oCompletedMatches,
      isComplete: oAllGroupsDone,
    },
  });

  // 2b. O-group Semifinal Pairing (Same-Group Avoidance):
  // Find which group produced 2 qualifiers (group #1 + wildcard #1).
  // Compare the other two groups' #1 teams to determine higher vs lower points:
  //   O-SF1: Double-qualifier group #1  vs  Lower-ranked of the other two groups' #1
  //   O-SF2: Double-qualifier wildcard  vs  Higher-ranked of the other two groups' #1
  const wildcardPool = standingsByPool['O_WILDCARD'];
  const wildcardWinner = wildcardPool.rows[0];
  const wildcardGroupId = wildcardWinner
    ? (data.slots.find((s) => s.id === wildcardWinner.slotId)?.blockLabel as
        | 'O1'
        | 'O2'
        | 'O3'
        | undefined)
    : undefined;

  const oPairingReadyBase =
    oAllGroupsDone &&
    wildcardPool.isComplete &&
    !wildcardWinner?.needsPlayoff &&
    Boolean(wildcardGroupId);

  let pairingRows: TeamStandingRow[] = [];
  let pairingPendingPlayoffs: PoolStandingsResult['pendingPlayoffs'] = [];
  let oPairingComplete = false;

  if (oPairingReadyBase && wildcardGroupId && wildcardWinner) {
    const doubleGroupWinner = standingsByPool[wildcardGroupId].rows[0];
    const otherGroupIds = (['O1', 'O2', 'O3'] as const).filter((id) => id !== wildcardGroupId);
    const otherWinnerRows = otherGroupIds
      .map((id) => standingsByPool[id].rows[0])
      .filter(Boolean) as TeamStandingRow[];

    const otherSlotIds = otherWinnerRows.map((r) => r.slotId);
    const otherPrecomputed: Record<string, RawSlotStats> = {};
    for (const r of otherWinnerRows) {
      otherPrecomputed[r.slotId] = {
        slotId: r.slotId,
        played: r.played,
        wins: r.wins,
        losses: r.losses,
        points: r.points,
        setsWon: r.setsWon,
        setsLost: r.setsLost,
        setDiff: r.setDiff,
        pointsWon: r.pointsWon,
        pointsLost: r.pointsLost,
        pointDiff: r.pointDiff,
      };
    }

    const otherComparison = computePoolStandings({
      poolId: 'O_PAIRING',
      division: 'O',
      title: '其餘兩組第 1 名積分高低比較',
      slotIds: otherSlotIds,
      matches: [],
      teams: data.teams,
      slotAssignments: data.slotAssignments,
      config: data.config,
      playoffs: data.playoffs,
      precomputedStats: otherPrecomputed,
      crossGroupMode: true,
      matchCountOverride: {
        total: oTotalMatches,
        completed: oCompletedMatches,
        isComplete: true,
      },
    });
    pairingPendingPlayoffs = otherComparison.pendingPlayoffs;

    const otherHigher = otherComparison.rows[0];
    const otherLower = otherComparison.rows[1];

    if (doubleGroupWinner && otherHigher && otherLower) {
      const doubleName = `${doubleGroupWinner.slotId} ${doubleGroupWinner.teamName}`.trim();
      const wcName = `${wildcardWinner.slotId} ${wildcardWinner.teamName}`.trim();
      const higherName = `${otherHigher.slotId} ${otherHigher.teamName}`.trim();
      const lowerName = `${otherLower.slotId} ${otherLower.teamName}`.trim();

      pairingRows = [
        {
          ...doubleGroupWinner,
          rank: 1,
          ruleDetail: `${wildcardGroupId} 組有兩組晉級四強（${doubleName}、${wcName}）；為避免同組對戰，${wildcardGroupId} 第 1 名對戰其餘兩組中積分較低之 ${lowerName}。`,
        },
        {
          ...otherLower,
          rank: 2,
          ruleBadge: otherLower.needsPlayoff
            ? otherLower.ruleBadge
            : `他組積分較低（${otherLower.ruleBadge}）`,
          ruleDetail: `${wildcardGroupId} 組出線兩隊；其餘兩組第 1 名比較（${higherName} vs ${lowerName}）後，${lowerName} 積分較低，對戰雙晉級組第 1（${doubleName}）。${otherLower.ruleDetail}`,
        },
        {
          ...wildcardWinner,
          rank: 3,
          ruleBadge: `剩餘6組取1：${wildcardWinner.ruleBadge}`,
          ruleDetail: `剩餘 6 組擇優外卡晉級（${wildcardWinner.ruleDetail}）；為避免同組對戰，對戰其餘兩組中積分較高之 ${higherName}。`,
        },
        {
          ...otherHigher,
          rank: 4,
          ruleBadge: otherHigher.needsPlayoff
            ? otherHigher.ruleBadge
            : `他組積分較高（${otherHigher.ruleBadge}）`,
          ruleDetail: `${wildcardGroupId} 組出線兩隊；其餘兩組第 1 名比較（${higherName} vs ${lowerName}）後，${higherName} 積分較高，對戰雙晉級組外卡（${wcName}）。${otherHigher.ruleDetail}`,
        },
      ];
      oPairingComplete = true;
    }
  }

  standingsByPool['O_PAIRING'] = {
    poolId: 'O_PAIRING',
    division: 'O',
    title: 'O組四強同組迴避配對',
    totalMatches: oTotalMatches,
    completedMatches: oCompletedMatches,
    isComplete: oPairingComplete,
    rows: pairingRows,
    pendingPlayoffs: pairingPendingPlayoffs,
  };

  // 3. Resolve matches in dependency order: group -> semifinal -> final
  const stageOrder = { group: 0, semifinal: 1, final: 2, third_place: 2 };
  const orderedMatches = [...normalizedMatches].sort(
    (a, b) => stageOrder[a.stage] - stageOrder[b.stage]
  );

  const matchesById: Record<string, ResolvedMatch> = {};

  const resolveRef = (ref: ParticipantRef): ResolvedSide => {
    if (ref.type === 'slot' && ref.slotId) {
      const teamId = data.slotAssignments[ref.slotId] ?? null;
      const team = teamId ? teamById.get(teamId) : undefined;
      return {
        ref,
        slotId: ref.slotId,
        teamId,
        displayName: team ? team.name : `${ref.slotId}（待抽籤）`,
        isResolved: Boolean(team),
        ruleCode: 'PENDING',
        ruleBadge: ref.slotId,
        ruleDetail: `抽籤槽位 ${ref.slotId}`,
        needsPlayoff: false,
      };
    }

    if (ref.type === 'standing' && ref.poolId && ref.rank) {
      const pool = standingsByPool[ref.poolId];
      const row = pool?.rows[ref.rank - 1];
      if (!pool || !row || !pool.isComplete) {
        return {
          ref,
          slotId: null,
          teamId: null,
          displayName: `${ref.label}（待小組賽完成）`,
          isResolved: false,
          ruleCode: 'PENDING',
          ruleBadge: `${ref.label} 待定`,
          ruleDetail: `等待 ${pool?.title ?? ref.poolId} 全部場次完成（目前 ${pool?.completedMatches ?? 0}/${pool?.totalMatches ?? 0} 場）。`,
          needsPlayoff: false,
        };
      }

      if (row.needsPlayoff) {
        return {
          ref,
          slotId: null,
          teamId: null,
          displayName: `${ref.label}（需5分制加賽）`,
          isResolved: false,
          ruleCode: 'NEED_PLAYOFF_5PT',
          ruleBadge: '⚠️ 需5分制加賽',
          ruleDetail: row.ruleDetail,
          needsPlayoff: true,
          standingRow: row,
        };
      }

      const team = row.teamId ? teamById.get(row.teamId) : undefined;
      return {
        ref,
        slotId: row.slotId,
        teamId: row.teamId,
        displayName: team ? `${team.name} (${row.slotId})` : row.slotId,
        isResolved: true,
        ruleCode: row.ruleCode,
        ruleBadge: row.ruleBadge,
        ruleDetail: row.ruleDetail,
        needsPlayoff: false,
        standingRow: row,
      };
    }

    if (
      (ref.type === 'match_winner' || ref.type === 'match_loser') &&
      ref.matchId
    ) {
      const src = matchesById[ref.matchId];
      if (!src || !src.isComplete || !src.winner) {
        return {
          ref,
          slotId: null,
          teamId: null,
          displayName: `${ref.label}（待定）`,
          isResolved: false,
          ruleCode: 'PENDING',
          ruleBadge: '待決出',
          ruleDetail: `等待 ${src?.match.title ?? ref.matchId} 比賽結束。`,
          needsPlayoff: false,
        };
      }

      const targetSide =
        ref.type === 'match_winner'
          ? src.winner === 'A'
            ? src.sideA
            : src.sideB
          : src.winner === 'A'
            ? src.sideB
            : src.sideA;

      const scoreSummary = `${src.setsWonA}:${src.setsWonB}`;
      return {
        ref,
        slotId: targetSide.slotId,
        teamId: targetSide.teamId,
        displayName: targetSide.displayName,
        isResolved: targetSide.isResolved,
        ruleCode: 'MATCH_WIN',
        ruleBadge:
          ref.type === 'match_winner'
            ? `四強勝出 (${scoreSummary})`
            : `四強落敗 (${scoreSummary})`,
        ruleDetail:
          ref.type === 'match_winner'
            ? `於 ${src.match.title} 以局數 ${scoreSummary} 獲勝晉級冠軍賽。`
            : `於 ${src.match.title} 局數 ${scoreSummary}。`,
        needsPlayoff: false,
      };
    }

    return {
      ref,
      slotId: null,
      teamId: null,
      displayName: ref.label,
      isResolved: false,
      ruleCode: 'PENDING',
      ruleBadge: '待定',
      ruleDetail: '',
      needsPlayoff: false,
    };
  };

  for (const m of orderedMatches) {
    const sideA = resolveRef(m.sideA);
    const sideB = resolveRef(m.sideB);
    const outcome = evaluateMatchOutcome(m.scores, m.bestOf);
    matchesById[m.id] = {
      match: m,
      sideA,
      sideB,
      setsWonA: outcome.setsWonA,
      setsWonB: outcome.setsWonB,
      isComplete: outcome.isComplete,
      winner: outcome.winner,
      game3NotNeeded: outcome.game3NotNeeded,
    };
  }

  const resolvedMatches = normalizedMatches.map((m) => matchesById[m.id]);

  return {
    standingsByPool,
    oDirectQualifiers,
    matchesById,
    resolvedMatches,
  };
}
