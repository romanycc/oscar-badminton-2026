import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Scale, Swords, Trophy, X } from 'lucide-react';
import { RuleCode, TeamStandingRow } from '../types/tournament';

interface RuleBadgeProps {
  ruleCode: RuleCode;
  ruleBadge: string;
  ruleDetail: string;
  standingRow?: TeamStandingRow;
  compact?: boolean;
  onClickPlayoff?: () => void;
}

const NEUTRAL_BADGE = {
  bg: 'bg-slate-100 dark:bg-white/[0.06]',
  text: 'text-slate-700 dark:text-slate-300',
  border: 'border-slate-200 dark:border-white/15',
};

const RULE_STYLES: Record<
  RuleCode,
  { bg: string; text: string; border: string; icon: React.ReactNode; title: string }
> = {
  POINTS: {
    ...NEUTRAL_BADGE,
    icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-slate-500 dark:text-slate-400" />,
    title: '依小組積分直接排名',
  },
  H2H: {
    ...NEUTRAL_BADGE,
    icon: <Swords className="w-3.5 h-3.5 shrink-0 text-slate-500 dark:text-slate-400" />,
    title: '規則 1：兩隊積分相等 — 彼此對戰勝負',
  },
  SET_DIFF: {
    ...NEUTRAL_BADGE,
    icon: <Scale className="w-3.5 h-3.5 shrink-0 text-slate-500 dark:text-slate-400" />,
    title: '規則 2-1：三隊以上同分 — 勝局和減負局和',
  },
  POINT_DIFF: {
    ...NEUTRAL_BADGE,
    icon: <Scale className="w-3.5 h-3.5 shrink-0 text-slate-500 dark:text-slate-400" />,
    title: '規則 2-2：三隊以上同分 — 勝分和減負分和',
  },
  PLAYOFF_5PT: {
    ...NEUTRAL_BADGE,
    icon: <Trophy className="w-3.5 h-3.5 shrink-0 text-slate-500 dark:text-slate-400" />,
    title: '規則 2-3：三隊以上同分 — 5 分制加賽決定',
  },
  NEED_PLAYOFF_5PT: {
    bg: 'bg-slate-200 dark:bg-white/10',
    text: 'text-slate-900 dark:text-slate-100',
    border: 'border-slate-400 dark:border-white/30',
    icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-slate-800 dark:text-slate-200" />,
    title: '規則 2-3：完全平手 — 須進行 5 分制加賽',
  },
  MATCH_WIN: {
    ...NEUTRAL_BADGE,
    icon: <Trophy className="w-3.5 h-3.5 shrink-0 text-slate-500 dark:text-slate-400" />,
    title: '淘汰賽對戰結果晉級',
  },
  PENDING: {
    bg: 'bg-slate-100 dark:bg-white/5',
    text: 'text-slate-500 dark:text-slate-400',
    border: 'border-slate-200 dark:border-white/10',
    icon: <Info className="w-3.5 h-3.5 shrink-0 text-slate-400 dark:text-slate-500" />,
    title: '等待比賽結果',
  },
};

