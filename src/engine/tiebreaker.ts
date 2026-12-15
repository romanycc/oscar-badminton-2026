import {
  MatchDefinition,
  PlayoffResult,
  PoolStandingsResult,
  RuleCode,
  SetScore,
  Team,
  TeamStandingRow,
  TieBreakerConfig,
} from '../types/tournament';

export interface MatchOutcome {
  setsWonA: number;
  setsWonB: number;
  pointsWonA: number;
  pointsWonB: number;
  isComplete: boolean;
  winner: 'A' | 'B' | null;
  game3NotNeeded: boolean;
}

/**
 * Evaluates a match's sets to determine set counts, point totals, and winner.
 */
export function evaluateMatchOutcome(
  scores: SetScore[],
  bestOf: 1 | 3
): MatchOutcome {
  let setsWonA = 0;
  let setsWonB = 0;
  let pointsWonA = 0;
  let pointsWonB = 0;
  const setsNeeded = bestOf === 3 ? 2 : 1;

  for (let i = 0; i < scores.length; i++) {
    if (setsWonA >= setsNeeded || setsWonB >= setsNeeded) {
      break;
    }
    const set = scores[i];
    if (
      set &&
      typeof set.a === 'number' &&
      typeof set.b === 'number' &&
      !Number.isNaN(set.a) &&
      !Number.isNaN(set.b) &&
      set.a !== set.b &&
      (set.a > 0 || set.b > 0)
    ) {
      pointsWonA += set.a;
      pointsWonB += set.b;
      if (set.a > set.b) {
        setsWonA += 1;
      } else {
        setsWonB += 1;
      }
    }
  }

  const game3NotNeeded =
    bestOf === 3 && (setsWonA >= 2 || setsWonB >= 2) && setsWonA + setsWonB === 2;

  let winner: 'A' | 'B' | null = null;
  if (setsWonA >= setsNeeded) winner = 'A';
  else if (setsWonB >= setsNeeded) winner = 'B';

  return {
    setsWonA,
    setsWonB,
    pointsWonA,
    pointsWonB,
    isComplete: winner !== null,
    winner,
    game3NotNeeded,
  };
}

export interface RawSlotStats {
  slotId: string;
  played: number;
  wins: number;
  losses: number;
  points: number;
  setsWon: number;
  setsLost: number;
  setDiff: number;
  pointsWon: number;
  pointsLost: number;
  pointDiff: number;
}

function computeStatsForSlots(
  slotIds: string[],
  matches: MatchDefinition[],
  config: TieBreakerConfig,
  restrictToSubset: boolean,
  matchFilterBySlot?: (slotId: string, m: MatchDefinition) => boolean
): Record<string, RawSlotStats> {
  const allowed = new Set(slotIds);
  const map: Record<string, RawSlotStats> = {};
  for (const slotId of slotIds) {
    map[slotId] = {
      slotId,
      played: 0,
      wins: 0,
      losses: 0,
      points: 0,
      setsWon: 0,
      setsLost: 0,
      setDiff: 0,
      pointsWon: 0,
      pointsLost: 0,
      pointDiff: 0,
    };
  }

  for (const m of matches) {
    const slotA = m.sideA.type === 'slot' ? m.sideA.slotId : undefined;
    const slotB = m.sideB.type === 'slot' ? m.sideB.slotId : undefined;
    if (!slotA || !slotB) continue;

    const aIn = allowed.has(slotA) && (!matchFilterBySlot || matchFilterBySlot(slotA, m));
    const bIn = allowed.has(slotB) && (!matchFilterBySlot || matchFilterBySlot(slotB, m));
    if (restrictToSubset ? !(aIn && bIn) : !(aIn || bIn)) continue;

    const outcome = evaluateMatchOutcome(m.scores, m.bestOf);
    if (!outcome.isComplete || !outcome.winner) continue;

    if (aIn) {
      const s = map[slotA];
      s.played += 1;
      if (outcome.winner === 'A') {
        s.wins += 1;
        s.points += config.winPoints;
      } else {
        s.losses += 1;
        s.points += config.lossPoints;
      }
      s.setsWon += outcome.setsWonA;
      s.setsLost += outcome.setsWonB;
      s.pointsWon += outcome.pointsWonA;
      s.pointsLost += outcome.pointsWonB;
    }

    if (bIn) {
      const s = map[slotB];
      s.played += 1;
      if (outcome.winner === 'B') {
        s.wins += 1;
        s.points += config.winPoints;
      } else {
        s.losses += 1;
        s.points += config.lossPoints;
      }
      s.setsWon += outcome.setsWonB;
      s.setsLost += outcome.setsWonA;
      s.pointsWon += outcome.pointsWonB;
      s.pointsLost += outcome.pointsWonA;
    }
  }

  for (const slotId of slotIds) {
    const s = map[slotId];
    s.setDiff = s.setsWon - s.setsLost;
    s.pointDiff = s.pointsWon - s.pointsLost;
  }

  return map;
}

