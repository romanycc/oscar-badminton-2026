import React, { useState } from 'react';
import { Award, Clock, Coffee, Edit3, MapPin } from 'lucide-react';
import { CourtId, Division, ResolvedMatch, TournamentData } from '../types/tournament';
import { ResolvedTournament } from '../engine/bracketResolver';
import { formatClockTime, formatTimeRange } from '../engine/scheduleCalculator';

export type TimetableScope = Division | 'ALL';

interface TimetableViewProps {
  data: TournamentData;
  scope: TimetableScope;
  resolved: ResolvedTournament;
  selectedSlotId: string | null;
  isAdmin: boolean;
  onOpenScoreModal: (matchId: string) => void;
}

const COURTS: CourtId[] = ['A', 'B', 'D'];

const COURT_BADGE: Record<CourtId, string> = {
  A: 'bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/15',
  B: 'bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/15',
  D: 'bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/15',
};

interface SummarySlotItem {
  court: CourtId;
  text: string;
}

interface SummaryRow {
  duration: string;
  offset: number;
  len: number;
  isBreak?: boolean;
  isAward?: boolean;
  label?: string;
  items?: SummarySlotItem[];
}

const SUMMARY_BY_SCOPE: Record<TimetableScope, SummaryRow[]> = {
  ALL: [
    {
      duration: '70 min',
      offset: 0,
      len: 70,
      items: [
        { court: 'A', text: 'S1 四隊循環（6 局）＋ O1 第 2 場（單局 15 分）' },
        { court: 'B', text: 'S2 四隊循環（6 局）＋ O1 第 3 場（單局 15 分）' },
        { court: 'D', text: 'O1 第 1 場・O2（3 局）・O3（3 局）（單局 15 分）' },
      ],
    },
    {
      duration: '5 min',
      offset: 70,
      len: 5,
      isBreak: true,
      label: '全場休息 Break（5 min）',
    },
    {
      duration: '30 min',
      offset: 75,
      len: 30,
      items: [
        { court: 'A', text: 'O組四強 #1 BO3（15分）G1–G3' },
        { court: 'B', text: 'O組四強 #2 BO3（15分）G1–G3' },
      ],
    },
    {
      duration: '35 min',
      offset: 105,
      len: 35,
      items: [
        { court: 'A', text: '5m 休息 → O組冠軍賽 BO3（15分）G1–G3' },
        { court: 'B', text: 'S組四強 #1 BO3（15分）G1–G3 → 10m 休息' },
        { court: 'D', text: 'S組四強 #2 BO3（15分）G1–G3' },
      ],
    },
    {
      duration: '30 min',
      offset: 140,
      len: 30,
      items: [{ court: 'B', text: 'S組冠軍賽 BO3（15分）G1–G3' }],
    },
    {
      duration: '',
      offset: 170,
      len: 0,
      isAward: true,
      label: '頒獎',
    },
  ],
  O: [
    {
      duration: '70 min',
      offset: 0,
      len: 70,
      items: [
        { court: 'A', text: 'O1 第 2 場（單局 15 分，20–30）' },
        { court: 'B', text: 'O1 第 3 場（單局 15 分，40–50）' },
        { court: 'D', text: 'O1 第 1 場・O2（3 局）・O3（3 局）單局 15 分' },
      ],
    },
    {
      duration: '5 min',
      offset: 70,
      len: 5,
      isBreak: true,
      label: '全場休息 Break（5 min）',
    },
    {
      duration: '30 min',
      offset: 75,
      len: 30,
      items: [
        { court: 'A', text: 'O組四強 #1 BO3（15分）G1–G3' },
        { court: 'B', text: 'O組四強 #2 BO3（15分）G1–G3' },
      ],
    },
    {
      duration: '5 min',
      offset: 105,
      len: 5,
      isBreak: true,
      label: 'O組決賽前休息 Break（5 min）',
    },
    {
      duration: '30 min',
      offset: 110,
      len: 30,
      items: [{ court: 'A', text: 'O組冠軍賽 BO3（15分）G1–G3' }],
    },
    {
      duration: '',
      offset: 170,
      len: 0,
      isAward: true,
      label: '頒獎（全場賽程結束後統一頒獎）',
    },
  ],
  S: [
    {
      duration: '70 min',
      offset: 0,
      len: 70,
      items: [
        { court: 'A', text: 'S1 四隊循環共 6 局（單局 15 分）' },
        { court: 'B', text: 'S2 四隊循環共 6 局（單局 15 分）' },
      ],
    },
    {
      duration: '5 min',
      offset: 70,
      len: 5,
      isBreak: true,
      label: '全場休息 Break（5 min）',
    },
    {
      duration: '25 min',
      offset: 105,
      len: 25,
      items: [
        { court: 'B', text: 'S組四強 #1 BO3（15分）G1–G3' },
        { court: 'D', text: 'S組四強 #2 BO3（15分）G1–G3' },
      ],
    },
    {
      duration: '10 min',
      offset: 130,
      len: 10,
      isBreak: true,
      label: 'S組決賽前休息 Break（10 min）',
    },
    {
      duration: '30 min',
      offset: 140,
      len: 30,
      items: [{ court: 'B', text: 'S組冠軍賽 BO3（15分）G1–G3' }],
    },
    {
      duration: '',
      offset: 170,
      len: 0,
      isAward: true,
      label: '頒獎',
    },
  ],
};

