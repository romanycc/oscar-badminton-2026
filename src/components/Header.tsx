import React from 'react';
import {
  Clock,
  Eye,
  GitBranch,
  LayoutGrid,
  Settings2,
  TableProperties,
  Trophy,
} from 'lucide-react';
import { Division, TournamentData } from '../types/tournament';
import { formatClockTime } from '../engine/scheduleCalculator';

export type MainView = 'bracket' | 'standings' | 'timetable';

interface HeaderProps {
  data: TournamentData;
  view: MainView;
  onChangeView: (v: MainView) => void;
  division: Division;
  onChangeDivision: (d: Division) => void;
  isAdmin: boolean;
  onToggleAdmin: () => void;
  hasUnsavedDraft: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  data,
  view,
  onChangeView,
  division,
  onChangeDivision,
  isAdmin,
  onToggleAdmin,
  hasUnsavedDraft,
}) => {
  const endTime = formatClockTime(data.startTime, 155);

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B0F17]/95 backdrop-blur-md">
      <div className="mx-auto max-w-[1380px] px-4 py-3 sm:px-6">
        {/* Top Row: Title + Admin Button */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <Trophy className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white truncate">
                {data.title}
              </h1>
              <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-slate-500" />
                  {data.startTime}–{endTime}
                </span>
                <span className="text-slate-600">·</span>
                <span>場地 A / B / D</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && hasUnsavedDraft && (
              <span className="hidden md:inline-flex items-center rounded-full bg-amber-500/10 border border-amber-500/25 px-2.5 py-1 text-xs font-medium text-amber-300">
                草稿已自動存檔
              </span>
            )}
            <button
              type="button"
              onClick={onToggleAdmin}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 min-h-[40px] text-sm font-bold transition border ${
                isAdmin
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400 hover:bg-emerald-400'
                  : 'bg-[#131A26] text-slate-200 border-white/10 hover:bg-[#1A2332]'
              }`}
            >
              {isAdmin ? (
                <>
                  <Eye className="h-4 w-4" />
                  <span>訪客模式</span>
                </>
              ) : (
                <>
                  <Settings2 className="h-4 w-4" />
                  <span>管理</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Bottom Row: Clean View Tabs + Single-Division Switch */}
        <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <nav className="grid grid-cols-3 sm:inline-flex rounded-xl bg-[#131A26] p-1 border border-white/10">
            <button
              type="button"
              onClick={() => onChangeView('bracket')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 min-h-[40px] text-sm font-bold transition ${
                view === 'bracket'
                  ? 'bg-white/12 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <GitBranch className="h-4 w-4 shrink-0" />
              <span>賽程圖</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeView('standings')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 min-h-[40px] text-sm font-bold transition ${
                view === 'standings'
                  ? 'bg-white/12 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <TableProperties className="h-4 w-4 shrink-0" />
              <span>積分榜</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeView('timetable')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 min-h-[40px] text-sm font-bold transition ${
                view === 'timetable'
                  ? 'bg-white/12 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="h-4 w-4 shrink-0" />
              <span>時間表</span>
            </button>
          </nav>

          <div className="grid grid-cols-2 sm:inline-flex rounded-xl bg-[#131A26] p-1 border border-white/10">
            <button
              type="button"
              onClick={() => onChangeDivision('O')}
              className={`rounded-lg px-5 py-2 min-h-[40px] text-sm font-extrabold transition ${
                division === 'O'
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              O 組賽程
            </button>
            <button
              type="button"
              onClick={() => onChangeDivision('S')}
              className={`rounded-lg px-5 py-2 min-h-[40px] text-sm font-extrabold transition ${
                division === 'S'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              S 組賽程
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
