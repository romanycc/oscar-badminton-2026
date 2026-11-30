import React, { useState } from 'react';
import { Clock, Coffee, Edit3, MapPin } from 'lucide-react';
import { CourtId, Division, ResolvedMatch, TournamentData } from '../types/tournament';
import { ResolvedTournament } from '../engine/bracketResolver';
import { formatTimeRange } from '../engine/scheduleCalculator';

interface TimetableViewProps {
  data: TournamentData;
  division: Division;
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
  label?: string;
  items?: SummarySlotItem[];
}

const SUMMARY_BY_DIVISION: Record<Division, SummaryRow[]> = {
  O: [
    {
      duration: '30 min',
      offset: 0,
      len: 30,
      items: [
        { court: 'B', text: 'O1 三隊積分共 3 局' },
        { court: 'D', text: 'O2 三隊積分共 3 局' },
      ],
    },
    {
      duration: '40 min',
      offset: 30,
      len: 40,
      items: [{ court: 'B', text: '10m 休息 → O組四強 #1 BO3（15分）' }],
    },
    {
      duration: '30 min',
      offset: 70,
      len: 30,
      items: [{ court: 'B', text: 'O組四強 #2 BO3（15分）' }],
    },
    {
      duration: '10 min',
      offset: 100,
      len: 10,
      isBreak: true,
      label: '全場休息 Break（10 min）',
    },
    {
      duration: '45 min',
      offset: 110,
      len: 45,
      items: [{ court: 'A', text: 'O組冠軍賽 BO3（21分）G1–G3' }],
    },
  ],
  S: [
    {
      duration: '30 min',
      offset: 0,
      len: 30,
      items: [{ court: 'A', text: 'S1 三隊積分共 3 局' }],
    },
    {
      duration: '40 min',
      offset: 30,
      len: 40,
      items: [
        { court: 'A', text: 'S2 三隊積分共 3 局' },
        { court: 'D', text: 'S3 三隊積分共 3 局' },
      ],
    },
    {
      duration: '30 min',
      offset: 70,
      len: 30,
      items: [
        { court: 'A', text: '10m 休息 → S組四強 #1 BO3（15分）' },
        { court: 'D', text: '10m 休息 → S組四強 #2 BO3（15分）' },
      ],
    },
    {
      duration: '10 min',
      offset: 100,
      len: 10,
      isBreak: true,
      label: '全場休息 Break（10 min）',
    },
    {
      duration: '45 min',
      offset: 110,
      len: 45,
      items: [{ court: 'B', text: 'S組冠軍賽 BO3（21分）G1–G3' }],
    },
  ],
};

