import React, { useEffect, useState } from 'react';
import { Check, MapPin, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { CourtId, ResolvedMatch, SetScore } from '../types/tournament';
import { evaluateMatchOutcome } from '../engine/tiebreaker';
import { formatTimeRange } from '../engine/scheduleCalculator';

interface ScoreModalProps {
  resolvedMatch: ResolvedMatch | null;
  startTime: string;
  isAdmin: boolean;
  onClose: () => void;
  onSave: (matchId: string, scores: SetScore[], court?: CourtId, bestOf?: 1 | 3) => void;
}

export const ScoreModal: React.FC<ScoreModalProps> = ({
  resolvedMatch,
  startTime,
  isAdmin,
  onClose,
  onSave,
}) => {
  const [scores, setScores] = useState<SetScore[]>([]);
  const [court, setCourt] = useState<CourtId>('A');
  const [bestOf, setBestOf] = useState<1 | 3>(1);

  useEffect(() => {
    if (!resolvedMatch) return;
    const m = resolvedMatch.match;
    setCourt(m.court);
    setBestOf(m.bestOf);
    const minSets = m.bestOf === 3 ? 3 : Math.max(1, m.scores.length);
    const copy = Array.from({ length: minSets }, (_, i) => ({
      a: m.scores[i]?.a ?? null,
      b: m.scores[i]?.b ?? null,
    }));
    setScores(copy);
  }, [resolvedMatch]);

  if (!resolvedMatch) return null;
  const m = resolvedMatch.match;
  const preview = evaluateMatchOutcome(scores, bestOf);
  const timeRange = formatTimeRange(startTime, m.startOffsetMin, m.durationMin);

  const handleScoreChange = (idx: number, side: 'a' | 'b', val: string) => {
    const parsed = val === '' ? null : Math.max(0, Math.min(99, parseInt(val, 10)));
    setScores((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, [side]: Number.isNaN(parsed) ? null : parsed } : s))
    );
  };

  const handleToggleBestOf = (newBestOf: 1 | 3) => {
    setBestOf(newBestOf);
    if (newBestOf === 3 && scores.length < 3) {
      setScores((prev) => [
        ...prev,
        ...Array.from({ length: 3 - prev.length }, () => ({ a: null, b: null })),
      ]);
    } else if (newBestOf === 1 && scores.length > 1) {
      setScores((prev) => [prev[0] ?? { a: null, b: null }]);
    }
  };

  const handleClear = () => {
    setScores(Array.from({ length: bestOf === 3 ? 3 : 1 }, () => ({ a: null, b: null })));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(m.id, scores, court, bestOf);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 dark:bg-black/75 p-2 sm:p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#131A26] shadow-2xl border border-slate-200 dark:border-white/15 overflow-hidden max-h-[92vh] flex flex-col"
      >
        <div className="flex items-start justify-between gap-3 bg-slate-50 dark:bg-[#0B0F17] px-5 py-4 border-b border-slate-200 dark:border-white/10">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <span className="rounded-md bg-slate-200/80 dark:bg-white/10 px-2 py-0.5 font-bold text-slate-800 dark:text-white">
                {m.groupLabel}
              </span>
              <span className="font-mono">{timeRange}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" /> 場地 {court}
              </span>
            </div>
            <h3 className="mt-1.5 text-lg font-extrabold text-slate-900 dark:text-white">
              {m.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/10 hover:text-slate-700 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5 rounded-2xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-white/10 p-3.5">
            <div
              className={`text-center rounded-xl p-2 ${
                preview.winner === 'A'
                  ? 'bg-emerald-50 dark:bg-emerald-500/15 ring-1 ring-emerald-400/50'
                  : ''
              }`}
            >
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                {resolvedMatch.sideA.ref.label}
              </div>
              <div className="mt-0.5 text-[15px] sm:text-base font-extrabold text-slate-900 dark:text-white break-words">
                {resolvedMatch.sideA.displayName}
              </div>
              {preview.winner === 'A' && (
                <span className="mt-1.5 inline-block rounded-full bg-emerald-600 dark:bg-emerald-500 px-2.5 py-0.5 text-xs font-black text-white dark:text-slate-950">
                  勝出
                </span>
              )}
            </div>

            <div className="text-center px-1">
              <div className="text-2xl font-black text-slate-900 dark:text-white">
                {preview.setsWonA} : {preview.setsWonB}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">局數</div>
            </div>

            <div
              className={`text-center rounded-xl p-2 ${
                preview.winner === 'B'
                  ? 'bg-emerald-50 dark:bg-emerald-500/15 ring-1 ring-emerald-400/50'
                  : ''
              }`}
            >
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                {resolvedMatch.sideB.ref.label}
              </div>
              <div className="mt-0.5 text-[15px] sm:text-base font-extrabold text-slate-900 dark:text-white break-words">
                {resolvedMatch.sideB.displayName}
              </div>
              {preview.winner === 'B' && (
                <span className="mt-1.5 inline-block rounded-full bg-emerald-600 dark:bg-emerald-500 px-2.5 py-0.5 text-xs font-black text-white dark:text-slate-950">
                  勝出
                </span>
              )}
            </div>
          </div>

          {isAdmin && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 text-sm">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-600 dark:text-slate-400 font-bold">賽制：</span>
                <button
                  type="button"
                  onClick={() => handleToggleBestOf(1)}
                  className={`rounded-xl px-3 py-1.5 min-h-[38px] font-bold border ${
                    bestOf === 1
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 border-slate-900 dark:border-white'
                      : 'bg-white dark:bg-[#0B0F17] text-slate-700 dark:text-slate-300 border-slate-300 dark:border-white/15 hover:bg-slate-50 dark:hover:bg-white/5'
                  }`}
                >
                  單局制
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleBestOf(3)}
                  className={`rounded-xl px-3 py-1.5 min-h-[38px] font-bold border ${
                    bestOf === 3
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 border-slate-900 dark:border-white'
                      : 'bg-white dark:bg-[#0B0F17] text-slate-700 dark:text-slate-300 border-slate-300 dark:border-white/15 hover:bg-slate-50 dark:hover:bg-white/5'
                  }`}
                >
                  三戰兩勝
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-slate-600 dark:text-slate-400 font-bold">場地：</span>
                {(['A', 'B', 'D'] as CourtId[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCourt(c)}
                    className={`rounded-xl px-3 py-1.5 min-h-[38px] font-extrabold border ${
                      court === c
                        ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 border-emerald-600 dark:border-emerald-400'
                        : 'bg-white dark:bg-[#0B0F17] text-slate-700 dark:text-slate-300 border-slate-300 dark:border-white/15 hover:bg-slate-50 dark:hover:bg-white/5'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3">
            {scores.map((set, idx) => {
              const disabledG3 = bestOf === 3 && idx === 2 && preview.game3NotNeeded;
              const isTiedSet =
                set.a !== null && set.b !== null && set.a === set.b && set.a > 0;

              return (
                <div
                  key={idx}
                  className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-3 ${
                    disabledG3
                      ? 'border-dashed border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0F17]/40 opacity-55'
                      : 'border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0B0F17]'
                  }`}
                >
                  <div className="text-sm font-extrabold text-slate-800 dark:text-slate-200">
                    第 {idx + 1} 局
                    {disabledG3 && (
                      <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                        2:0 無須進行
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={99}
                      disabled={!isAdmin || disabledG3}
                      value={set.a ?? ''}
                      onChange={(e) => handleScoreChange(idx, 'a', e.target.value)}
                      placeholder="0"
                      className="w-20 rounded-xl border border-slate-300 dark:border-white/20 bg-white dark:bg-[#131A26] px-2 py-2.5 text-center text-lg font-extrabold text-slate-900 dark:text-white focus:border-emerald-500 dark:focus:border-emerald-400 focus:outline-none disabled:opacity-40"
                    />
                    <span className="text-base font-black text-slate-400 dark:text-slate-500">:</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={99}
                      disabled={!isAdmin || disabledG3}
                      value={set.b ?? ''}
                      onChange={(e) => handleScoreChange(idx, 'b', e.target.value)}
                      placeholder="0"
                      className="w-20 rounded-xl border border-slate-300 dark:border-white/20 bg-white dark:bg-[#131A26] px-2 py-2.5 text-center text-lg font-extrabold text-slate-900 dark:text-white focus:border-emerald-500 dark:focus:border-emerald-400 focus:outline-none disabled:opacity-40"
                    />
                  </div>

                  <div className="w-16 text-right text-xs font-bold">
                    {isTiedSet ? (
                      <span className="text-rose-600 dark:text-rose-400">不可平手</span>
                    ) : set.a !== null && set.b !== null && set.a !== set.b ? (
                      <span className="text-emerald-700 dark:text-emerald-400">
                        {set.a > set.b ? '左勝' : '右勝'}
                      </span>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-500">{m.targetPoints}分</span>
                    )}
                  </div>
                </div>
              );
            })}

            {isAdmin && bestOf === 1 && scores.length < 3 && (
              <button
                type="button"
                onClick={() => handleToggleBestOf(3)}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300 py-1"
              >
                <Plus className="h-4 w-4" />
                切換為三戰兩勝（輸入多局比分）
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0F17] px-4 sm:px-5 py-3.5">
          {isAdmin ? (
            <>
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2.5 min-h-[44px] text-sm font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
              >
                <Trash2 className="h-4 w-4" />
                清空
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#131A26] px-4 py-2.5 min-h-[44px] text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  <RotateCcw className="h-4 w-4" />
                  取消
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 dark:bg-emerald-500 px-5 py-2.5 min-h-[44px] text-sm font-black text-white dark:text-slate-950 hover:bg-emerald-700 dark:hover:bg-emerald-400"
                >
                  <Check className="h-4 w-4" />
                  儲存比分
                </button>
              </div>
            </>
          ) : (
            <div className="flex w-full items-center justify-between gap-3 text-sm text-slate-500 dark:text-slate-400">
              <span>目前為訪客檢視模式</span>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-slate-900 dark:bg-white/10 px-5 py-2.5 min-h-[44px] text-sm font-bold text-white hover:bg-slate-700 dark:hover:bg-white/20"
              >
                關閉
              </button>
            </div>
          )}
        </div>
      </form>
    </div>
  );
};