export function makeTieKey(slotIds: string[]): string {
  return [...slotIds].sort().join('|');
}

function formatSigned(n: number): string {
  return n > 0 ? `+${n}` : `${n}`;
}

interface ResolvedOrderEntry {
  slotId: string;
  ruleCode: RuleCode;
  ruleBadge: string;
  ruleDetail: string;
  needsPlayoff: boolean;
  playoffTieKey?: string;
  playoffCandidates?: string[];
  tieGroupStats?: TeamStandingRow['tieGroupStats'];
}

function resolveTiedGroup(
  tiedSlotIds: string[],
  poolId: string,
  poolMatches: MatchDefinition[],
  overallStats: Record<string, RawSlotStats>,
  config: TieBreakerConfig,
  playoffs: Record<string, PlayoffResult>,
  slotDisplayName: (slotId: string) => string,
  crossGroupMode: boolean
): ResolvedOrderEntry[] {
  if (tiedSlotIds.length <= 1) {
    const slotId = tiedSlotIds[0];
    return [
      {
        slotId,
        ruleCode: 'POINTS',
        ruleBadge: `積分 ${overallStats[slotId].points}`,
        ruleDetail: `依小組積分判定（${overallStats[slotId].wins} 勝 ${overallStats[slotId].losses} 負，積分 ${overallStats[slotId].points} 分）。`,
        needsPlayoff: false,
      },
    ];
  }

  // ===== CASE 1: Exactly 2 teams tied -> Rule 1: Head-to-Head (within same group) =====
  if (tiedSlotIds.length === 2 && !crossGroupMode) {
    const [s1, s2] = tiedSlotIds;
    const h2hMatches = poolMatches.filter((m) => {
      const a = m.sideA.slotId;
      const b = m.sideB.slotId;
      return (a === s1 && b === s2) || (a === s2 && b === s1);
    });

    let winsS1 = 0;
    let winsS2 = 0;
    for (const m of h2hMatches) {
      const outcome = evaluateMatchOutcome(m.scores, m.bestOf);
      if (!outcome.isComplete || !outcome.winner) continue;
      const winnerSlot = outcome.winner === 'A' ? m.sideA.slotId : m.sideB.slotId;
      if (winnerSlot === s1) winsS1 += 1;
      else if (winnerSlot === s2) winsS2 += 1;
    }

    if (winsS1 !== winsS2) {
      const winner = winsS1 > winsS2 ? s1 : s2;
      const loser = winsS1 > winsS2 ? s2 : s1;
      return [
        {
          slotId: winner,
          ruleCode: 'H2H',
          ruleBadge: '規則1：對戰勝出',
          ruleDetail: `兩隊積分相等（${overallStats[winner].points} 分），依規則1「兩隊彼此對戰結果判定」，${slotDisplayName(winner)} 擊敗 ${slotDisplayName(loser)} 排名在前。`,
          needsPlayoff: false,
        },
        {
          slotId: loser,
          ruleCode: 'H2H',
          ruleBadge: '規則1：對戰落敗',
          ruleDetail: `兩隊積分相等（${overallStats[loser].points} 分），依規則1「兩隊彼此對戰結果判定」，對戰負於 ${slotDisplayName(winner)}。`,
          needsPlayoff: false,
        },
      ];
    }
  }

  // ===== CASE 2: 3+ teams tied (or cross-group wildcard comparison) =====
  let evalStats: Record<string, RawSlotStats>;
  let usedAllMatchesFallback: boolean;
  let scopeLabel: string;

  if (crossGroupMode) {
    evalStats = overallStats;
    usedAllMatchesFallback = true;
    scopeLabel = '（跨組擇優比較各隊小組賽成績）';
  } else {
    const subsetStats = computeStatsForSlots(tiedSlotIds, poolMatches, config, true);
    const totalSubsetGames = Object.values(subsetStats).reduce((acc, s) => acc + s.played, 0);
    usedAllMatchesFallback = totalSubsetGames === 0;
    evalStats = usedAllMatchesFallback ? overallStats : subsetStats;
    scopeLabel = usedAllMatchesFallback
      ? '（同分隊伍間無直接對戰，改採全部小組賽成績）'
      : '（僅計算相關同分隊伍彼此對戰）';
  }

  const makeTieGroupStats = (slotId: string): TeamStandingRow['tieGroupStats'] => ({
    tiedSlotIds: [...tiedSlotIds],
    usedAllMatchesFallback,
    setsWon: evalStats[slotId].setsWon,
    setsLost: evalStats[slotId].setsLost,
    setDiff: evalStats[slotId].setDiff,
    pointsWon: evalStats[slotId].pointsWon,
    pointsLost: evalStats[slotId].pointsLost,
    pointDiff: evalStats[slotId].pointDiff,
  });

  // Step 2-1: Group by Set Difference (勝局和 - 負局和)
  const bySetDiff = new Map<number, string[]>();
  for (const slotId of tiedSlotIds) {
    const diff = evalStats[slotId].setDiff;
    const list = bySetDiff.get(diff) ?? [];
    list.push(slotId);
    bySetDiff.set(diff, list);
  }
  const sortedSetDiffs = [...bySetDiff.keys()].sort((a, b) => b - a);

  if (sortedSetDiffs.length > 1) {
    const result: ResolvedOrderEntry[] = [];
    for (const diff of sortedSetDiffs) {
      const bucket = bySetDiff.get(diff)!;
      if (bucket.length === 1) {
        const sid = bucket[0];
        const st = evalStats[sid];
        result.push({
          slotId: sid,
          ruleCode: 'SET_DIFF',
          ruleBadge: `規則2-1：局數差 ${formatSigned(st.setDiff)}`,
          ruleDetail: `同分判定${scopeLabel}：依「勝局和 − 負局和」，${slotDisplayName(sid)} 局數差為 ${st.setsWon} − ${st.setsLost} = ${formatSigned(st.setDiff)}。`,
          needsPlayoff: false,
          tieGroupStats: makeTieGroupStats(sid),
        });
      } else if (bucket.length === 2 && !crossGroupMode && config.recursiveH2HOnPartialSplit) {
        const sub = resolveTiedGroup(
          bucket,
          poolId,
          poolMatches,
          overallStats,
          config,
          playoffs,
          slotDisplayName,
          false
        );
        result.push(
          ...sub.map((item) => ({
            ...item,
            tieGroupStats: item.tieGroupStats ?? makeTieGroupStats(item.slotId),
          }))
        );
      } else {
        result.push(
          ...resolveByPointDiffAndPlayoff(
            bucket,
            poolId,
            evalStats,
            scopeLabel,
            makeTieGroupStats,
            playoffs,
            slotDisplayName
          )
        );
      }
    }
    return result;
  }

  return resolveByPointDiffAndPlayoff(
    tiedSlotIds,
    poolId,
    evalStats,
    scopeLabel,
    makeTieGroupStats,
    playoffs,
    slotDisplayName
  );
}

