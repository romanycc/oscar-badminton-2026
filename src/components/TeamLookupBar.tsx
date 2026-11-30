import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, MapPin, Search, X } from 'lucide-react';
import { Division, TournamentData } from '../types/tournament';

interface TeamLookupBarProps {
  data: TournamentData;
  division: Division;
  showAllDivisions?: boolean;
  selectedSlotId: string | null;
  onSelectSlot: (slotId: string | null) => void;
}

export const TeamLookupBar: React.FC<TeamLookupBarProps> = ({
  data,
  division,
  showAllDivisions = false,
  selectedSlotId,
  onSelectSlot,
}) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const teamById = useMemo(
    () => new Map(data.teams.map((t) => [t.id, t])),
    [data.teams]
  );

  const filteredSlots = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.slots.filter((s) => {
      if (!showAllDivisions && !q && s.division !== division) return false;
      if (!q) return true;
      const tid = data.slotAssignments[s.id];
      const name = tid ? teamById.get(tid)?.name ?? '' : '';
      return (
        s.id.toLowerCase().includes(q) ||
        s.blockLabel.toLowerCase().includes(q) ||
        name.toLowerCase().includes(q)
      );
    });
  }, [data.slots, data.slotAssignments, division, showAllDivisions, query, teamById]);

  const isExpanded = open || query.trim().length > 0;

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131A26] px-4 py-3 shadow-sm dark:shadow-none">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="查我的場地與時間：輸入姓名或點選組別..."
            className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0F17] py-2.5 pl-10 pr-9 text-base text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-500 dark:focus:border-emerald-400/60 focus:bg-white dark:focus:bg-[#0B0F17] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1A2332] px-3.5 py-2.5 min-h-[44px] text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#222E42]"
        >
          <MapPin className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <span>{isExpanded ? '收合名單' : `快選 ${showAllDivisions ? '全部' : `${division}組`}`}</span>
          {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {selectedSlotId && (
          <button
            type="button"
            onClick={() => onSelectSlot(null)}
            className="inline-flex items-center gap-1 rounded-xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-400/30 px-3 py-2.5 min-h-[44px] text-sm font-bold text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-500/25"
          >
            <X className="h-4 w-4" />
            <span>已選 {selectedSlotId}</span>
          </button>
        )}
      </div>

      {isExpanded && (
        <div className="mt-3 pt-3 border-t border-slate-200 dark:border-white/10">
          {filteredSlots.length === 0 ? (
            <div className="py-2 text-center text-sm text-slate-500">
              找不到符合「{query}」的組別或選手
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {filteredSlots.map((slot) => {
                const tid = data.slotAssignments[slot.id];
                const team = tid ? teamById.get(tid) : undefined;
                const active = selectedSlotId === slot.id;
                const isO = slot.division === 'O';

                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => {
                      onSelectSlot(active ? null : slot.id);
                      setOpen(false);
                    }}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 min-h-[42px] text-sm font-semibold transition active:scale-95 ${
                      active
                        ? isO
                          ? 'bg-sky-600 dark:bg-sky-500 text-white dark:text-slate-950 border-sky-600 dark:border-sky-400'
                          : 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 border-emerald-600 dark:border-emerald-400'
                        : 'bg-slate-50 dark:bg-[#0B0F17] text-slate-800 dark:text-slate-200 border-slate-200 dark:border-white/10 hover:border-slate-400 dark:hover:border-white/25 hover:bg-white dark:hover:bg-[#1A2332]'
                    }`}
                  >
                    <span
                      className={`font-extrabold ${
                        active
                          ? 'text-white dark:text-slate-950'
                          : isO
                            ? 'text-sky-700 dark:text-sky-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {slot.id}
                    </span>
                    <span className="truncate max-w-[140px]">
                      {team ? team.name : '—'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