export const TimetableView: React.FC<TimetableViewProps> = ({
  data,
  division,
  resolved,
  selectedSlotId,
  isAdmin,
  onOpenScoreModal,
}) => {
  const [mode, setMode] = useState<'summary' | 'detail'>('summary');

  const getCellMatches = (
    blockId: string,
    court: CourtId
  ): { rm: ResolvedMatch; gameLabel?: string }[] => {
    if (blockId === 'B5' || blockId === 'B6' || blockId === 'B7') {
      const gameIdx = blockId === 'B5' ? 0 : blockId === 'B6' ? 1 : 2;
      const gName = `G${gameIdx + 1}${gameIdx === 2 ? ' (if necessary)' : ''}`;
      const finalMatch = resolved.matchesById[division === 'O' ? 'O-FINAL' : 'S-FINAL'];
      if (finalMatch && finalMatch.match.court === court) {
        return [{ rm: finalMatch, gameLabel: gName }];
      }
      return [];
    }

    return resolved.resolvedMatches
      .filter(
        (rm) =>
          rm.match.division === division &&
          rm.match.stage !== 'third_place' &&
          rm.match.blockId === blockId &&
          rm.match.court === court
      )
      .sort((a, b) => a.match.startOffsetMin - b.match.startOffsetMin)
      .map((rm) => ({ rm }));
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

    return (
      <div
        key={`${m.id}-${gameLabel ?? 'all'}`}
        onClick={() => onOpenScoreModal(m.id)}
        className={`rounded-xl border p-3 transition cursor-pointer ${
          isHighlighted
            ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15'
            : isG3Skipped
              ? 'border-dashed border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-[#0B0F17]/50 opacity-55'
              : 'border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0B0F17] hover:border-slate-300 dark:hover:border-white/25'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
            {gameLabel ? `${m.groupLabel} ${gameLabel}` : m.title}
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

  const summaryRows = SUMMARY_BY_DIVISION[division];

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131A26] overflow-hidden shadow-sm dark:shadow-none">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] px-4 sm:px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="rounded-xl bg-slate-100 dark:bg-white/[0.08] border border-slate-200 dark:border-white/15 px-2.5 py-1 text-sm font-black text-slate-800 dark:text-slate-200">
            {division} 組
          </span>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              {division}組 時間總表（155 分鐘）
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              開賽時間 {data.startTime}
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl bg-slate-100 dark:bg-[#0B0F17] p-1 border border-slate-200 dark:border-white/10">
          <button
            type="button"
            onClick={() => setMode('summary')}
            className={`rounded-lg px-3.5 py-2 text-sm font-bold transition ${
              mode === 'summary'
                ? 'bg-white dark:bg-white/12 text-slate-900 dark:text-white shadow-sm dark:shadow-none'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            精簡總覽
          </button>
          <button
            type="button"
            onClick={() => setMode('detail')}
            className={`rounded-lg px-3.5 py-2 text-sm font-bold transition ${
              mode === 'detail'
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
            const range = formatTimeRange(data.startTime, row.offset, row.len);
            if (row.isBreak) {
              return (
                <div
                  key={idx}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] px-4 py-3.5"
                >
                  <span className="inline-flex items-center gap-2 text-base font-bold text-slate-700 dark:text-slate-200">
                    <Coffee className="h-5 w-5 text-slate-400" />
                    {row.label}
                  </span>
                  <span className="font-mono text-sm font-semibold text-slate-500 dark:text-slate-400">
                    {range}
                  </span>
                </div>
              );
            }

            const items = row.items ?? [];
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
                  className={`grid grid-cols-1 ${
                    items.length > 1 ? 'md:grid-cols-2' : ''
                  } divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-white/10`}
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
            {data.timetableBlocks.map((block) => {
              const range = formatTimeRange(data.startTime, block.startOffsetMin, block.durationMin);

              if (block.isBreak) {
                return (
                  <div
                    key={block.id}
                    className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] p-4 text-center"
                  >
                    <div className="inline-flex items-center gap-2 text-base font-bold text-slate-700 dark:text-slate-200">
                      <Coffee className="h-5 w-5 text-slate-400" />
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
                note: block.courtNotes?.[court],
              })).filter((c) => c.items.length > 0);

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
                        <div className="space-y-2">
                          {items.map(({ rm, gameLabel }) => renderMatchItem(rm, gameLabel))}
                        </div>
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
                {data.timetableBlocks.map((block) => {
                  const range = formatTimeRange(
                    data.startTime,
                    block.startOffsetMin,
                    block.durationMin
                  );

                  if (block.isBreak) {
                    return (
                      <tr key={block.id} className="bg-slate-50 dark:bg-white/[0.03]">
                        <td className="px-4 py-3.5 font-bold text-slate-700 dark:text-slate-200">
                          <div className="flex items-center gap-1.5 font-mono text-[15px]">
                            <Clock className="h-4 w-4 text-slate-400" />
                            {range}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {block.durationMin} min
                          </div>
                        </td>
                        <td
                          colSpan={3}
                          className="border-l border-slate-200 dark:border-white/10 px-4 py-3.5 text-center"
                        >
                          <span className="inline-flex items-center gap-2 text-base font-bold text-slate-700 dark:text-slate-200">
                            <Coffee className="h-5 w-5 text-slate-400" />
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
                        const note = items.length > 0 ? block.courtNotes?.[court] : undefined;

                        return (
                          <td
                            key={court}
                            className="border-l border-slate-200 dark:border-white/10 p-3 space-y-2"
                          >
                            {note && (
                              <div className="flex items-center gap-1.5 rounded-lg bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                                <Coffee className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                {note}
                              </div>
                            )}

                            {items.length === 0 ? (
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