interface KnockoutGameSlot {
  matchId: string;
  gameIdx: 0 | 1 | 2;
}

const KNOCKOUT_BLOCK_SLOTS: Record<string, KnockoutGameSlot[]> = {
  T09: [
    { matchId: 'O-SF1', gameIdx: 0 },
    { matchId: 'O-SF2', gameIdx: 0 },
  ],
  T10: [
    { matchId: 'O-SF1', gameIdx: 1 },
    { matchId: 'O-SF2', gameIdx: 1 },
  ],
  T11: [
    { matchId: 'O-SF1', gameIdx: 2 },
    { matchId: 'O-SF2', gameIdx: 2 },
  ],
  T12: [
    { matchId: 'S-SF1', gameIdx: 0 },
    { matchId: 'S-SF2', gameIdx: 0 },
  ],
  T13: [
    { matchId: 'O-FINAL', gameIdx: 0 },
    { matchId: 'S-SF1', gameIdx: 1 },
    { matchId: 'S-SF2', gameIdx: 1 },
  ],
  T14: [
    { matchId: 'O-FINAL', gameIdx: 1 },
    { matchId: 'S-SF1', gameIdx: 2 },
    { matchId: 'S-SF2', gameIdx: 2 },
  ],
  T15: [{ matchId: 'O-FINAL', gameIdx: 2 }],
  T16: [{ matchId: 'S-FINAL', gameIdx: 0 }],
  T17: [{ matchId: 'S-FINAL', gameIdx: 1 }],
  T18: [{ matchId: 'S-FINAL', gameIdx: 2 }],
};

// Court-level break notes scoped to their respective division
const DIVISION_COURT_BREAK: Record<string, Partial<Record<CourtId, Division>>> = {
  T12: { A: 'O' },
  T15: { B: 'S' },
};