export const RuleBadge: React.FC<RuleBadgeProps> = ({
  ruleCode,
  ruleBadge,
  ruleDetail,
  standingRow,
  compact = false,
  onClickPlayoff,
}) => {
  const [open, setOpen] = useState(false);
  const style = RULE_STYLES[ruleCode] ?? RULE_STYLES.PENDING;

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (ruleCode === 'NEED_PLAYOFF_5PT' && onClickPlayoff) {
      onClickPlayoff();
      return;
    }
    setOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title={`${style.title}\n${ruleDetail}\n（點擊檢視判定詳情）`}
        className={`inline-flex items-center gap-1.5 rounded-lg border font-semibold transition active:scale-95 hover:brightness-95 dark:hover:brightness-110 ${style.bg} ${style.text} ${style.border} ${
          compact ? 'px-2 py-0.5 text-xs leading-snug' : 'px-2.5 py-1 text-[13px] leading-snug'
        }`}
      >
        {style.icon}
        <span className="truncate max-w-[175px]">{ruleBadge}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 dark:bg-black/70 p-3 sm:p-4 backdrop-blur-sm"
          onClick={(e) => {
            e.stopPropagation();
            setOpen(false);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#131A26] p-5 shadow-2xl border border-slate-200 dark:border-white/15 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-3">
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-sm font-bold ${style.bg} ${style.text} ${style.border}`}
              >
                {style.icon}
                {ruleBadge}
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <h4 className="text-base font-extrabold text-slate-900 dark:text-white mb-2">
              {style.title}
            </h4>
            <p className="text-[15px] text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
              {ruleDetail}
            </p>

            {standingRow && (
              <div className="space-y-3">
                <div className="rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-white/10 p-3.5">
                  <div className="text-sm font-bold text-slate-600 dark:text-slate-400 mb-2.5">
                    總小組戰績 — {standingRow.slotId} {standingRow.teamName}
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="rounded-lg bg-white dark:bg-[#131A26] p-2.5 border border-slate-200 dark:border-white/10">
                      <div className="text-xs text-slate-500 dark:text-slate-400">積分</div>
                      <div className="text-base font-extrabold text-slate-900 dark:text-white">
                        {standingRow.points}
                      </div>
                    </div>
                    <div className="rounded-lg bg-white dark:bg-[#131A26] p-2.5 border border-slate-200 dark:border-white/10">
                      <div className="text-xs text-slate-500 dark:text-slate-400">勝-負</div>
                      <div className="text-base font-extrabold text-slate-900 dark:text-white">
                        {standingRow.wins}-{standingRow.losses}
                      </div>
                    </div>
                    <div className="rounded-lg bg-white dark:bg-[#131A26] p-2.5 border border-slate-200 dark:border-white/10">
                      <div className="text-xs text-slate-500 dark:text-slate-400">局數差</div>
                      <div className="text-base font-extrabold text-slate-900 dark:text-white">
                        {standingRow.setDiff > 0 ? `+${standingRow.setDiff}` : standingRow.setDiff}
                      </div>
                    </div>
                    <div className="rounded-lg bg-white dark:bg-[#131A26] p-2.5 border border-slate-200 dark:border-white/10">
                      <div className="text-xs text-slate-500 dark:text-slate-400">得分差</div>
                      <div className="text-base font-extrabold text-slate-900 dark:text-white">
                        {standingRow.pointDiff > 0
                          ? `+${standingRow.pointDiff}`
                          : standingRow.pointDiff}
                      </div>
                    </div>
                  </div>
                </div>

                {standingRow.tieGroupStats && (
                  <div className="rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/25 p-3.5">
                    <div className="text-sm font-bold text-amber-900 dark:text-amber-300 mb-1.5">
                      同分相關隊伍計算（{standingRow.tieGroupStats.tiedSlotIds.join('、')}）
                    </div>
                    <div className="text-sm text-amber-900/90 dark:text-amber-100/90 space-y-1">
                      <div>
                        勝局和 − 負局和：{standingRow.tieGroupStats.setsWon} −{' '}
                        {standingRow.tieGroupStats.setsLost} ={' '}
                        <span className="font-extrabold">
                          {standingRow.tieGroupStats.setDiff > 0
                            ? `+${standingRow.tieGroupStats.setDiff}`
                            : standingRow.tieGroupStats.setDiff}
                        </span>
                      </div>
                      <div>
                        勝分和 − 負分和：{standingRow.tieGroupStats.pointsWon} −{' '}
                        {standingRow.tieGroupStats.pointsLost} ={' '}
                        <span className="font-extrabold">
                          {standingRow.tieGroupStats.pointDiff > 0
                            ? `+${standingRow.tieGroupStats.pointDiff}`
                            : standingRow.tieGroupStats.pointDiff}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="mt-4 rounded-xl bg-slate-50 dark:bg-[#0B0F17] p-3.5 text-[13px] text-slate-600 dark:text-slate-400 leading-relaxed border border-slate-200 dark:border-white/10">
              <div className="font-bold text-slate-800 dark:text-slate-200 mb-1">大會積分規則：</div>
              1. 兩隊積分相等時，以彼此對戰勝負判定。
              <br />
              2. 三隊以上同分時，依相關隊伍彼此對戰計算：「勝局和 − 負局和」→「勝分和 −
              負分和」→ 5 分制加賽。
            </div>
          </div>
        </div>
      )}
    </>
  );
};
