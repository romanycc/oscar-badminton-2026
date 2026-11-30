import {
  ParticipantRef,
  PoolStandingsResult,
  ResolvedMatch,
  ResolvedSide,
  TournamentData,
} from '../types/tournament';
import { computePoolStandings, evaluateMatchOutcome } from './tiebreaker';

export interface ResolvedTournament {
  standingsByPool: Record<string, PoolStandingsResult>;
  matchesById: Record<string, ResolvedMatch>;
  resolvedMatches: ResolvedMatch[];
}

const POOL_META: Record<string, { division: 'O' | 'S'; title: string }> = {
  O1: { division: 'O', title: 'O1 小組積分榜' },
  O2: { division: 'O', title: 'O2 小組積分榜' },
  S_ALL: { division: 'S', title: 'S組 綜合積分榜（取前四強）' },
};

export function resolveTournament(data: TournamentData): ResolvedTournament {
  const teamById = new Map(data.teams.map((t) => [t.id, t]));

  // 1. Compute standings for each pool
  const poolSlotMap: Record<string, string[]> = { O1: [], O2: [], S_ALL: [] };
  for (const slot of data.slots) {
    if (!poolSlotMap[slot.poolId]) poolSlotMap[slot.poolId] = [];
    poolSlotMap[slot.poolId].push(slot.id);
  }

  const standingsByPool: Record<string, PoolStandingsResult> = {};
  for (const [poolId, slotIds] of Object.entries(poolSlotMap)) {
    const meta = POOL_META[poolId] ?? { division: 'S', title: poolId };
    standingsByPool[poolId] = computePoolStandings({
      poolId,
      division: meta.division,
      title: meta.title,
      slotIds,
      matches: data.matches,
      teams: data.teams,
      slotAssignments: data.slotAssignments,
      config: data.config,
      playoffs: data.playoffs,
    });
  }

  // 2. Resolve matches in dependency order: group -> semifinal -> final & third_place
  const stageOrder = { group: 0, semifinal: 1, final: 2, third_place: 2 };
  const orderedMatches = [...data.matches].sort(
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
            : `於 ${src.match.title} 局數 ${scoreSummary} 進入季軍賽。`,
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

  const resolvedMatches = data.matches.map((m) => matchesById[m.id]);

  return {
    standingsByPool,
    matchesById,
    resolvedMatches,
  };
}
