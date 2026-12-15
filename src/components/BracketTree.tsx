import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  Award,
  Edit3,
  GripVertical,
  Trophy,
  X,
} from 'lucide-react';
import {
  Division,
  PoolStandingsResult,
  ResolvedMatch,
  SlotDefinition,
  TournamentData,
} from '../types/tournament';
import { ResolvedTournament } from '../engine/bracketResolver';
import { formatTimeRange } from '../engine/scheduleCalculator';
import { RuleBadge } from './RuleBadge';

interface BracketTreeProps {
  division: Division;
  data: TournamentData;
  resolved: ResolvedTournament;
  isAdmin: boolean;
  isDark: boolean;
  selectedSlotId: string | null;
  pickedTeamId: string | null;
  onSelectSlot: (slotId: string) => void;
  onAssignTeamToSlot: (teamId: string, targetSlotId: string) => void;
  onSwapSlots: (fromSlotId: string, toSlotId: string) => void;
  onClearSlot: (slotId: string) => void;
  onOpenScoreModal: (matchId: string) => void;
  onOpenPlayoffModal: (target: { poolId: string; tieKey: string; slotIds: string[] }) => void;
}

const O_BLOCKS = ['O1', 'O2', 'O3'] as const;
const S_BLOCKS = ['S1', 'S2'] as const;

interface TreeConnectorGeometry {
  key: string;
  width: number;
  height: number;
  paths: { d: string; accent?: boolean }[];
  dots: { x: number; y: number; accent?: boolean }[];
}

function getQualifyTargetLabel(poolId: string, rank: number): string | null {
  if (poolId === 'S1') {
    if (rank === 1) return '→ 四強 #1';
    if (rank === 2) return '→ 四強 #2';
  }
  if (poolId === 'S2') {
    if (rank === 1) return '→ 四強 #2';
    if (rank === 2) return '→ 四強 #1';
  }
  if (poolId === 'O1' && rank === 1) return '直接晉級四強';
  if (poolId === 'O2' && rank === 1) return '直接晉級四強';
  if (poolId === 'O3' && rank === 1) return '直接晉級四強';
  if (poolId === 'O_WILDCARD' && rank === 1) return '剩餘6組晉級四強';
  return null;
}

