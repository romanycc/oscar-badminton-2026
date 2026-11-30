import React from 'react';
import { CalendarClock, Users } from 'lucide-react';
import { Division, TournamentData } from '../types/tournament';

interface RosterViewProps {
  data: TournamentData;
  division: Division;
  selectedSlotId: string | null;
  onSelectSlot: (slotId: string) => void;
}

export const RosterView: React.FC<RosterViewProps> = ({
  data,
  division,
  selectedSlotId,
  onSelectSlot,
}) => {
  const teamById = new Map(data.teams.map((t) => [t.id, t]));
  const divSlots = data.slots.filter((s) => s.division === division);
  const divTeams = data.teams.filter((t) => t.division === division);
  const blockLabels = division === 'O' ? ['O1', 'O2'] : ['S1', 'S2', 'S3'];

  const slotByTeamId = new Map<string, string>();
  for (const s of divSlots) {
    const tid = data.slotAssignments[s.id];
    if (tid) slotByTeamId.set(tid, s.id);
  }

  const assignedCount = divSlots.filter((s) => Boolean(data.slotAssignments[s.id])).length;
  const unassignedTeams = divTeams.filter((t) => !slotByTeamId.has(t.id));

  return (
    <div className="space-y-5">
      {/* Header Summary */}
      <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131A26] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-4 border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02]">
          <div className="flex items-center gap-2.5">
            <span
              className={`rounded-xl px-2.5 py-1 text-sm font-black ${
                division === 'O'
                  ? 'bg-sky-100 text-sky-800 border border-sky-200 dark:bg-sky-500/20 dark:text-sky-300 dark:border-sky-400/30'
                  : 'bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-400/30'
              }`}
            >
              {division} 組
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                {division}組 配對名單
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                共登錄 {divTeams.length} 組・已填入賽程槽位 {assignedCount} / {divSlots.length}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <CalendarClock className="h-4 w-4" />
            點擊組別可查看該組上場時間與場地
          </span>
        </div>

        {/* Grouped Slot Assignments */}
        <div
          className={`grid grid-cols-1 ${
            blockLabels.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'
          } divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-white/10`}
        >
          {blockLabels.map((blockLabel) => {
            const slots = divSlots.filter((s) => s.blockLabel === blockLabel);

            return (
              <div key={blockLabel} className="p-4 space-y-2.5">
                <div className="flex items-center justify-between pb-1">
                  <h3 className="text-sm font-extrabold text-slate-700 dark:text-slate-200">
                    {blockLabel} 小組槽位
                  </h3>
                  <span className="text-xs text-slate-400 dark:text-slate-500">
                    {slots.filter((s) => Boolean(data.slotAssignments[s.id])).length}/{slots.length}
                  </span>
                </div>

                <div className="space-y-2">
                  {slots.map((slot) => {
                    const tid = data.slotAssignments[slot.id];
                    const team = tid ? teamById.get(tid) : undefined;
                    const isSel = selectedSlotId === slot.id;

                    return (
                      <div
                        key={slot.id}
                        onClick={() => onSelectSlot(slot.id)}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 min-h-[48px] cursor-pointer transition ${
                          isSel
                            ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15'
                            : 'border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0B0F17] hover:border-slate-300 dark:hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="shrink-0 rounded-md bg-slate-200/80 dark:bg-white/10 px-2 py-0.5 font-mono text-xs font-extrabold text-slate-700 dark:text-slate-300">
                            {slot.id}
                          </span>
                          <span
                            className={`truncate text-[15px] font-bold ${
                              team
                                ? 'text-slate-900 dark:text-white'
                                : 'text-slate-400 dark:text-slate-600'
                            }`}
                          >
                            {team ? team.name : '—'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Complete Team List (including unassigned / staged pairs) */}
      <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131A26] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02]">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-slate-500 dark:text-slate-400" />
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              目前暫存的所有 {division}組 配對組合（{divTeams.length} 組）
            </h3>
          </div>
          {unassignedTeams.length > 0 && (
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              尚未填入槽位：{unassignedTeams.length} 組
            </span>
          )}
        </div>

        {divTeams.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            目前尚無 {division}組 登錄名單，請由「管理 → 名單抽籤」新增。
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-white/[0.07]">
            {divTeams.map((team, idx) => {
              const assignedSlot = slotByTeamId.get(team.id);
              return (
                <div
                  key={team.id}
                  onClick={() => {
                    if (assignedSlot) onSelectSlot(assignedSlot);
                  }}
                  className={`flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 ${
                    assignedSlot
                      ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                      : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 text-center font-mono text-sm font-bold text-slate-400 dark:text-slate-500">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[15px] font-bold text-slate-900 dark:text-white truncate">
                        {team.name}
                      </div>
                      {team.note && (
                        <div className="text-xs text-slate-500 dark:text-slate-400">{team.note}</div>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0">
                    {assignedSlot ? (
                      <span className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/15 px-2.5 py-1 font-mono text-xs font-extrabold text-slate-700 dark:text-slate-200">
                        {assignedSlot}
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-lg border border-dashed border-slate-300 dark:border-white/15 px-2.5 py-1 text-xs font-semibold text-slate-400 dark:text-slate-500">
                        尚未分配槽位
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
