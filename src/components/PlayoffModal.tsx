import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Trophy, X } from 'lucide-react';
import { PlayoffResult, TournamentData } from '../types/tournament';

interface PlayoffModalProps {
  playoffTarget: {
    poolId: string;
    tieKey: string;
    slotIds: string[];
  } | null;
  data: TournamentData;
  onClose: () => void;
  onSave: (result: PlayoffResult) => void;
  onClear?: (poolId: string, tieKey: string) => void;
}

export const PlayoffModal: React.FC<PlayoffModalProps> = ({
  playoffTarget,
  data,
  onClose,
  onSave,
  onClear,
}) => {
  const [ordered, setOrdered] = useState<string[]>([]);
  const [scoreNote, setScoreNote] = useState('');

  useEffect(() => {
    if (!playoffTarget) return;
    const key = `${playoffTarget.poolId}::${playoffTarget.tieKey}`;
    const existing = data.playoffs[key];
    if (existing && existing.orderedSlotIds.length === playoffTarget.slotIds.length) {
      setOrdered([...existing.orderedSlotIds]);
      setScoreNote(existing.scoreNote ?? '');
    } else {
      setOrdered([...playoffTarget.slotIds]);
      setScoreNote('');
    }
  }, [playoffTarget, data.playoffs]);

  if (!playoffTarget) return null;

  const teamById = new Map(data.teams.map((t) => [t.id, t]));
  const getLabel = (slotId: string) => {
    const tid = data.slotAssignments[slotId];
    const team = tid ? teamById.get(tid) : undefined;
    return team ? `${slotId} ${team.name}` : slotId;
  };

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= ordered.length) return;
    const copy = [...ordered];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setOrdered(copy);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      poolId: playoffTarget.poolId,
      tieKey: playoffTarget.tieKey,
      orderedSlotIds: ordered,
      scoreNote: scoreNote.trim() || undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 dark:bg-black/75 p-3 sm:p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#131A26] shadow-2xl border border-slate-200 dark:border-white/15 overflow-hidden"
      >
        <div className="flex items-start justify-between bg-rose-50 dark:bg-rose-500/20 border-b border-rose-200 dark:border-rose-500/30 px-5 py-4">
          <div>
            <div className="flex items-center gap-1.5 text-sm font-bold text-rose-700 dark:text-rose-300">
              <Trophy className="h-4 w-4" />
              規則 2-3：5 分制加賽結果登錄
            </div>
            <h3 className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
              決定完全平手隊伍排名
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-500 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            以下隊伍積分、局數差與得分差完全相等。進行{' '}
            <strong className="text-slate-900 dark:text-white">5 分制加賽</strong>{' '}
            後，使用上下箭頭排列名次（由高到低）：
          </p>

          <div className="space-y-2.5">
            {ordered.map((slotId, idx) => (
              <div
                key={slotId}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0F17] px-3.5 py-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-rose-600 dark:bg-rose-500 text-sm font-black text-white">
                    {idx + 1}
                  </span>
                  <span className="text-[15px] font-bold text-slate-900 dark:text-white truncate">
                    {getLabel(slotId)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => move(idx, -1)}
                    className="rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#131A26] p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-30"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === ordered.length - 1}
                    onClick={() => move(idx, 1)}
                    className="rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#131A26] p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-30"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              加賽比分備註（選填）
            </label>
            <input
              type="text"
              value={scoreNote}
              onChange={(e) => setScoreNote(e.target.value)}
              placeholder="例如：O1-C 5-2 O1-A，O1-A 5-3 O1-B"
              className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B0F17] px-3.5 py-2.5 text-base text-slate-900 dark:text-white focus:border-rose-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0F17] px-5 py-3.5">
          {onClear ? (
            <button
              type="button"
              onClick={() => {
                onClear(playoffTarget.poolId, playoffTarget.tieKey);
                onClose();
              }}
              className="text-sm font-bold text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 py-2"
            >
              重置紀錄
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#131A26] px-4 py-2.5 min-h-[44px] text-sm font-bold text-slate-700 dark:text-slate-200"
            >
              取消
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 dark:bg-rose-500 px-4 py-2.5 min-h-[44px] text-sm font-extrabold text-white hover:bg-rose-700 dark:hover:bg-rose-400"
            >
              <Check className="h-4 w-4" />
              套用排名
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
