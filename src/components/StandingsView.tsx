import React, { useState } from 'react';
import { AlertTriangle, BookOpen, ChevronDown, ChevronUp, Trophy } from 'lucide-react';
import { Division, PoolStandingsResult } from '../types/tournament';
import { ResolvedTournament } from '../engine/bracketResolver';
import { RuleBadge } from './RuleBadge';

interface StandingsViewProps {
  resolved: ResolvedTournament;
  division: Division;
  selectedSlotId: string | null;
  isAdmin: boolean;
  onSelectSlot: (slotId: string) => void;
  onOpenPlayoffModal: (target: { poolId: string; tieKey: string; slotIds: string[] }) => void;
}

export const StandingsView: React.FC<StandingsViewProps> = ({
  resolved,
  division,
  selectedSlotId,
  isAdmin,
  onSelectSlot,
  onOpenPlayoffModal,
}) => {
  const [rulesOpen, setRulesOpen] = useState(false);

  const pools: { pool: PoolStandingsResult; qualifyCount: number; cutoffText?: string }[] =
    division === 'O'
      ? [
          { pool: resolved.standingsByPool['O1'], qualifyCount: 2 },
          { pool: resolved.standingsByPool['O2'], qualifyCount: 2 },
        ]
      : [
          {
            pool: resolved.standingsByPool['S_WILDCARD'],
            qualifyCount: 1,
            cutoffText: '▲ 以上第 1 名（剩餘 6 組最高分）晉級四強',
          },
          {
            pool: resolved.standingsByPool['S1'],
            qualifyCount: 1,
            cutoffText: '▲ 以上第 1 名直接晉級四強',
          },
          {
            pool: resolved.standingsByPool['S2'],
            qualifyCount: 1,
            cutoffText: '▲ 以上第 1 名直接晉級四強',
          },
          {
            pool: resolved.standingsByPool['S3'],
            qualifyCount: 1,
            cutoffText: '▲ 以上第 1 名直接晉級四強',
          },
        ];

  return (
    <div className="space-y-5">
      {/* Collapsible Official Rules Reference */}
      <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131A26] overflow-hidden shadow-sm dark:shadow-none">
        <button
          type="button"
          onClick={() => setRulesOpen((v) => !v)}
          className="flex w-full items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-white/[0.03]"
        >
          <div className="flex items-center gap-2.5 text-base font-extrabold text-slate-900 dark:text-white">
            <BookOpen className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>大會積分與平手晉級規則說明</span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 dark:text-slate-400">
            {rulesOpen ? '收合' : '展開'}
            {rulesOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        {rulesOpen && (
          <div className="px-4 sm:px-5 pb-4 pt-2 border-t border-slate-200 dark:border-white/10">
            <ol className="list-decimal list-inside space-y-2 text-[15px] text-slate-700 dark:text-slate-300 leading-relaxed">
              <li>
                <strong className="text-slate-900 dark:text-white">基本積分：</strong>
                勝 1 場得 1 分（O1 / O2 各取前 2 名晉級四強；S1 / S2 / S3 各取第 1 名直接晉級，剩餘 6
                組取分數最高 1 組晉級四強）。
              </li>
              <li>
                <strong className="text-slate-900 dark:text-white">規則 1（兩隊積分相等）：</strong>
                以兩隊彼此對戰結果判定，勝者排名在前。
              </li>
              <li>
                <strong className="text-slate-900 dark:text-white">規則 2（三隊以上積分相等）：</strong>
                以相關隊伍彼此間之比賽結果計算，依序判定：
                <ul className="mt-1.5 ml-5 list-disc space-y-1 text-slate-600 dark:text-slate-400">
                  <li>
                    <strong className="text-slate-800 dark:text-slate-200">規則 2-1：</strong>
                    「勝局和 − 負局和」大者為勝。
                  </li>
                  <li>
                    <strong className="text-slate-800 dark:text-slate-200">規則 2-2：</strong>
                    若仍相等，「勝分和 − 負分和」大者為勝。
                  </li>
                  <li>
                    <strong className="text-slate-800 dark:text-slate-200">規則 2-3：</strong>
                    若仍相等，以 <strong className="text-rose-600 dark:text-rose-300">5 分制加賽</strong> 決定排名。
                  </li>
                </ul>
              </li>
            </ol>
          </div>
        )}
      </section>

      {/* S-Group Direct 3 Qualifiers Summary Card */}
      {division === 'S' && (
        <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131A26] overflow-hidden shadow-sm dark:shadow-none">
          <div className="border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] px-4 sm:px-5 py-4">
            <div className="flex items-center gap-2.5">
              <Trophy className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                  直接晉級四強（S1 / S2 / S3 第一名，共 3 組）
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  S1、S2、S3 各組第 1 名直接晉級；其餘 6 組列入下方「剩餘 6 組擇優榜」取分數最高 1 組晉級
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-white/10">
            {resolved.sDirectQualifiers.map((q) => {
              const row = q.row;
              return (
                <div
                  key={q.poolId}
                  onClick={() => row && onSelectSlot(row.slotId)}
                  className={`p-4 space-y-2 ${
                    row ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-white/[0.03]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-black ${
                          q.isComplete
                            ? 'bg-emerald-500 text-white dark:text-slate-950 shadow-[0_0_10px_rgba(16,185,129,0.55)] ring-2 ring-emerald-400/40'
                            : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        1
                      </span>
                      <span className="text-sm font-extrabold text-slate-600 dark:text-slate-300">
                        {q.label}
                      </span>
                    </div>
                    {row && (
                      <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
                        {row.points}分 · {row.wins}勝{row.losses}負 ({row.pointDiff > 0 ? `+${row.pointDiff}` : row.pointDiff})
                      </span>
                    )}
                  </div>

                  <div className="text-base font-extrabold text-slate-900 dark:text-white">
                    {row ? `${row.slotId} ${row.teamId ? row.teamName : ''}`.trim() : '—'}
                  </div>

                  {row && row.ruleCode !== 'PENDING' && (
                    <RuleBadge
                      ruleCode={row.ruleCode}
                      ruleBadge={row.ruleBadge}
                      ruleDetail={row.ruleDetail}
                      standingRow={row}
                      compact
                    />
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Standings Sections */}
      {pools.map(({ pool, qualifyCount, cutoffText }) => (
        <section
          key={pool.poolId}
          className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131A26] overflow-hidden shadow-sm dark:shadow-none"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] px-4 sm:px-5 py-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <Trophy
                className={`h-5 w-5 ${
                  pool.division === 'O'
                    ? 'text-sky-600 dark:text-sky-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              />
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                  {pool.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  已完賽 {pool.completedMatches} / {pool.totalMatches} 場・前 {qualifyCount} 名晉級四強
                </p>
              </div>
            </div>

            {pool.pendingPlayoffs.length > 0 && (
              <button
                type="button"
                disabled={!isAdmin}
                onClick={() => onOpenPlayoffModal(pool.pendingPlayoffs[0])}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 dark:bg-rose-500 px-3.5 py-2 min-h-[42px] text-sm font-bold text-white hover:bg-rose-700 dark:hover:bg-rose-400 disabled:opacity-75"
              >
                <AlertTriangle className="h-4 w-4" />
                {isAdmin ? '輸入 5 分制加賽結果' : '等待進行 5 分制加賽'}
              </button>
            )}
          </div>

          {/* MOBILE CARDS (< md) */}
          <div className="md:hidden">
            {pool.rows.map((row, idx) => {
              const qualifies = row.rank <= qualifyCount && pool.completedMatches > 0;
              const isSel = selectedSlotId === row.slotId;
              const showCutoff = idx === qualifyCount - 1 && idx < pool.rows.length - 1;

              return (
                <React.Fragment key={row.slotId}>
                  <div
                    onClick={() => onSelectSlot(row.slotId)}
                    className={`p-4 space-y-3 border-b border-slate-100 dark:border-white/[0.07] cursor-pointer transition ${
                      isSel
                        ? 'bg-sky-50 dark:bg-sky-500/15'
                        : qualifies
                          ? 'bg-slate-50/70 dark:bg-white/[0.03]'
                          : 'bg-transparent'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base font-black ${
                            qualifies
                              ? 'bg-emerald-500 text-white dark:text-slate-950 shadow-[0_0_12px_rgba(16,185,129,0.55)] ring-2 ring-emerald-400/40'
                              : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {row.rank}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-slate-200/80 dark:bg-white/10 px-2 py-0.5 font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                              {row.slotId}
                            </span>
                            {qualifies && (
                              <span className="rounded bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/15 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                                晉級四強
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-base font-extrabold text-slate-900 dark:text-white truncate">
                            {row.teamName}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-center">
                      <div className="rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-white/10 p-2">
                        <div className="text-xs text-slate-500 dark:text-slate-400">積分</div>
                        <div className="text-base font-black text-slate-900 dark:text-white">
                          {row.points}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-white/10 p-2">
                        <div className="text-xs text-slate-500 dark:text-slate-400">勝-負</div>
                        <div className="text-base font-bold text-slate-800 dark:text-slate-200">
                          {row.wins}-{row.losses}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-white/10 p-2">
                        <div className="text-xs text-slate-500 dark:text-slate-400">勝局−負局</div>
                        <div
                          className={`text-base font-bold ${
                            row.setDiff > 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : row.setDiff < 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {row.setDiff > 0 ? `+${row.setDiff}` : row.setDiff}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-white/10 p-2">
                        <div className="text-xs text-slate-500 dark:text-slate-400">勝分−負分</div>
                        <div
                          className={`text-base font-bold ${
                            row.pointDiff > 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : row.pointDiff < 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {row.pointDiff > 0 ? `+${row.pointDiff}` : row.pointDiff}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <RuleBadge
                        ruleCode={row.ruleCode}
                        ruleBadge={row.ruleBadge}
                        ruleDetail={row.ruleDetail}
                        standingRow={row}
                        onClickPlayoff={
                          row.needsPlayoff &&
                          row.playoffTieKey &&
                          row.playoffCandidates &&
                          isAdmin
                            ? () =>
                                onOpenPlayoffModal({
                                  poolId: pool.poolId,
                                  tieKey: row.playoffTieKey!,
                                  slotIds: row.playoffCandidates!,
                                })
                            : undefined
                        }
                      />
                      <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                        {row.ruleDetail}
                      </p>
                    </div>
                  </div>

                  {showCutoff && (
                    <div className="px-4 py-2 bg-slate-100/80 dark:bg-white/[0.03] border-y border-dashed border-slate-300 dark:border-white/20 text-xs font-semibold text-slate-600 dark:text-slate-400">
                      {cutoffText ?? `▲ 以上前 ${qualifyCount} 名晉級四強`}
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {/* DESKTOP TABLE (md+) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0F17]/60 text-slate-500 dark:text-slate-400">
                  <th className="px-4 py-3 font-bold">名次</th>
                  <th className="px-4 py-3 font-bold">組別 / 選手姓名</th>
                  <th className="px-3 py-3 text-center font-bold">已賽</th>
                  <th className="px-3 py-3 text-center font-bold">勝-負</th>
                  <th className="px-3 py-3 text-center font-bold">積分</th>
                  <th className="px-3 py-3 text-center font-bold">勝局−負局</th>
                  <th className="px-3 py-3 text-center font-bold">勝分−負分</th>
                  <th className="px-4 py-3 font-bold">晉級判定依據</th>
                </tr>
              </thead>
              <tbody>
                {pool.rows.map((row, idx) => {
                  const qualifies = row.rank <= qualifyCount && pool.completedMatches > 0;
                  const isSel = selectedSlotId === row.slotId;
                  const showCutoff = idx === qualifyCount - 1 && idx < pool.rows.length - 1;

                  return (
                    <React.Fragment key={row.slotId}>
                      <tr
                        onClick={() => onSelectSlot(row.slotId)}
                        className={`border-b border-slate-100 dark:border-white/[0.06] cursor-pointer transition ${
                          isSel
                            ? 'bg-sky-50 dark:bg-sky-500/15'
                            : qualifies
                              ? 'bg-slate-50/70 dark:bg-white/[0.03] hover:bg-slate-100/70 dark:hover:bg-white/[0.06]'
                              : 'hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                        }`}
                      >
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-black ${
                              qualifies
                                ? 'bg-emerald-500 text-white dark:text-slate-950 shadow-[0_0_10px_rgba(16,185,129,0.55)] ring-2 ring-emerald-400/40'
                                : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {row.rank}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-slate-200/80 dark:bg-white/10 px-2 py-0.5 font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                              {row.slotId}
                            </span>
                            <span className="text-[15px] font-bold text-slate-900 dark:text-white">
                              {row.teamName}
                            </span>
                            {qualifies && (
                              <span className="rounded bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/15 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                                晉級
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-center font-mono text-slate-500 dark:text-slate-400">
                          {row.played}
                        </td>
                        <td className="px-3 py-3.5 text-center font-mono font-bold text-slate-800 dark:text-slate-200">
                          {row.wins}-{row.losses}
                        </td>
                        <td className="px-3 py-3.5 text-center font-mono text-base font-black text-slate-900 dark:text-white">
                          {row.points}
                        </td>
                        <td className="px-3 py-3.5 text-center font-mono text-slate-700 dark:text-slate-300">
                          {row.setsWon}-{row.setsLost} (
                          <span
                            className={
                              row.setDiff > 0
                                ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                                : row.setDiff < 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : ''
                            }
                          >
                            {row.setDiff > 0 ? `+${row.setDiff}` : row.setDiff}
                          </span>
                          )
                        </td>
                        <td className="px-3 py-3.5 text-center font-mono text-slate-700 dark:text-slate-300">
                          {row.pointsWon}-{row.pointsLost} (
                          <span
                            className={
                              row.pointDiff > 0
                                ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                                : row.pointDiff < 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : ''
                            }
                          >
                            {row.pointDiff > 0 ? `+${row.pointDiff}` : row.pointDiff}
                          </span>
                          )
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-col items-start gap-1">
                            <RuleBadge
                              ruleCode={row.ruleCode}
                              ruleBadge={row.ruleBadge}
                              ruleDetail={row.ruleDetail}
                              standingRow={row}
                              onClickPlayoff={
                                row.needsPlayoff &&
                                row.playoffTieKey &&
                                row.playoffCandidates &&
                                isAdmin
                                  ? () =>
                                      onOpenPlayoffModal({
                                        poolId: pool.poolId,
                                        tieKey: row.playoffTieKey!,
                                        slotIds: row.playoffCandidates!,
                                      })
                                  : undefined
                              }
                            />
                            <span className="text-xs text-slate-500 dark:text-slate-400 max-w-sm leading-relaxed">
                              {row.ruleDetail}
                            </span>
                          </div>
                        </td>
                      </tr>

                      {showCutoff && (
                        <tr>
                          <td
                            colSpan={8}
                            className="px-4 py-1.5 bg-slate-100/80 dark:bg-white/[0.03] border-y border-dashed border-slate-300 dark:border-white/20 text-xs font-semibold text-slate-600 dark:text-slate-400"
                          >
                            {cutoffText ?? `▲ 以上前 ${qualifyCount} 名晉級四強`}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
};
