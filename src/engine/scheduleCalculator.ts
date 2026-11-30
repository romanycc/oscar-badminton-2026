import { CourtId, ResolvedMatch, TournamentData } from '../types/tournament';
import { ResolvedTournament } from './bracketResolver';

export interface TeamScheduleItem {
  matchId: string;
  title: string;
  groupLabel: string;
  court: CourtId;
  timeRange: string;
  startOffsetMin: number;
  status: 'confirmed' | 'conditional' | 'completed';
  conditionNote?: string;
  opponentName: string;
  scoreText?: string;
  resultBadge?: '勝' | '負' | null;
  bestOfLabel: string;
}

export function formatClockTime(startTime: string, offsetMin: number): string {
  const [hStr, mStr] = startTime.split(':');
  const baseH = parseInt(hStr ?? '9', 10);
  const baseM = parseInt(mStr ?? '0', 10);
  const total =
    (Number.isNaN(baseH) ? 9 : baseH) * 60 + (Number.isNaN(baseM) ? 0 : baseM) + offsetMin;
  const hh = Math.floor(total / 60) % 24;
  const mm = total % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function formatTimeRange(
  startTime: string,
  startOffsetMin: number,
  durationMin: number
): string {
  return `${formatClockTime(startTime, startOffsetMin)}–${formatClockTime(
    startTime,
    startOffsetMin + durationMin
  )}`;
}

function formatScores(rm: ResolvedMatch): string | undefined {
  const valid = rm.match.scores.filter(
    (s) => typeof s.a === 'number' && typeof s.b === 'number'
  );
  if (valid.length === 0) return undefined;
  return valid.map((s) => `${s.a}-${s.b}`).join(' / ');
}

export function buildScheduleForSlot(
  slotId: string,
  data: TournamentData,
  resolved: ResolvedTournament
): TeamScheduleItem[] {
  const slot = data.slots.find((s) => s.id === slotId);
  if (!slot) return [];

  const items: TeamScheduleItem[] = [];
  const ownPoolId = slot.blockLabel; // 'O1' | 'O2' | 'S1' | 'S2' | 'S3'
  const ownPool = resolved.standingsByPool[ownPoolId];
  const wildcardPool = resolved.standingsByPool['S_WILDCARD'];
  const pairingPool = resolved.standingsByPool['S_PAIRING'];

  for (const rm of resolved.resolvedMatches) {
    const m = rm.match;
    if (m.division !== slot.division || m.stage === 'third_place') continue;

    const isSideA = rm.sideA.slotId === slotId;
    const isSideB = rm.sideB.slotId === slotId;
    const timeRange = formatTimeRange(data.startTime, m.startOffsetMin, m.durationMin);
    const bestOfLabel = m.bestOf === 3 ? `BO3 (${m.targetPoints}分)` : `單局 (${m.targetPoints}分)`;

    if (isSideA || isSideB) {
      const opponent = isSideA ? rm.sideB.displayName : rm.sideA.displayName;
      let resultBadge: '勝' | '負' | null = null;
      if (rm.isComplete && rm.winner) {
        const won = (isSideA && rm.winner === 'A') || (isSideB && rm.winner === 'B');
        resultBadge = won ? '勝' : '負';
      }
      items.push({
        matchId: m.id,
        title: m.title,
        groupLabel: m.groupLabel,
        court: m.court,
        timeRange,
        startOffsetMin: m.startOffsetMin,
        status: rm.isComplete ? 'completed' : 'confirmed',
        opponentName: opponent,
        scoreText: formatScores(rm),
        resultBadge,
        bestOfLabel,
      });
      continue;
    }

    // Conditional upcoming semifinal
    if (m.stage === 'semifinal') {
      const matchesRef = (side: ResolvedMatch['sideA']) => {
        if (side.isResolved || side.ref.type !== 'standing') return false;
        if (side.ref.poolId === ownPoolId) {
          return !ownPool || !ownPool.isComplete || ownPool.pendingPlayoffs.length > 0;
        }
        if (
          (side.ref.poolId === 'S_WILDCARD' ||
            side.ref.poolId === 'S_SEEDS' ||
            side.ref.poolId === 'S_PAIRING') &&
          slot.division === 'S'
        ) {
          return (
            !pairingPool ||
            !pairingPool.isComplete ||
            pairingPool.pendingPlayoffs.length > 0 ||
            !wildcardPool ||
            !wildcardPool.isComplete
          );
        }
        return false;
      };

      const couldBeA = matchesRef(rm.sideA);
      const couldBeB = matchesRef(rm.sideB);

      if (couldBeA || couldBeB) {
        const rankLabel = couldBeA ? m.sideA.label : m.sideB.label;
        const otherLabel = couldBeA ? rm.sideB.displayName : rm.sideA.displayName;
        items.push({
          matchId: m.id,
          title: m.title,
          groupLabel: m.groupLabel,
          court: m.court,
          timeRange,
          startOffsetMin: m.startOffsetMin,
          status: 'conditional',
          conditionNote: `若取得 ${rankLabel}`,
          opponentName: otherLabel,
          bestOfLabel,
        });
      }
    } else if (m.stage === 'final') {
      const sfIds = [m.sideA.matchId, m.sideB.matchId].filter(Boolean) as string[];
      const inFeederConfirmed = sfIds.some((sfId) => {
        const sf = resolved.matchesById[sfId];
        return sf && !sf.isComplete && (sf.sideA.slotId === slotId || sf.sideB.slotId === slotId);
      });
      const poolStillOpen =
        !ownPool || !ownPool.isComplete || (slot.division === 'S' && (!wildcardPool || !wildcardPool.isComplete));

      if ((inFeederConfirmed || poolStillOpen) && (!rm.sideA.isResolved || !rm.sideB.isResolved)) {
        items.push({
          matchId: m.id,
          title: m.title,
          groupLabel: m.groupLabel,
          court: m.court,
          timeRange,
          startOffsetMin: m.startOffsetMin,
          status: 'conditional',
          conditionNote: '若於四強賽獲勝晉級',
          opponentName: '另一場四強賽勝者',
          bestOfLabel,
        });
      }
    }
  }

  return items.sort((a, b) => a.startOffsetMin - b.startOffsetMin);
}
