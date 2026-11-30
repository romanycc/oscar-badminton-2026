import React from 'react';
import { CalendarClock, CheckCircle2, Edit3, HelpCircle, MapPin, Trophy, X } from 'lucide-react';
import { CourtId, TournamentData } from '../types/tournament';
import { ResolvedTournament } from '../engine/bracketResolver';
import { buildScheduleForSlot } from '../engine/scheduleCalculator';
import { RuleBadge } from './RuleBadge';

interface TeamScheduleDrawerProps {
  slotId: string | null;
  data: TournamentData;
  resolved: ResolvedTournament;
  isAdmin: boolean;
  onClose: () => void;
  onOpenScoreModal: (matchId: string) => void;
}

const COURT_COLORS: Record<CourtId, string> = {
  A: 'bg-emerald-500 text-slate-950',
  B: 'bg-sky-500 text-slate-950',
  D: 'bg-amber-500 text-slate-950',
};

export const TeamScheduleDrawer: React.FC<TeamScheduleDrawerProps> = ({
  slotId,
  data,
  resolved,
  isAdmin,
  onClose,
  onOpenScoreModal,
}) => {
  if (!slotId) return null;

  const slot = data.slots.find((s) => s.id === slotId);
  if (!slot) return null;

  const teamId = data.slotAssignments[slotId];
  const team = teamId ? data.teams.find((t) => t.id === teamId) : undefined;
  const pool = resolved.standingsByPool[slot.poolId];
  const standingRow = pool?.rows.find((r) => r.slotId === slotId);
  const scheduleItems = buildScheduleForSlot(slotId, data, resolved);

  const confirmedCount = scheduleItems.filter((i) => i.status !== 'conditional').length;

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full sm:max-w-md flex-col border-l border-white/10 bg-[#131A26] shadow-2xl"
      >
        {/* Header */}
        <div className="p-5 border-b border-white/10 bg-[#0B0F17]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-lg px-2.5 py-0.5 text-sm font-black ${
                    slot.division === 'O'
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'bg-emerald-500/20 text-emerald-300'
                  }`}
                >
                  {slot.id}
                </span>
                <span className="text-sm text-slate-400">
                  {slot.division}組 · {slot.blockLabel}
                </span>
              </div>
              <h2 className="mt-2 text-xl font-extrabold text-white">
                {team ? team.name : '尚未抽籤指派選手'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          {standingRow && (
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#131A26] border border-white/10 px-3.5 py-2.5 text-sm">
              <div className="flex items-center gap-2 text-slate-200">
                <Trophy className="h-4 w-4 text-amber-400 shrink-0" />
                <span>
                  目前排名：<strong className="text-white">第 {standingRow.rank} 名</strong>（
                  {standingRow.wins}勝 {standingRow.losses}負 · 積分 {standingRow.points}）
                </span>
              </div>
              <RuleBadge
                ruleCode={standingRow.ruleCode}
                ruleBadge={standingRow.ruleBadge}
                ruleDetail={standingRow.ruleDetail}
                standingRow={standingRow}
                compact
              />
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between text-sm text-slate-400">
            <span className="font-bold text-slate-200">
              專屬賽程（已確定 {confirmedCount} 場）
            </span>
            <span>開賽 {data.startTime}</span>
          </div>

          {scheduleItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 p-6 text-center text-sm text-slate-500">
              此組別目前沒有排定的場次。
            </div>
          ) : (
            scheduleItems.map((item) => {
              const isConditional = item.status === 'conditional';
              const isDone = item.status === 'completed';

              return (
                <div
                  key={item.matchId}
                  className={`rounded-2xl border p-4 ${
                    isConditional
                      ? 'border-dashed border-white/15 bg-[#0B0F17]/60'
                      : isDone
                        ? 'border-emerald-500/30 bg-emerald-500/[0.06]'
                        : 'border-white/10 bg-[#0B0F17]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-sm font-black ${COURT_COLORS[item.court]}`}
                      >
                        <MapPin className="h-3.5 w-3.5" />
                        場地 {item.court}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono text-[15px] font-extrabold text-white">
                        <CalendarClock className="h-4 w-4 text-slate-400" />
                        {item.timeRange}
                      </span>
                    </div>
                    <span className="rounded-md bg-white/10 px-2 py-0.5 text-xs font-bold text-slate-300">
                      {item.bestOfLabel}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[15px] font-bold text-white">{item.title}</div>
                      <div className="mt-1 text-[15px] text-slate-400">
                        對手：<span className="font-bold text-slate-100">{item.opponentName}</span>
                      </div>
                    </div>
                    {item.resultBadge && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-extrabold ${
                          item.resultBadge === '勝'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {item.resultBadge}
                      </span>
                    )}
                  </div>

                  {item.scoreText && (
                    <div className="mt-2.5 inline-block rounded-xl bg-[#1A2332] border border-white/15 px-3 py-1.5 font-mono text-sm font-bold text-white">
                      比分：{item.scoreText}
                    </div>
                  )}

                  {isConditional && item.conditionNote && (
                    <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-amber-500/10 border border-amber-500/25 px-3 py-2 text-sm font-semibold text-amber-300">
                      <HelpCircle className="h-4 w-4 shrink-0" />
                      潛在賽程：{item.conditionNote}
                    </div>
                  )}

                  {isAdmin && !isConditional && (
                    <div className="mt-3 pt-3 border-t border-white/10 flex justify-end">
                      <button
                        type="button"
                        onClick={() => onOpenScoreModal(item.matchId)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 min-h-[42px] text-sm font-extrabold text-slate-950 hover:bg-emerald-400"
                      >
                        <Edit3 className="h-4 w-4" />
                        填寫 / 修改比分
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