export const TimetableView: React.FC<TimetableViewProps> = ({
  data,
  scope,
  resolved,
  selectedSlotId,
  isAdmin,
  onOpenScoreModal,
}) => {
  const [mode, setMode] = useState<'summary' | 'detail'>('summary');

  const matchesScope = (div: Division) => scope === 'ALL' || div === scope;

  const getCellMatches = (
    blockId: string,
    court: CourtId
  ): { rm: ResolvedMatch; gameLabel?: string }[] => {
    const koSlots = KNOCKOUT_BLOCK_SLOTS[blockId];
    if (koSlots) {
      const results: { rm: ResolvedMatch; gameLabel?: string }[] = [];
      for (const slot of koSlots) {
        const rm = resolved.matchesById[slot.matchId];
        if (rm && matchesScope(rm.match.division) && rm.match.court === court) {
          const gName = `G${slot.gameIdx + 1}${slot.gameIdx === 2 ? ' (if necessary)' : ''}`;
          results.push({ rm, gameLabel: gName });
        }
      }
      return results;
    }

    return resolved.resolvedMatches
      .filter(
        (rm) =>
          matchesScope(rm.match.division) &&
          rm.match.stage !== 'third_place' &&
          rm.match.blockId === blockId &&
          rm.match.court === court
      )
      .sort((a, b) => a.match.startOffsetMin - b.match.startOffsetMin)
      .map((rm) => ({ rm }));
  };

  const getCourtNoteForDivision = (blockId: string, court: CourtId): string | undefined => {
    const block = data.timetableBlocks.find((b) => b.id === blockId);
    const note = block?.courtNotes?.[court];
    if (!note) return undefined;
    if (scope === 'ALL') return note;
    const scopedDiv = DIVISION_COURT_BREAK[blockId]?.[court];
    if (scopedDiv && scopedDiv !== scope) return undefined;
    return note;
  };

  const renderMatchItem = (rm: ResolvedMatch, gameLabel?: string) => {
    const m = rm.match;
    const isHighlighted =
      Boolean(selectedSlotId) &&
      (rm.sideA.slotId === selectedSlotId || rm.sideB.slotId === selectedSlotId);
    const isG3Skipped = gameLabel?.startsWith('G3') && rm.game3NotNeeded;
    const gIdx = gameLabel?.startsWith('G1')
      ? 0
      : gameLabel?.startsWith('G2')
        ? 1
        : gameLabel?.startsWith('G3')
          ? 2
          : null;

    const scoreDisplay =
      gIdx !== null
        ? m.scores[gIdx] &&
          typeof m.scores[gIdx].a === 'number' &&
          typeof m.scores[gIdx].b === 'number'
          ? `${m.scores[gIdx].a} : ${m.scores[gIdx].b}`
          : isG3Skipped
            ? '無須進行'
            : null
        : m.scores.some((s) => typeof s.a === 'number' && typeof s.b === 'number')
          ? m.scores
            .filter((s) => typeof s.a === 'number' && typeof s.b === 'number')
            .map((s) => `${s.a}:${s.b}`)
            .join(' / ')
          : null;

    const shortKnockoutTitle = m.title.replace(/\s*\(BO3・\d+分\)/, '');

    return (
      <div
        key={`${m.id}-${gameLabel ?? 'all'}`}
        onClick={() => onOpenScoreModal(m.id)}
        className={`rounded-xl border p-3 transition cursor-pointer ${isHighlighted
          ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15'
          : isG3Skipped
            ? 'border-dashed border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-[#0B0F17]/50 opacity-55'
            : 'border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0B0F17] hover:border-slate-300 dark:hover:border-white/25'
          }`}
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
            {gameLabel ? `${shortKnockoutTitle} ${gameLabel}` : m.title}
          </span>
          {scoreDisplay ? (
            <span className="rounded-lg bg-white dark:bg-[#1A2332] border border-slate-200 dark:border-white/15 px-2.5 py-0.5 font-mono text-xs font-extrabold text-slate-900 dark:text-white">
              {scoreDisplay}
            </span>
          ) : isAdmin ? (
            <Edit3 className="h-4 w-4 text-slate-400 dark:text-slate-500" />
          ) : null}
        </div>
        <div className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
          {rm.sideA.displayName}
          <span className="mx-1.5 text-xs font-bold text-slate-400 dark:text-slate-500">vs</span>
          {rm.sideB.displayName}
        </div>
      </div>
    );
  };

  const summaryRows = SUMMARY_BY_SCOPE[scope];

  const visibleDetailBlocks = data.timetableBlocks.filter((block) => {
    if (block.isBreak) return true;
    return COURTS.some(
      (court) =>
        getCellMatches(block.id, court).length > 0 ||
        Boolean(getCourtNoteForDivision(block.id, court))
    );
  });

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131A26] overflow-hidden shadow-sm dark:shadow-none">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] px-4 sm:px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="rounded-xl bg-slate-100 dark:bg-white/[0.08] border border-slate-200 dark:border-white/15 px-2.5 py-1 text-sm font-black text-slate-800 dark:text-slate-200">
            {scope === 'ALL' ? '全部' : `${scope} 組`}
          </span>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              {scope === 'ALL' ? '全場時間總表（170 分鐘）' : `${scope}組 時間總表（170 分鐘）`}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {scope === 'ALL'
                ? `開賽時間 ${data.startTime}・O組 / S組 完整賽程・全程 15 分制`
                : `開賽時間 ${data.startTime}・積分賽／四強／冠軍賽皆為 15 分制`}
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl bg-slate-100 dark:bg-[#0B0F17] p-1 border border-slate-200 dark:border-white/10">
          <button
            type="button"
            onClick={() => setMode('summary')}
            className={`rounded-lg px-3.5 py-2 text-sm font-bold transition ${mode === 'summary'
              ? 'bg-white dark:bg-white/12 text-slate-900 dark:text-white shadow-sm dark:shadow-none'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
          >
            精簡總覽
          </button>
          <button
            type="button"
            onClick={() => setMode('detail')}
            className={`rounded-lg px-3.5 py-2 text-sm font-bold transition ${mode === 'detail'
              ? 'bg-white dark:bg-white/12 text-slate-900 dark:text-white shadow-sm dark:shadow-none'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
          >
            賽程細節
          </button>
        </div>
      </div>

      {/* SUMMARY MODE */}
      {mode === 'summary' ? (
        <div className="p-4 sm:p-5 space-y-3.5">
          {summaryRows.map((row, idx) => {
            const range =
              row.len > 0
                ? formatTimeRange(data.startTime, row.offset, row.len)
                : formatClockTime(data.startTime, row.offset);

            if (row.isBreak || row.isAward) {
              return (
                <div
                  key={idx}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] px-4 py-3.5"
                >
                  <span className="inline-flex items-center gap-2 text-base font-bold text-slate-700 dark:text-slate-200">
                    {row.isAward ? (
                      <Award className="h-5 w-5 text-amber-500" />
                    ) : (
                      <Coffee className="h-5 w-5 text-slate-400" />
                    )}
                    {row.label}
                  </span>
                  <span className="font-mono text-sm font-semibold text-slate-500 dark:text-slate-400">
                    {range}
                  </span>
                </div>
              );
            }

            const items = row.items ?? [];
            const gridCols =
              items.length >= 3
                ? 'md:grid-cols-3'
                : items.length === 2
                  ? 'md:grid-cols-2'
                  : '';

            return (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-[#0B0F17] overflow-hidden"
              >
                <div className="flex items-center justify-between bg-slate-100/80 dark:bg-white/[0.03] px-4 py-2.5 border-b border-slate-200 dark:border-white/10">
                  <span className="inline-flex items-center gap-1.5 font-mono text-base font-extrabold text-slate-900 dark:text-white">
                    <Clock className="h-4 w-4 text-slate-400" />
                    {range}
                  </span>
                  <span className="rounded-full bg-white dark:bg-white/10 border border-slate-200 dark:border-transparent px-2.5 py-0.5 text-xs font-bold text-slate-600 dark:text-slate-300">
                    {row.duration}
                  </span>
                </div>
                <div
                  className={`grid grid-cols-1 ${gridCols} divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-white/10`}
                >
                  {items.map((item) => (
                    <div key={item.court} className="p-3.5 space-y-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-extrabold ${COURT_BADGE[item.court]}`}
                      >
                        場地 {item.court}
                      </span>
                      <div className="text-[15px] font-bold leading-snug text-slate-900 dark:text-slate-100">
                        {item.text}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          {/* MOBILE STACKED DETAIL CARDS (< md) */}
          <div className="md:hidden p-4 space-y-4">
            {visibleDetailBlocks.map((block) => {
              const range =
                block.durationMin > 0
                  ? formatTimeRange(data.startTime, block.startOffsetMin, block.durationMin)
                  : formatClockTime(data.startTime, block.startOffsetMin);

              if (block.isBreak) {
                const isAward = block.durationMin === 0;
                return (
                  <div
                    key={block.id}
                    className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] p-4 text-center"
                  >
                    <div className="inline-flex items-center gap-2 text-base font-bold text-slate-700 dark:text-slate-200">
                      {isAward ? (
                        <Award className="h-5 w-5 text-amber-500" />
                      ) : (
                        <Coffee className="h-5 w-5 text-slate-400" />
                      )}
                      {block.label}
                    </div>
                    <div className="mt-1 font-mono text-sm font-semibold text-slate-500 dark:text-slate-400">
                      {range}
                    </div>
                  </div>
                );
              }

              const activeCourts = COURTS.map((court) => ({
                court,
                items: getCellMatches(block.id, court),
                note: getCourtNoteForDivision(block.id, court),
              })).filter((c) => c.items.length > 0 || Boolean(c.note));

              if (activeCourts.length === 0) return null;

              return (
                <div
                  key={block.id}
                  className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F17]/60 overflow-hidden"
                >
                  <div className="bg-slate-100/80 dark:bg-white/[0.04] px-4 py-3 border-b border-slate-200 dark:border-white/10">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-base font-black text-slate-900 dark:text-white">
                        <Clock className="h-4 w-4 text-slate-400" />
                        {range}
                      </span>
                      <span className="rounded-full bg-white dark:bg-white/10 border border-slate-200 dark:border-transparent px-2.5 py-0.5 text-xs font-bold text-slate-600 dark:text-slate-300">
                        {block.durationMin} min
                      </span>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-200 dark:divide-white/10">
                    {activeCourts.map(({ court, items, note }) => (
                      <div key={court} className="p-3.5 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-extrabold ${COURT_BADGE[court]}`}
                          >
                            <MapPin className="h-3.5 w-3.5" />
                            場地 {court}
                          </span>
                          {note && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                              <Coffee className="h-3.5 w-3.5" />
                              {note}
                            </span>
                          )}
                        </div>
                        {items.length > 0 && (
                          <div className="space-y-2">
                            {items.map(({ rm, gameLabel }) => renderMatchItem(rm, gameLabel))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* DESKTOP DETAIL TABLE (md+) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0F17]/60 text-slate-600 dark:text-slate-300">
                  <th className="w-48 px-4 py-3.5 text-left font-bold">時段 / 長度</th>
                  {COURTS.map((c) => (
                    <th
                      key={c}
                      className="px-4 py-3.5 text-left font-bold border-l border-slate-200 dark:border-white/10"
                    >
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-extrabold ${COURT_BADGE[c]}`}
                      >
                        <MapPin className="h-3.5 w-3.5" />
                        場地 {c}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                {visibleDetailBlocks.map((block) => {
                  const range =
                    block.durationMin > 0
                      ? formatTimeRange(data.startTime, block.startOffsetMin, block.durationMin)
                      : formatClockTime(data.startTime, block.startOffsetMin);

                  if (block.isBreak) {
                    const isAward = block.durationMin === 0;
                    return (
                      <tr key={block.id} className="bg-slate-50 dark:bg-white/[0.03]">
                        <td className="px-4 py-3.5 font-bold text-slate-700 dark:text-slate-200">
                          <div className="flex items-center gap-1.5 font-mono text-[15px]">
                            <Clock className="h-4 w-4 text-slate-400" />
                            {range}
                          </div>
                          {block.durationMin > 0 && (
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {block.durationMin} min
                            </div>
                          )}
                        </td>
                        <td
                          colSpan={3}
                          className="border-l border-slate-200 dark:border-white/10 px-4 py-3.5 text-center"
                        >
                          <span className="inline-flex items-center gap-2 text-base font-bold text-slate-700 dark:text-slate-200">
                            {isAward ? (
                              <Award className="h-5 w-5 text-amber-500" />
                            ) : (
                              <Coffee className="h-5 w-5 text-slate-400" />
                            )}
                            {block.label}
                          </span>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={block.id} className="align-top">
                      <td className="bg-slate-50/50 dark:bg-white/[0.015] px-4 py-4">
                        <div className="flex items-center gap-1.5 font-mono text-[15px] font-extrabold text-slate-900 dark:text-white">
                          <Clock className="h-4 w-4 text-slate-400 dark:text-slate-500" />
                          {range}
                        </div>
                        <div className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-400">
                          {block.durationMin} min
                        </div>
                      </td>

                      {COURTS.map((court) => {
                        const items = getCellMatches(block.id, court);
                        const note = getCourtNoteForDivision(block.id, court);

                        return (
                          <td
                            key={court}
                            className="border-l border-slate-200 dark:border-white/10 p-3 space-y-2"
                          >
                            {note && (
                              <div className="flex items-center gap-1.5 rounded-lg bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 px-2.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                                <Coffee className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                {note}
                              </div>
                            )}

                            {items.length === 0 && !note ? (
                              <div className="py-4 text-center text-sm text-slate-300 dark:text-slate-600">
                                —
                              </div>
                            ) : (
                              items.map(({ rm, gameLabel }) => renderMatchItem(rm, gameLabel))
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
};
