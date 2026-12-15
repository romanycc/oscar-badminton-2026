import React from 'react';
import {
  Clock,
  Eye,
  GitBranch,
  LayoutGrid,
  Moon,
  Settings2,
  Sun,
  TableProperties,
  Trophy,
  Users,
} from 'lucide-react';
import { Division, TournamentData } from '../types/tournament';
import { formatClockTime } from '../engine/scheduleCalculator';

export type MainView = 'bracket' | 'standings' | 'timetable' | 'roster';
export type TimetableScope = Division | 'ALL';

interface HeaderProps {
  data: TournamentData;
  view: MainView;
  onChangeView: (v: MainView) => void;
  division: Division;
  onChangeDivision: (d: Division) => void;
  timetableScope: TimetableScope;
  onChangeTimetableScope: (s: TimetableScope) => void;
  isAdmin: boolean;
  onToggleAdmin: () => void;
  hasUnsavedDraft: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  data,
  view,
  onChangeView,
  division,
  onChangeDivision,
  timetableScope,
  onChangeTimetableScope,
  isAdmin,
  onToggleAdmin,
  hasUnsavedDraft,
  isDark,
  onToggleTheme,
}) => {
  const endTime = formatClockTime(data.startTime, 170);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0B0F17]/95 backdrop-blur-md">
      <div className="mx-auto max-w-[1380px] px-4 py-3 sm:px-6">
        {/* Top Row: Title + Theme Switch + Admin Button */}
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-400">
              <Trophy className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                {data.title}
              </h1>
              <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                  {data.startTime}–{endTime}
                </span>
                <span className="text-slate-300 dark:text-slate-600">·</span>
                <span>場地 A / B / D</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && hasUnsavedDraft && (
              <span className="hidden lg:inline-flex items-center rounded-full bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/25 px-2.5 py-1 text-xs font-medium text-amber-800 dark:text-amber-300">
                草稿已自動存檔
              </span>
            )}

            {/* Theme Toggle (Dark / Light) */}
            <button
              type="button"
              onClick={onToggleTheme}
              title={isDark ? '切換為淺色模式' : '切換為深色模式'}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 min-h-[40px] text-sm font-bold transition border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#131A26] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1A2332]"
            >
              {isDark ? (
                <>
                  <Sun className="h-4 w-4 text-amber-400" />
                  <span className="hidden sm:inline">淺色</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-slate-600" />
                  <span className="hidden sm:inline">深色</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleAdmin}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 min-h-[40px] text-sm font-bold transition border ${
                isAdmin
                  ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 border-emerald-600 dark:border-emerald-400 hover:bg-emerald-700 dark:hover:bg-emerald-400'
                  : 'bg-white dark:bg-[#131A26] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-[#1A2332]'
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

        {/* Bottom Row: 4 Navigation Tabs + Division Switch */}
        <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <nav className="grid grid-cols-4 sm:inline-flex rounded-xl bg-slate-100 dark:bg-[#131A26] p-1 border border-slate-200 dark:border-white/10">
            <button
              type="button"
              onClick={() => onChangeView('bracket')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 sm:px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-bold transition ${
                view === 'bracket'
                  ? 'bg-white dark:bg-white/12 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <GitBranch className="h-4 w-4 shrink-0 hidden xs:inline sm:inline" />
              <span>賽程圖</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeView('standings')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 sm:px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-bold transition ${
                view === 'standings'
                  ? 'bg-white dark:bg-white/12 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <TableProperties className="h-4 w-4 shrink-0 hidden xs:inline sm:inline" />
              <span>積分榜</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeView('timetable')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 sm:px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-bold transition ${
                view === 'timetable'
                  ? 'bg-white dark:bg-white/12 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="h-4 w-4 shrink-0 hidden xs:inline sm:inline" />
              <span>時間表</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeView('roster')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 sm:px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-bold transition ${
                view === 'roster'
                  ? 'bg-white dark:bg-white/12 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Users className="h-4 w-4 shrink-0 hidden xs:inline sm:inline" />
              <span>名單</span>
            </button>
          </nav>

          <div
            className={`grid ${
              view === 'timetable' ? 'grid-cols-3' : 'grid-cols-2'
            } sm:inline-flex rounded-xl bg-slate-100 dark:bg-[#131A26] p-1 border border-slate-200 dark:border-white/10`}
          >
            <button
              type="button"
              onClick={() => {
                onChangeDivision('O');
                onChangeTimetableScope('O');
              }}
              className={`rounded-lg px-4 sm:px-5 py-2 min-h-[40px] text-sm font-extrabold transition ${
                (view === 'timetable' ? timetableScope === 'O' : division === 'O')
                  ? 'bg-white dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-400/30 shadow-sm dark:shadow-none'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-transparent'
              }`}
            >
              O 組賽程
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeDivision('S');
                onChangeTimetableScope('S');
              }}
              className={`rounded-lg px-4 sm:px-5 py-2 min-h-[40px] text-sm font-extrabold transition ${
                (view === 'timetable' ? timetableScope === 'S' : division === 'S')
                  ? 'bg-white dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-400/30 shadow-sm dark:shadow-none'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-transparent'
              }`}
            >
              S 組賽程
            </button>
            {view === 'timetable' && (
              <button
                type="button"
                onClick={() => onChangeTimetableScope('ALL')}
                className={`rounded-lg px-4 sm:px-5 py-2 min-h-[40px] text-sm font-extrabold transition ${
                  timetableScope === 'ALL'
                    ? 'bg-white dark:bg-white/12 text-slate-900 dark:text-white border border-slate-300 dark:border-white/20 shadow-sm dark:shadow-none'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-transparent'
                }`}
              >
                全部賽程
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