function resolveByPointDiffAndPlayoff(
  tiedSlotIds: string[],
  poolId: string,
  evalStats: Record<string, RawSlotStats>,
  scopeLabel: string,
  makeTieGroupStats: (slotId: string) => TeamStandingRow['tieGroupStats'],
  playoffs: Record<string, PlayoffResult>,
  slotDisplayName: (slotId: string) => string
): ResolvedOrderEntry[] {
  // Step 2-2: Group by Point Difference (勝分和 - 負分和)
  const byPointDiff = new Map<number, string[]>();
  for (const slotId of tiedSlotIds) {
    const diff = evalStats[slotId].pointDiff;
    const list = byPointDiff.get(diff) ?? [];
    list.push(slotId);
    byPointDiff.set(diff, list);
  }
  const sortedPointDiffs = [...byPointDiff.keys()].sort((a, b) => b - a);

  const result: ResolvedOrderEntry[] = [];
  for (const diff of sortedPointDiffs) {
    const bucket = byPointDiff.get(diff)!;
    if (bucket.length === 1) {
      const sid = bucket[0];
      const st = evalStats[sid];
      result.push({
        slotId: sid,
        ruleCode: 'POINT_DIFF',
        ruleBadge: `規則2-2：得分差 ${formatSigned(st.pointDiff)}`,
        ruleDetail: `局數差相等${scopeLabel}，依「勝分和 − 負分和」判定：${slotDisplayName(sid)} 得分差為 ${st.pointsWon} − ${st.pointsLost} = ${formatSigned(st.pointDiff)}。`,
        needsPlayoff: false,
        tieGroupStats: makeTieGroupStats(sid),
      });
    } else {
      // Step 2-3: Still tied -> 5-Point Playoff!
      const tieKey = makeTieKey(bucket);
      const playoffKey = `${poolId}::${tieKey}`;
      const playoff = playoffs[playoffKey];

      if (
        playoff &&
        playoff.orderedSlotIds.length === bucket.length &&
        bucket.every((id) => playoff.orderedSlotIds.includes(id))
      ) {
        for (let idx = 0; idx < playoff.orderedSlotIds.length; idx++) {
          const sid = playoff.orderedSlotIds[idx];
          result.push({
            slotId: sid,
            ruleCode: 'PLAYOFF_5PT',
            ruleBadge: `規則2-3：5分加賽第${idx + 1}`,
            ruleDetail: `積分、局數差與得分差皆相等，依規則2-3以「5分制加賽」決定排名（加賽名次 #${idx + 1}${playoff.scoreNote ? `，紀錄：${playoff.scoreNote}` : ''}）。`,
            needsPlayoff: false,
            playoffTieKey: tieKey,
            playoffCandidates: [...bucket],
            tieGroupStats: makeTieGroupStats(sid),
          });
        }
      } else {
        const sortedFallback = [...bucket].sort();
        for (const sid of sortedFallback) {
          const st = evalStats[sid];
          result.push({
            slotId: sid,
            ruleCode: 'NEED_PLAYOFF_5PT',
            ruleBadge: '⚠️ 需5分制加賽',
            ruleDetail: `積分、局數差（${formatSigned(st.setDiff)}）與得分差（${formatSigned(st.pointDiff)}）完全相等，依規則須進行「5分制加賽」決定最終排名。`,
            needsPlayoff: true,
            playoffTieKey: tieKey,
            playoffCandidates: sortedFallback,
            tieGroupStats: makeTieGroupStats(sid),
          });
        }
      }
    }
  }

  return result;
}