export const BracketTree: React.FC<BracketTreeProps> = ({
  division,
  data,
  resolved,
  isAdmin,
  isDark,
  selectedSlotId,
  pickedTeamId,
  onSelectSlot,
  onAssignTeamToSlot,
  onSwapSlots,
  onClearSlot,
  onOpenScoreModal,
  onOpenPlayoffModal,
}) => {
  const [dragOverSlot, setDragOverSlot] = useState<string | null>(null);
  const [mobileStage, setMobileStage] = useState<'all' | 'group' | 'knockout'>('all');
  const [connectors, setConnectors] = useState<TreeConnectorGeometry>({
    key: '',
    width: 0,
    height: 0,
    paths: [],
    dots: [],
  });

  const desktopGridRef = useRef<HTMLDivElement | null>(null);
  const blockCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const sf1Ref = useRef<HTMLDivElement | null>(null);
  const sf2Ref = useRef<HTMLDivElement | null>(null);
  const finalRef = useRef<HTMLDivElement | null>(null);
  const podiumRef = useRef<HTMLDivElement | null>(null);

  const teamById = new Map(data.teams.map((t) => [t.id, t]));

  const divSlots = data.slots.filter((s) => s.division === division);
  const blockLabels = division === 'O' ? O_BLOCKS : S_BLOCKS;

  const sf1 = resolved.matchesById[division === 'O' ? 'O-SF1' : 'S-SF1'];
  const sf2 = resolved.matchesById[division === 'O' ? 'O-SF2' : 'S-SF2'];
  const finalMatch = resolved.matchesById[division === 'O' ? 'O-FINAL' : 'S-FINAL'];

  const measureConnectors = useCallback(() => {
    const container = desktopGridRef.current;
    if (!container || container.offsetWidth === 0) return;

    const cRect = container.getBoundingClientRect();
    const rel = (el: HTMLElement | null) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        left: Math.round(r.left - cRect.left),
        right: Math.round(r.right - cRect.left),
        midY: Math.round(r.top - cRect.top + r.height / 2),
      };
    };

    const labels = division === 'O' ? O_BLOCKS : S_BLOCKS;
    const blockBoxes = labels
      .map((lbl) => rel(blockCardRefs.current[lbl] ?? null))
      .filter(Boolean) as { left: number; right: number; midY: number }[];
    const sf1Box = rel(sf1Ref.current);
    const sf2Box = rel(sf2Ref.current);
    const finalBox = rel(finalRef.current);
    const podiumBox = rel(podiumRef.current);

    const paths: { d: string; accent?: boolean }[] = [];
    const dots: { x: number; y: number; accent?: boolean }[] = [];

    if (blockBoxes.length > 0 && sf1Box && sf2Box) {
      const startX = blockBoxes[0].right;
      const endX = sf1Box.left;
      const midX = Math.round((startX + endX) / 2);

      const allYs = [...blockBoxes.map((b) => b.midY), sf1Box.midY, sf2Box.midY];
      const minY = Math.min(...allYs);
      const maxY = Math.max(...allYs);

      for (const b of blockBoxes) {
        paths.push({ d: `M ${startX} ${b.midY} H ${midX}` });
        dots.push({ x: startX, y: b.midY });
      }
      paths.push({ d: `M ${midX} ${minY} V ${maxY}` });
      paths.push({ d: `M ${midX} ${sf1Box.midY} H ${endX}` });
      paths.push({ d: `M ${midX} ${sf2Box.midY} H ${endX}` });
      dots.push({ x: endX, y: sf1Box.midY });
      dots.push({ x: endX, y: sf2Box.midY });
    }

    if (sf1Box && sf2Box && finalBox) {
      const startX = sf1Box.right;
      const endX = finalBox.left;
      const midX = Math.round((startX + endX) / 2);
      const minY = Math.min(sf1Box.midY, sf2Box.midY, finalBox.midY);
      const maxY = Math.max(sf1Box.midY, sf2Box.midY, finalBox.midY);

      paths.push({ d: `M ${startX} ${sf1Box.midY} H ${midX}` });
      paths.push({ d: `M ${startX} ${sf2Box.midY} H ${midX}` });
      paths.push({ d: `M ${midX} ${minY} V ${maxY}` });
      paths.push({ d: `M ${midX} ${finalBox.midY} H ${endX}` });
      dots.push({ x: startX, y: sf1Box.midY });
      dots.push({ x: startX, y: sf2Box.midY });
      dots.push({ x: endX, y: finalBox.midY });
    }

    if (finalBox && podiumBox) {
      const startX = finalBox.right;
      const endX = podiumBox.left;
      const midX = Math.round((startX + endX) / 2);
      paths.push({
        d: `M ${startX} ${finalBox.midY} H ${midX} V ${podiumBox.midY} H ${endX}`,
        accent: true,
      });
      dots.push({ x: startX, y: finalBox.midY, accent: true });
      dots.push({ x: endX, y: podiumBox.midY, accent: true });
    }

    const width = Math.round(cRect.width);
    const height = Math.round(cRect.height);
    const key = `${width}x${height}|${paths.map((p) => p.d).join(';')}`;

    setConnectors((prev) =>
      prev.key === key ? prev : { key, width, height, paths, dots }
    );
  }, [division]);

  useLayoutEffect(() => {
    let rafId = requestAnimationFrame(measureConnectors);
    const container = desktopGridRef.current;
    const onResize = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(measureConnectors);
    };

    let ro: ResizeObserver | null = null;
    if (container && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(onResize);
      ro.observe(container);
    }
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, [measureConnectors, isAdmin, data]);

  const isHighlightedMatch = (rm: ResolvedMatch): boolean => {
    if (!selectedSlotId) return false;
    return rm.sideA.slotId === selectedSlotId || rm.sideB.slotId === selectedSlotId;
  };

  const handleDropOnSlot = (e: React.DragEvent, targetSlot: SlotDefinition) => {
    e.preventDefault();
    setDragOverSlot(null);
    if (!isAdmin) return;
    const raw = e.dataTransfer.getData('application/json') || e.dataTransfer.getData('text/plain');
    if (!raw) return;
    try {
      const payload = JSON.parse(raw) as {
        kind: 'team' | 'slot';
        teamId?: string;
        fromSlotId?: string;
        division?: Division;
      };
      if (payload.division && payload.division !== targetSlot.division) return;
      if (payload.kind === 'team' && payload.teamId) {
        onAssignTeamToSlot(payload.teamId, targetSlot.id);
      } else if (
        payload.kind === 'slot' &&
        payload.fromSlotId &&
        payload.fromSlotId !== targetSlot.id
      ) {
        onSwapSlots(payload.fromSlotId, targetSlot.id);
      }
    } catch {
      // ignore
    }
  };

  const renderAdminSlotDropzone = (slot: SlotDefinition) => {
    const tid = data.slotAssignments[slot.id];
    const team = tid ? teamById.get(tid) : undefined;
    const isDragOver = dragOverSlot === slot.id;
    const pickedTeam = pickedTeamId ? teamById.get(pickedTeamId) : undefined;
    const canClickAssign = isAdmin && pickedTeam && pickedTeam.division === slot.division;

    return (
      <div
        key={slot.id}
        draggable={Boolean(team)}
        onDragStart={(e) => {
          if (!team) return;
          e.dataTransfer.setData(
            'application/json',
            JSON.stringify({ kind: 'slot', fromSlotId: slot.id, division: slot.division })
          );
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (dragOverSlot !== slot.id) setDragOverSlot(slot.id);
        }}
        onDragLeave={() => {
          if (dragOverSlot === slot.id) setDragOverSlot(null);
        }}
        onDrop={(e) => handleDropOnSlot(e, slot)}
        onClick={() => {
          if (canClickAssign && pickedTeamId) {
            onAssignTeamToSlot(pickedTeamId, slot.id);
          } else {
            onSelectSlot(slot.id);
          }
        }}
        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 min-h-[44px] transition cursor-pointer ${isDragOver
          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/20 ring-2 ring-emerald-400/40'
          : canClickAssign
            ? 'border-dashed border-emerald-500 bg-emerald-50/70 dark:bg-emerald-500/10 hover:bg-emerald-100/70 dark:hover:bg-emerald-500/20'
            : team
              ? 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F17] hover:border-slate-400 dark:hover:border-white/25'
              : 'border-dashed border-slate-300 dark:border-white/20 bg-slate-50 dark:bg-[#0B0F17]/60 hover:border-slate-400 dark:hover:border-white/35'
          }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {team && <GripVertical className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500 cursor-grab" />}
          <span
            className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-extrabold ${division === 'O'
              ? 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300'
              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
              }`}
          >
            {slot.id}
          </span>
          <span
            className={`truncate text-[15px] font-semibold ${team ? 'text-slate-900 dark:text-white' : 'text-slate-400 dark:text-slate-500 italic'
              }`}
          >
            {team ? team.name : '拖曳或點擊填入'}
          </span>
        </div>

        {team && (
          <button
            type="button"
            title="移回待抽籤池"
            onClick={(e) => {
              e.stopPropagation();
              onClearSlot(slot.id);
            }}
            className="rounded-lg p-1 text-slate-400 dark:text-slate-500 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-300"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    );
  };

  const renderGroupMatchRow = (rm: ResolvedMatch) => {
    const m = rm.match;
    const highlighted = isHighlightedMatch(rm);
    const dimmed = Boolean(selectedSlotId) && !highlighted;
    const score = m.scores[0];
    const hasScore = score && typeof score.a === 'number' && typeof score.b === 'number';

    const nameA = rm.sideA.isResolved ? teamById.get(rm.sideA.teamId!)?.name : null;
    const nameB = rm.sideB.isResolved ? teamById.get(rm.sideB.teamId!)?.name : null;

    return (
      <div
        key={m.id}
        onClick={() => onOpenScoreModal(m.id)}
        className={`flex items-center justify-between gap-3 px-4 py-3 transition cursor-pointer ${highlighted
          ? 'bg-sky-50 dark:bg-sky-500/15'
          : dimmed
            ? 'opacity-45 hover:opacity-80'
            : 'hover:bg-slate-50 dark:hover:bg-white/[0.04]'
          }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[15px] leading-snug">
            <span
              className={
                rm.winner === 'A'
                  ? 'text-emerald-700 dark:text-emerald-300 font-extrabold'
                  : 'text-slate-900 dark:text-slate-100 font-semibold'
              }
            >
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 mr-1">
                {rm.sideA.ref.slotId}
              </span>
              {nameA ?? ''}
            </span>
            <span className="text-xs font-bold text-slate-400 dark:text-slate-500">vs</span>
            <span
              className={
                rm.winner === 'B'
                  ? 'text-emerald-700 dark:text-emerald-300 font-extrabold'
                  : 'text-slate-900 dark:text-slate-100 font-semibold'
              }
            >
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 mr-1">
                {rm.sideB.ref.slotId}
              </span>
              {nameB ?? ''}
            </span>
          </div>
        </div>

        <div className="shrink-0">
          {hasScore ? (
            <span className="inline-block rounded-xl bg-slate-100 dark:bg-[#0B0F17] border border-slate-200 dark:border-white/15 px-3 py-1 font-mono text-base font-black text-slate-900 dark:text-white">
              {m.scores
                .filter((s) => typeof s.a === 'number' && typeof s.b === 'number')
                .map((s) => `${s.a}:${s.b}`)
                .join(' / ')}
            </span>
          ) : isAdmin ? (
            <span className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0F17] px-2.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              <Edit3 className="h-3.5 w-3.5" />
              計分
            </span>
          ) : (
            <span className="font-mono text-sm text-slate-300 dark:text-slate-600">—</span>
          )}
        </div>
      </div>
    );
  };

  const wildcardPool = resolved.standingsByPool['O_WILDCARD'];
  const wildcardWinnerRow =
    wildcardPool?.isComplete && !wildcardPool.rows[0]?.needsPlayoff
      ? wildcardPool.rows[0] ?? null
      : null;
  const wildcardWinnerSlotId = wildcardWinnerRow?.slotId ?? null;

  const pairingPool = resolved.standingsByPool['O_PAIRING'];
  const getOSeedTag = (slotId: string, isWildcard: boolean): string => {
    if (pairingPool?.isComplete) {
      const pairRow = pairingPool.rows.find((r) => r.slotId === slotId);
      if (pairRow) {
        if (pairRow.rank === 1) return '雙晉級組第 1 → 四強 #1';
        if (pairRow.rank === 2) return '他組積分較低者 → 四強 #1';
        if (pairRow.rank === 3) return '外卡 → 四強 #2';
        if (pairRow.rank === 4) return '他組積分較高者 → 四強 #2';
      }
    }
    return isWildcard ? '剩餘6組晉級四強' : '直接晉級四強';
  };

  const renderClearStandings = (
    pool: PoolStandingsResult,
    qualifyCount: number,
    cutoffText?: string
  ) => {
    const rowsToShow = pool.rows;

    return (
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131A26] overflow-hidden shadow-sm dark:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02]">
          <div>
            <div className="text-base font-extrabold text-slate-900 dark:text-white">
              {pool.title}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              已完賽 {pool.completedMatches} / {pool.totalMatches} 場・取前 {qualifyCount}{' '}
              名晉級四強
            </div>
          </div>

          {pool.pendingPlayoffs.length > 0 && isAdmin && (
            <button
              type="button"
              onClick={() => onOpenPlayoffModal(pool.pendingPlayoffs[0])}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 dark:bg-rose-500 px-3 py-2 text-xs font-extrabold text-white hover:bg-rose-700 dark:hover:bg-rose-400 animate-pulse"
            >
              <AlertTriangle className="h-4 w-4" />
              登錄 5 分制加賽
            </button>
          )}
        </div>

        <div className="grid grid-cols-[40px_1fr_54px_46px_54px] items-center gap-1 px-3.5 py-2 border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0F17]/60 text-xs font-bold text-slate-500 dark:text-slate-400">
          <span className="text-center">名次</span>
          <span>組別 / 選手</span>
          <span className="text-center">勝-負</span>
          <span className="text-center">積分</span>
          <span className="text-center">得分差</span>
        </div>

        <div>
          {rowsToShow.map((row, idx) => {
            const isWildcardWinner =
              pool.division === 'O' && wildcardWinnerSlotId === row.slotId;
            const isDirectQualifier = row.rank <= qualifyCount && pool.completedMatches > 0;
            const qualifies = isDirectQualifier || isWildcardWinner;
            const isSel = selectedSlotId === row.slotId;
            const targetTag =
              pool.division === 'O'
                ? qualifies
                  ? getOSeedTag(row.slotId, isWildcardWinner)
                  : null
                : isDirectQualifier
                  ? getQualifyTargetLabel(pool.poolId, row.rank)
                  : null;
            const showCutoffAfter =
              idx === qualifyCount - 1 && idx < rowsToShow.length - 1;
            const hasRuleBadge = row.ruleCode !== 'PENDING';
            const displayTeamName = row.teamId ? row.teamName : '';

            return (
              <React.Fragment key={row.slotId}>
                <div
                  onClick={() => onSelectSlot(row.slotId)}
                  className={`px-3.5 py-3 border-b border-slate-100 dark:border-white/[0.06] last:border-b-0 cursor-pointer transition ${isSel
                    ? 'bg-sky-50 dark:bg-sky-500/15'
                    : isWildcardWinner
                      ? 'bg-rose-50/60 dark:bg-rose-500/[0.08] hover:bg-rose-50 dark:hover:bg-rose-500/[0.12]'
                      : qualifies
                        ? 'bg-slate-50/60 dark:bg-white/[0.03] hover:bg-slate-100/70 dark:hover:bg-white/[0.06]'
                        : 'hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                    }`}
                >
                  <div className="grid grid-cols-[40px_1fr_54px_46px_54px] items-center gap-1">
                    <div className="flex justify-center">
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-black ${isWildcardWinner
                          ? 'bg-rose-500 text-white shadow-[0_0_12px_rgba(244,63,94,0.65)] ring-2 ring-rose-400/50'
                          : isDirectQualifier
                            ? 'bg-emerald-500 text-white dark:text-slate-950 shadow-[0_0_10px_rgba(16,185,129,0.55)] ring-2 ring-emerald-400/40'
                            : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-400'
                          }`}
                      >
                        {row.rank}
                      </span>
                    </div>

                    <div className="min-w-0 pr-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-extrabold text-slate-500 dark:text-slate-400 shrink-0">
                          {row.slotId}
                        </span>
                        {displayTeamName && (
                          <span className="truncate text-[15px] font-bold text-slate-900 dark:text-white">
                            {displayTeamName}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-center font-mono text-sm font-semibold text-slate-700 dark:text-slate-300">
                      {row.wins}-{row.losses}
                    </div>

                    <div className="text-center font-mono text-base font-black text-slate-900 dark:text-white">
                      {row.points}
                    </div>

                    <div
                      className={`text-center font-mono text-sm font-bold ${row.pointDiff > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : row.pointDiff < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-500 dark:text-slate-400'
                        }`}
                    >
                      {row.pointDiff > 0 ? `+${row.pointDiff}` : row.pointDiff}
                    </div>
                  </div>

                  {(hasRuleBadge || targetTag || row.setDiff !== 0) && (
                    <div className="mt-2 pl-[44px] flex flex-wrap items-center gap-2">
                      {hasRuleBadge && (
                        <RuleBadge
                          ruleCode={row.ruleCode}
                          ruleBadge={row.ruleBadge}
                          ruleDetail={row.ruleDetail}
                          standingRow={row}
                          compact
                          onClickPlayoff={
                            row.needsPlayoff && row.playoffTieKey && row.playoffCandidates && isAdmin
                              ? () =>
                                onOpenPlayoffModal({
                                  poolId: pool.poolId,
                                  tieKey: row.playoffTieKey!,
                                  slotIds: row.playoffCandidates!,
                                })
                              : undefined
                          }
                        />
                      )}
                      {targetTag && (
                        <span className="rounded-md bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/15 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                          晉級 {targetTag}
                        </span>
                      )}
                      {row.setDiff !== 0 && (
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          局差 {row.setDiff > 0 ? `+${row.setDiff}` : row.setDiff}
                        </span>
                      )}
                      {isWildcardWinner && wildcardWinnerRow && (
                        <div className="w-full text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
                          外卡晉級理由：{wildcardWinnerRow.ruleBadge}（{wildcardWinnerRow.ruleDetail}）
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {showCutoffAfter && (
                  <div className="flex items-center gap-2 px-3.5 py-1.5 bg-slate-100/80 dark:bg-white/[0.03] border-y border-dashed border-slate-300 dark:border-white/20">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                      {cutoffText ?? `▲ 以上前 ${qualifyCount} 名晉級四強`}
                    </span>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    );
  };

  const renderKnockoutCard = (
    rm: ResolvedMatch,
    accent: 'semi' | 'final',
    cardRef?: React.RefObject<HTMLDivElement>
  ) => {
    const m = rm.match;
    const highlighted = isHighlightedMatch(rm);
    const dimmed = Boolean(selectedSlotId) && !highlighted;

    const cardFrame =
      accent === 'final'
        ? 'border-amber-300 dark:border-amber-400/35 bg-white dark:bg-[#131A26]'
        : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#131A26]';

    const renderSide = (side: ResolvedMatch['sideA'], isWinner: boolean, setsWon: number) => {
      const showRuleBadge = side.ruleCode !== 'PENDING';
      const primaryText = side.isResolved
        ? side.displayName
        : side.needsPlayoff
          ? `${side.ref.label}（需5分制加賽）`
          : side.ref.label;

      return (
        <div
          onClick={(e) => {
            if (side.slotId) {
              e.stopPropagation();
              onSelectSlot(side.slotId);
            }
          }}
          className={`rounded-xl border px-3.5 py-3 transition ${isWinner
            ? 'border-emerald-300 dark:border-emerald-400/40 bg-emerald-50/70 dark:bg-emerald-500/10'
            : selectedSlotId && side.slotId === selectedSlotId
              ? 'border-sky-400 bg-sky-50 dark:bg-sky-500/15'
              : 'border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0B0F17]'
            }`}
        >
          <div className="flex items-center justify-between gap-2.5">
            <div className="min-w-0">
              {side.isResolved && (
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    {side.ref.label}
                  </span>
                  {isWinner && (
                    <span className="rounded bg-emerald-600 dark:bg-emerald-500 px-1.5 py-0.2 text-[11px] font-black text-white dark:text-slate-950">
                      勝出
                    </span>
                  )}
                </div>
              )}
              <div
                className={`text-base font-extrabold break-words ${side.isResolved
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-700 dark:text-slate-300 font-bold'
                  }`}
              >
                {primaryText}
              </div>
            </div>

            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-mono text-xl font-black ${isWinner
                ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950'
                : 'bg-white dark:bg-[#1A2332] text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-white/10'
                }`}
            >
              {rm.isComplete || setsWon > 0 ? setsWon : '-'}
            </div>
          </div>

          {showRuleBadge && (
            <div className="mt-2">
              <RuleBadge
                ruleCode={side.ruleCode}
                ruleBadge={side.ruleBadge}
                ruleDetail={side.ruleDetail}
                standingRow={side.standingRow}
                compact
                onClickPlayoff={
                  side.needsPlayoff &&
                    side.standingRow?.playoffTieKey &&
                    side.standingRow?.playoffCandidates &&
                    side.ref.poolId &&
                    isAdmin
                    ? () =>
                      onOpenPlayoffModal({
                        poolId: side.ref.poolId!,
                        tieKey: side.standingRow!.playoffTieKey!,
                        slotIds: side.standingRow!.playoffCandidates!,
                      })
                    : undefined
                }
              />
            </div>
          )}
        </div>
      );
    };

    const shortTitle = m.title.replace(/\s*\(BO3・\d+分\)/, '');

    return (
      <div
        ref={cardRef}
        onClick={() => onOpenScoreModal(m.id)}
        className={`rounded-2xl border p-4 transition cursor-pointer shadow-sm dark:shadow-none ${cardFrame} ${highlighted
          ? 'ring-2 ring-sky-400'
          : dimmed
            ? 'opacity-45'
            : 'hover:border-slate-300 dark:hover:border-white/25'
          }`}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1.5 min-w-0">
            {accent === 'final' && <Trophy className="h-4 w-4 text-amber-500 dark:text-amber-400 shrink-0" />}
            <span className="text-[15px] font-extrabold text-slate-900 dark:text-white truncate">
              {shortTitle}
            </span>
          </div>
          <span className="shrink-0 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
            場地 {m.court} · {formatTimeRange(data.startTime, m.startOffsetMin, m.durationMin)}
          </span>
        </div>

        <div className="space-y-2.5">
          {renderSide(rm.sideA, rm.winner === 'A', rm.setsWonA)}
          {renderSide(rm.sideB, rm.winner === 'B', rm.setsWonB)}
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          {[0, 1, 2].map((gIdx) => {
            const set = m.scores[gIdx];
            const hasVal = set && typeof set.a === 'number' && typeof set.b === 'number';
            const skipped = gIdx === 2 && rm.game3NotNeeded;

            return (
              <div
                key={gIdx}
                className={`rounded-xl border px-2 py-2 text-center text-xs ${skipped
                  ? 'border-dashed border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-[#0B0F17]/50 text-slate-400 dark:text-slate-500'
                  : hasVal
                    ? 'border-slate-300 dark:border-white/15 bg-slate-900 dark:bg-[#1A2332] text-white'
                    : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0F17] text-slate-500 dark:text-slate-400'
                  }`}
              >
                <div className="text-[11px] opacity-80">G{gIdx + 1}</div>
                <div className="mt-0.5 font-mono text-sm font-extrabold">
                  {skipped ? '無須進行' : hasVal ? `${set.a}-${set.b}` : '—'}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const champion =
    finalMatch.isComplete && finalMatch.winner
      ? finalMatch.winner === 'A'
        ? finalMatch.sideA
        : finalMatch.sideB
      : null;
  const runnerUp =
    finalMatch.isComplete && finalMatch.winner
      ? finalMatch.winner === 'A'
        ? finalMatch.sideB
        : finalMatch.sideA
      : null;

  const renderGroupStage = (attachDesktopRefs: boolean) => (
    <div className="space-y-4">
      <div className="flex items-center justify-between h-6">
        <h3 className="text-sm font-extrabold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
          STEP 1 · 小組積分賽（15分）
        </h3>
        {isAdmin && <span className="text-xs text-slate-400 dark:text-slate-500">點擊場次輸入比分</span>}
      </div>

      {blockLabels.map((blockLabel) => {
        const blockSlots = divSlots.filter((s) => s.blockLabel === blockLabel);
        const blockMatches = resolved.resolvedMatches
          .filter((rm) => rm.match.stage === 'group' && rm.match.groupLabel === blockLabel)
          .sort((a, b) => a.match.startOffsetMin - b.match.startOffsetMin);
        const courts = Array.from(new Set(blockMatches.map((rm) => rm.match.court))).join('/');
        const minStart = blockMatches[0]?.match.startOffsetMin ?? 0;
        const maxEnd = blockMatches.reduce(
          (mx, rm) => Math.max(mx, rm.match.startOffsetMin + rm.match.durationMin),
          minStart
        );
        const roundDesc =
          blockSlots.length === 4 ? '四隊循環（6 局）' : '三隊循環（3 局）';

        return (
          <div
            key={blockLabel}
            ref={
              attachDesktopRefs
                ? (el) => {
                  blockCardRefs.current[blockLabel] = el;
                }
                : undefined
            }
            className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131A26] overflow-hidden shadow-sm dark:shadow-none"
          >
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02]">
              <span className="text-base font-extrabold text-slate-900 dark:text-white">
                {blockLabel} {roundDesc}
              </span>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {blockMatches.length > 0
                  ? `場地 ${courts} · ${formatTimeRange(
                    data.startTime,
                    minStart,
                    maxEnd - minStart
                  )}`
                  : ''}
              </span>
            </div>

            {isAdmin && (
              <div className="p-3 border-b border-slate-200 dark:border-white/10 bg-slate-50/40 dark:bg-white/[0.015] space-y-2">
                <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  抽籤槽位（拖曳或點選名單填入）
                </div>
                <div className="space-y-1.5">{blockSlots.map(renderAdminSlotDropzone)}</div>
              </div>
            )}

            <div className="divide-y divide-slate-100 dark:divide-white/[0.07]">
              {blockMatches.map(renderGroupMatchRow)}
            </div>
          </div>
        );
      })}

      {division === 'O' ? (
        <div className="space-y-3 pt-1">
          {wildcardPool?.isComplete && wildcardPool.rows[0]?.needsPlayoff && (() => {
            const topPlayoff = wildcardPool.pendingPlayoffs.find((p) => p.rankRange[0] === 1);
            if (!topPlayoff) return null;
            return (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 px-4 py-3">
                <div className="text-sm font-bold text-rose-800 dark:text-rose-200">
                  O組剩餘 6 組擇優外卡平手，需進行 5 分制加賽決定晉級組別
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onOpenPlayoffModal(topPlayoff)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 dark:bg-rose-500 px-3 py-2 text-xs font-extrabold text-white hover:bg-rose-700 dark:hover:bg-rose-400"
                  >
                    <AlertTriangle className="h-4 w-4" />
                    登錄外卡 5 分制加賽
                  </button>
                )}
              </div>
            );
          })()}
          {pairingPool?.isComplete && pairingPool.pendingPlayoffs.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 px-4 py-3">
              <div className="text-sm font-bold text-rose-800 dark:text-rose-200">
                其餘兩組第 1 名成績完全相同，需進行 5 分制加賽決定四強配對
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onOpenPlayoffModal(pairingPool.pendingPlayoffs[0])}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 dark:bg-rose-500 px-3 py-2 text-xs font-extrabold text-white hover:bg-rose-700 dark:hover:bg-rose-400"
                >
                  <AlertTriangle className="h-4 w-4" />
                  登錄配對 5 分制加賽
                </button>
              )}
            </div>
          )}
          {renderClearStandings(resolved.standingsByPool['O1'], 1, '▲ 以上第 1 名直接晉級四強')}
          {renderClearStandings(resolved.standingsByPool['O2'], 1, '▲ 以上第 1 名直接晉級四強')}
          {renderClearStandings(resolved.standingsByPool['O3'], 1, '▲ 以上第 1 名直接晉級四強')}
        </div>
      ) : (
        <div className="space-y-3 pt-1">
          {renderClearStandings(resolved.standingsByPool['S1'], 2)}
          {renderClearStandings(resolved.standingsByPool['S2'], 2)}
        </div>
      )}
    </div>
  );

  const renderPodiumCards = (attachRef?: React.RefObject<HTMLDivElement>) => (
    <div ref={attachRef} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-3">
      <div className="rounded-2xl border border-amber-300 dark:border-amber-400/40 bg-amber-50/70 dark:bg-amber-500/10 p-4 text-center shadow-sm dark:shadow-none">
        <Trophy className="mx-auto h-7 w-7 text-amber-500 dark:text-amber-400 mb-1.5" />
        <div className="text-xs font-bold text-amber-800 dark:text-amber-300">{division}組 冠軍</div>
        <div className="mt-1 text-base font-black text-slate-900 dark:text-white">
          {champion ? champion.displayName : '—'}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131A26] p-4 text-center shadow-sm dark:shadow-none">
        <Award className="mx-auto h-6 w-6 text-slate-400 mb-1.5" />
        <div className="text-xs font-bold text-slate-500 dark:text-slate-400">{division}組 亞軍</div>
        <div className="mt-1 text-[15px] font-bold text-slate-800 dark:text-slate-100">
          {runnerUp ? runnerUp.displayName : '—'}
        </div>
      </div>
    </div>
  );

  const lineStroke = isDark ? 'rgba(255,255,255,0.2)' : 'rgba(148,163,184,0.75)';
  const accentStroke = isDark ? 'rgba(251,191,36,0.45)' : 'rgba(245,158,11,0.7)';
  const dotFill = isDark ? 'rgba(148,163,184,0.65)' : 'rgba(100,116,139,0.75)';
  const accentDotFill = isDark ? 'rgba(251,191,36,0.75)' : 'rgba(217,119,6,0.85)';

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`rounded-xl px-3 py-1 text-sm font-black ${division === 'O'
              ? 'bg-sky-100 text-sky-800 border border-sky-200 dark:bg-sky-500/20 dark:text-sky-300 dark:border-sky-400/30'
              : 'bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-400/30'
              }`}
          >
            {division} 組
          </span>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
            {division === 'O'
              ? 'O1 / O2 / O3 各取第 1 ＋ 剩餘 6 組取 1 → 四強 → 冠軍賽'
              : 'S1 / S2 四隊循環各取前 2 → 四強 → 冠軍賽'}
          </h2>
        </div>

        {/* Mobile Stage Filter */}
        <div className="xl:hidden grid grid-cols-3 rounded-xl bg-white dark:bg-[#131A26] p-1 border border-slate-200 dark:border-white/10">
          {(
            [
              { id: 'all', label: '全部賽程' },
              { id: 'group', label: '小組積分' },
              { id: 'knockout', label: '四強＆決賽' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMobileStage(item.id)}
              className={`rounded-lg px-3 py-2 text-sm font-bold transition ${mobileStage === item.id
                ? 'bg-slate-900 dark:bg-white/12 text-white'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* MOBILE / TABLET VERTICAL FLOW (< xl) */}
      <div className="xl:hidden space-y-6">
        {(mobileStage === 'all' || mobileStage === 'group') && renderGroupStage(false)}

        {mobileStage === 'all' && (
          <div className="flex items-center gap-3 text-slate-400 dark:text-slate-500">
            <div className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400">
              <ArrowDown className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              晉級淘汰賽
            </span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
          </div>
        )}

        {(mobileStage === 'all' || mobileStage === 'knockout') && (
          <div className="space-y-6">
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-extrabold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                  STEP 2 · 四強賽 BO3（15分）
                </h3>
                {division === 'O' && (
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    同組迴避：雙晉級組第 1 vs 他組積分較低者・外卡 vs 他組積分較高者
                  </p>
                )}
              </div>
              {renderKnockoutCard(sf1, 'semi')}
              {renderKnockoutCard(sf2, 'semi')}
            </div>

            <div className="space-y-4">
              <h3 className="text-sm font-extrabold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                STEP 3 · 冠亞軍賽 BO3（15分）
              </h3>
              {renderKnockoutCard(finalMatch, 'final')}
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-extrabold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                最終名次
              </h3>
              {renderPodiumCards()}
            </div>
          </div>
        )}
      </div>

      {/* DESKTOP HORIZONTAL TREE (xl+) */}
      <div className="hidden xl:block bracket-scroll overflow-x-auto pb-2">
        <div
          ref={desktopGridRef}
          className="relative w-full min-w-[1060px] grid grid-cols-[minmax(320px,1.25fr)_minmax(240px,1fr)_minmax(240px,1fr)_minmax(175px,0.7fr)] gap-x-7 items-start"
        >
          {connectors.width > 0 && (
            <svg
              className="pointer-events-none absolute inset-0 z-0"
              width={connectors.width}
              height={connectors.height}
              viewBox={`0 0 ${connectors.width} ${connectors.height}`}
            >
              {connectors.paths.map((p, i) => (
                <path
                  key={i}
                  d={p.d}
                  fill="none"
                  stroke={p.accent ? accentStroke : lineStroke}
                  strokeWidth={p.accent ? 2.5 : 2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
              {connectors.dots.map((pt, i) => (
                <circle
                  key={i}
                  cx={pt.x}
                  cy={pt.y}
                  r={3}
                  fill={pt.accent ? accentDotFill : dotFill}
                />
              ))}
            </svg>
          )}

          <div className="relative z-10">{renderGroupStage(true)}</div>

          <div className="relative z-10 space-y-4">
            <div className="h-6 flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                STEP 2 · 四強賽 BO3（15分）
              </h3>
              {division === 'O' && (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  同組迴避配對
                </span>
              )}
            </div>
            <div className="space-y-6">
              {renderKnockoutCard(sf1, 'semi', sf1Ref)}
              {renderKnockoutCard(sf2, 'semi', sf2Ref)}
            </div>
          </div>

          <div className="relative z-10 space-y-4">
            <h3 className="text-sm font-extrabold tracking-wider text-slate-500 dark:text-slate-400 uppercase h-6 flex items-center">
              STEP 3 · 冠亞軍賽 BO3（15分）
            </h3>
            <div className="pt-[124px]">{renderKnockoutCard(finalMatch, 'final', finalRef)}</div>
          </div>

          <div className="relative z-10 space-y-4">
            <h3 className="text-sm font-extrabold tracking-wider text-slate-500 dark:text-slate-400 uppercase h-6 flex items-center">
              最終名次
            </h3>
            <div className="pt-[134px]">{renderPodiumCards(podiumRef)}</div>
          </div>
        </div>
      </div>
    </section>
  );
};