/**
 * Computes complete standings and tie-breaker explanations for a pool ('O1', 'O2', 'O3', 'S1', 'S2', 'O_WILDCARD', or 'O_PAIRING').
 */
export function computePoolStandings(params: {
  poolId: string;
  division: 'O' | 'S';
  title: string;
  slotIds: string[];
  matches: MatchDefinition[];
  teams: Team[];
  slotAssignments: Record<string, string | null>;
  config: TieBreakerConfig;
  playoffs: Record<string, PlayoffResult>;
  /** Optional custom precomputed stats (used for cross-group wildcard pool) */
  precomputedStats?: Record<string, RawSlotStats>;
  crossGroupMode?: boolean;
  /** Optional override for total/completed counts */
  matchCountOverride?: { total: number; completed: number; isComplete: boolean };
}): PoolStandingsResult {
  const {
    poolId,
    division,
    title,
    slotIds,
    matches,
    teams,
    slotAssignments,
    config,
    playoffs,
    precomputedStats,
    crossGroupMode = false,
    matchCountOverride,
  } = params;

  const teamById = new Map(teams.map((t) => [t.id, t]));
  const poolMatches = matches.filter(
    (m) => m.stage === 'group' && (m.groupLabel === poolId || m.poolId === poolId)
  );

  const totalMatches = matchCountOverride ? matchCountOverride.total : poolMatches.length;
  const completedMatches = matchCountOverride
    ? matchCountOverride.completed
    : poolMatches.filter((m) => evaluateMatchOutcome(m.scores, m.bestOf).isComplete).length;
  const isComplete = matchCountOverride
    ? matchCountOverride.isComplete
    : poolMatches.length > 0 && completedMatches === poolMatches.length;

  const slotDisplayName = (slotId: string): string => {
    const tid = slotAssignments[slotId];
    const team = tid ? teamById.get(tid) : undefined;
    return team ? `${slotId} ${team.name}` : slotId;
  };

  const overallStats =
    precomputedStats ?? computeStatsForSlots(slotIds, poolMatches, config, false);

  if (completedMatches === 0) {
    const rows: TeamStandingRow[] = slotIds.map((slotId, index) => {
      const teamId = slotAssignments[slotId] ?? null;
      const teamName = teamId ? teamById.get(teamId)?.name ?? '未命名' : '（待抽籤）';
      return {
        rank: index + 1,
        slotId,
        teamId,
        teamName,
        played: 0,
        wins: 0,
        losses: 0,
        points: 0,
        setsWon: 0,
        setsLost: 0,
        setDiff: 0,
        pointsWon: 0,
        pointsLost: 0,
        pointDiff: 0,
        ruleCode: 'PENDING',
        ruleBadge: '待賽',
        ruleDetail: '小組賽尚未輸入比分。',
        needsPlayoff: false,
      };
    });

    return {
      poolId,
      division,
      title,
      totalMatches,
      completedMatches: 0,
      isComplete: false,
      rows,
      pendingPlayoffs: [],
    };
  }

  const byPoints = new Map<number, string[]>();
  for (const slotId of slotIds) {
    const pts = overallStats[slotId].points;
    const list = byPoints.get(pts) ?? [];
    list.push(slotId);
    byPoints.set(pts, list);
  }
  const sortedPoints = [...byPoints.keys()].sort((a, b) => b - a);

  const orderedEntries: ResolvedOrderEntry[] = [];
  for (const pts of sortedPoints) {
    const bucket = byPoints.get(pts)!;
    const playedBucket = bucket.filter((id) => overallStats[id].played > 0);
    const unplayedBucket = bucket.filter((id) => overallStats[id].played === 0);

    if (playedBucket.length > 0) {
      orderedEntries.push(
        ...resolveTiedGroup(
          playedBucket,
          poolId,
          poolMatches,
          overallStats,
          config,
          playoffs,
          slotDisplayName,
          crossGroupMode
        )
      );
    }

    for (const sid of unplayedBucket) {
      orderedEntries.push({
        slotId: sid,
        ruleCode: 'PENDING',
        ruleBadge: '尚無出賽紀錄',
        ruleDetail: '此槽位目前尚無已完賽之小組賽紀錄。',
        needsPlayoff: false,
      });
    }
  }

  const pendingPlayoffsMap = new Map<
    string,
    { poolId: string; tieKey: string; slotIds: string[]; rankRange: [number, number] }
  >();

  const rows: TeamStandingRow[] = orderedEntries.map((entry, idx) => {
    const rank = idx + 1;
    const st = overallStats[entry.slotId];
    const teamId = slotAssignments[entry.slotId] ?? null;
    const teamName = teamId ? teamById.get(teamId)?.name ?? '未命名' : '（待抽籤）';

    if (entry.needsPlayoff && entry.playoffTieKey && entry.playoffCandidates) {
      const existing = pendingPlayoffsMap.get(entry.playoffTieKey);
      if (existing) {
        existing.rankRange[1] = Math.max(existing.rankRange[1], rank);
      } else {
        pendingPlayoffsMap.set(entry.playoffTieKey, {
          poolId,
          tieKey: entry.playoffTieKey,
          slotIds: entry.playoffCandidates,
          rankRange: [rank, rank],
        });
      }
    }

    return {
      rank,
      slotId: entry.slotId,
      teamId,
      teamName,
      played: st.played,
      wins: st.wins,
      losses: st.losses,
      points: st.points,
      setsWon: st.setsWon,
      setsLost: st.setsLost,
      setDiff: st.setDiff,
      pointsWon: st.pointsWon,
      pointsLost: st.pointsLost,
      pointDiff: st.pointDiff,
      tieGroupStats: entry.tieGroupStats,
      ruleCode: entry.ruleCode,
      ruleBadge: entry.ruleBadge,
      ruleDetail: entry.ruleDetail,
      needsPlayoff: entry.needsPlayoff,
      playoffTieKey: entry.playoffTieKey,
      playoffCandidates: entry.playoffCandidates,
    };
  });

  return {
    poolId,
    division,
    title,
    totalMatches,
    completedMatches,
    isComplete,
    rows,
    pendingPlayoffs: [...pendingPlayoffsMap.values()],
  };
}
