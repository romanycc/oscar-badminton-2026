import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  CloudUpload,
  Download,
  ExternalLink,
  GripVertical,
  Plus,
  RotateCcw,
  Settings,
  Shuffle,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { Division, Team, TournamentData } from '../types/tournament';
import {
  downloadTournamentJson,
  GitHubPublishConfig,
  loadGitHubConfig,
  publishToGitHub,
  saveGitHubConfig,
} from '../services/storage';

interface AdminPanelProps {
  data: TournamentData;
  activeDivision: Division;
  pickedTeamId: string | null;
  onPickTeam: (teamId: string | null) => void;
  onUpdateData: (updater: (prev: TournamentData) => TournamentData) => void;
  onRandomDraw: (division: Division) => void;
  onClearDivisionSlots: (division: Division) => void;
  onLoadDemoScenario: () => void;
  onResetToPublished: () => void;
}

type AdminTab = 'draw' | 'settings' | 'publish';

export const AdminPanel: React.FC<AdminPanelProps> = ({
  data,
  activeDivision,
  pickedTeamId,
  onPickTeam,
  onUpdateData,
  onRandomDraw,
  onClearDivisionSlots,
  onLoadDemoScenario,
  onResetToPublished,
}) => {
  const [tab, setTab] = useState<AdminTab>('draw');
  const [newTeamName, setNewTeamName] = useState('');
  const [batchText, setBatchText] = useState('');
  const [showBatch, setShowBatch] = useState(false);

  const [ghConfig, setGhConfig] = useState<GitHubPublishConfig>(() => loadGitHubConfig());
  const [publishing, setPublishing] = useState(false);
  const [publishStatus, setPublishStatus] = useState<{
    type: 'success' | 'error';
    message: string;
    url?: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const assignedTeamIds = new Set(
    Object.values(data.slotAssignments).filter(Boolean) as string[]
  );

  const handleAddTeam = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTeamName.trim();
    if (!trimmed) return;
    const id = `team-${activeDivision.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    onUpdateData((prev) => ({
      ...prev,
      teams: [...prev.teams, { id, division: activeDivision, name: trimmed }],
    }));
    setNewTeamName('');
  };

  const handleBatchImport = () => {
    const lines = batchText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const created: Team[] = lines.map((name, i) => ({
      id: `team-${activeDivision.toLowerCase()}-${Date.now()}-${i}`,
      division: activeDivision,
      name,
    }));

    onUpdateData((prev) => ({
      ...prev,
      teams: [...prev.teams, ...created],
    }));
    setBatchText('');
    setShowBatch(false);
  };

  const handleDeleteTeam = (teamId: string) => {
    onUpdateData((prev) => {
      const nextAssignments = { ...prev.slotAssignments };
      for (const [slotId, tid] of Object.entries(nextAssignments)) {
        if (tid === teamId) nextAssignments[slotId] = null;
      }
      return {
        ...prev,
        teams: prev.teams.filter((t) => t.id !== teamId),
        slotAssignments: nextAssignments,
      };
    });
    if (pickedTeamId === teamId) onPickTeam(null);
  };

  const handleRenameTeam = (teamId: string, name: string) => {
    onUpdateData((prev) => ({
      ...prev,
      teams: prev.teams.map((t) => (t.id === teamId ? { ...t, name } : t)),
    }));
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as TournamentData;
        if (!parsed || !Array.isArray(parsed.matches) || !Array.isArray(parsed.slots)) {
          throw new Error('格式不符');
        }
        onUpdateData(() => parsed);
        setPublishStatus({ type: 'success', message: '已成功匯入 JSON 賽程檔案！' });
      } catch {
        setPublishStatus({
          type: 'error',
          message: '匯入失敗：請確認檔案為本系統匯出的 JSON 格式。',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handlePublishGitHub = async (e: React.FormEvent) => {
    e.preventDefault();
    saveGitHubConfig(ghConfig);
    setPublishing(true);
    setPublishStatus(null);
    try {
      const res = await publishToGitHub(data, ghConfig);
      setPublishStatus({ type: 'success', message: res.message, url: res.commitUrl });
    } catch (err) {
      setPublishStatus({
        type: 'error',
        message: err instanceof Error ? err.message : '發布失敗',
      });
    } finally {
      setPublishing(false);
    }
  };

  const teams = data.teams.filter((t) => t.division === activeDivision);
  const unassigned = teams.filter((t) => !assignedTeamIds.has(t.id));

  return (
    <section className="rounded-2xl border border-emerald-300 dark:border-emerald-500/30 bg-white dark:bg-[#131A26] overflow-hidden shadow-sm dark:shadow-none">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-emerald-50 dark:bg-emerald-500/10 border-b border-emerald-200 dark:border-emerald-500/20 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-emerald-600 dark:bg-emerald-500 px-2 py-0.5 text-xs font-black text-white dark:text-slate-950">
            ADMIN
          </span>
          <span className="text-base font-extrabold text-slate-900 dark:text-white">
            管理者模式（目前編輯：{activeDivision}組）
          </span>
        </div>

        <div className="grid grid-cols-3 sm:flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTab('draw')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 min-h-[40px] text-xs sm:text-sm font-bold transition ${
              tab === 'draw'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                : 'text-slate-700 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <Users className="h-4 w-4 shrink-0" />
            <span>名單抽籤</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('settings')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 min-h-[40px] text-xs sm:text-sm font-bold transition ${
              tab === 'settings'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                : 'text-slate-700 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span>時間設定</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('publish')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 min-h-[40px] text-xs sm:text-sm font-bold transition ${
              tab === 'publish'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                : 'text-slate-700 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <CloudUpload className="h-4 w-4 shrink-0" />
            <span>發布匯出</span>
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 sm:p-5 space-y-4">
        {tab === 'draw' && (
          <>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <form onSubmit={handleAddTeam} className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  placeholder={`新增 ${activeDivision}組 選手姓名...`}
                  className="flex-1 min-w-[200px] sm:w-64 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0B0F17] px-3.5 py-2.5 min-h-[44px] text-base text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-500 dark:focus:border-emerald-400 focus:bg-white dark:focus:bg-[#0B0F17] focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 dark:bg-emerald-500 px-4 py-2.5 min-h-[44px] text-sm font-black text-white dark:text-slate-950 hover:bg-emerald-700 dark:hover:bg-emerald-400"
                >
                  <Plus className="h-4 w-4" />
                  新增
                </button>
                <button
                  type="button"
                  onClick={() => setShowBatch((v) => !v)}
                  className="rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B0F17] px-3.5 py-2.5 min-h-[44px] text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5"
                >
                  {showBatch ? '收合批次' : '批次貼上'}
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onRandomDraw(activeDivision)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B0F17] px-3.5 py-2.5 min-h-[44px] text-sm font-bold text-slate-700 dark:text-slate-200 hover:border-emerald-500 dark:hover:border-emerald-400/50 hover:text-emerald-700 dark:hover:text-emerald-300"
                >
                  <Shuffle className="h-4 w-4" />
                  隨機抽籤 {activeDivision}組
                </button>
                <button
                  type="button"
                  onClick={() => onClearDivisionSlots(activeDivision)}
                  className="rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B0F17] px-3.5 py-2.5 min-h-[44px] text-sm font-bold text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                >
                  清空槽位
                </button>
                <button
                  type="button"
                  onClick={onLoadDemoScenario}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 px-3.5 py-2.5 min-h-[44px] text-sm font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/25"
                >
                  <Sparkles className="h-4 w-4" />
                  載入示範賽況
                </button>
              </div>
            </div>

            {showBatch && (
              <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0F17] p-4 space-y-2.5">
                <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  批次新增至 <strong>{activeDivision} 組</strong>（每行一隊）：
                </div>
                <textarea
                  rows={4}
                  value={batchText}
                  onChange={(e) => setBatchText(e.target.value)}
                  placeholder={'林小明 / 陳大華\n張志豪 / 李佳穎\n黃建國 / 吳佩珊'}
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#131A26] p-3 text-base text-slate-900 dark:text-white focus:border-emerald-500 dark:focus:border-emerald-400 focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleBatchImport}
                    className="rounded-xl bg-emerald-600 dark:bg-emerald-500 px-5 py-2.5 min-h-[44px] text-sm font-black text-white dark:text-slate-950 hover:bg-emerald-700 dark:hover:bg-emerald-400"
                  >
                    匯入名單
                  </button>
                </div>
              </div>
            )}

            {pickedTeamId && (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-400/40 px-4 py-3 text-sm font-bold text-emerald-900 dark:text-emerald-200">
                已選取「{data.teams.find((t) => t.id === pickedTeamId)?.name}」— 請點擊下方{' '}
                {activeDivision}組 抽籤槽位填入。
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0B0F17]/70 p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                {activeDivision}組 選手池（待抽籤 {unassigned.length} / 共 {teams.length}{' '}
                隊・可拖曳或點擊選取填入下方槽位）
              </div>
              <div className="flex flex-wrap gap-2">
                {teams.map((team) => {
                  const isAssigned = assignedTeamIds.has(team.id);
                  const isPicked = pickedTeamId === team.id;

                  return (
                    <div
                      key={team.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(
                          'application/json',
                          JSON.stringify({ kind: 'team', teamId: team.id, division: team.division })
                        );
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onClick={() => onPickTeam(isPicked ? null : team.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 min-h-[44px] text-sm transition cursor-grab active:cursor-grabbing ${
                        isPicked
                          ? 'border-emerald-600 dark:border-emerald-400 bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950'
                          : isAssigned
                            ? 'border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-white/[0.03] text-slate-400 dark:text-slate-500'
                            : 'border-slate-300 dark:border-white/15 bg-white dark:bg-[#131A26] text-slate-900 dark:text-white hover:border-emerald-400'
                      }`}
                    >
                      <GripVertical className="h-4 w-4 opacity-50 shrink-0" />
                      <input
                        type="text"
                        value={team.name}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => handleRenameTeam(team.id, e.target.value)}
                        className={`w-32 bg-transparent text-[15px] font-bold focus:outline-none focus:underline ${
                          isPicked
                            ? 'text-white dark:text-slate-950'
                            : isAssigned
                              ? 'text-slate-500'
                              : 'text-slate-900 dark:text-white'
                        }`}
                      />
                      {isAssigned && (
                        <span className="rounded bg-slate-200 dark:bg-white/10 px-1.5 py-0.5 text-[11px] font-bold text-slate-600 dark:text-slate-400">
                          已填入
                        </span>
                      )}
                      <button
                        type="button"
                        title="刪除此選手"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteTeam(team.id);
                        }}
                        className={`rounded-lg p-1 ${
                          isPicked
                            ? 'hover:bg-black/15'
                            : 'text-slate-400 dark:text-slate-500 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400'
                        }`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
                {teams.length === 0 && (
                  <span className="text-sm text-slate-500">尚無隊伍，請由上方新增。</span>
                )}
              </div>
            </div>
          </>
        )}

        {tab === 'settings' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                賽事名稱
              </label>
              <input
                type="text"
                value={data.title}
                onChange={(e) => onUpdateData((p) => ({ ...p, title: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0B0F17] px-3.5 py-2.5 text-base font-semibold text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                比賽日期
              </label>
              <input
                type="date"
                value={data.date}
                onChange={(e) => onUpdateData((p) => ({ ...p, date: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0B0F17] px-3.5 py-2.5 text-base font-semibold text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                開賽時間（自動換算 155 分鐘）
              </label>
              <input
                type="time"
                value={data.startTime}
                onChange={(e) => onUpdateData((p) => ({ ...p, startTime: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0B0F17] px-3.5 py-2.5 text-base font-semibold text-slate-900 dark:text-white"
              />
            </div>
            <div className="md:col-span-3 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-white/10 p-3.5 text-sm">
              <label className="inline-flex items-start gap-2.5 font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={data.config.recursiveH2HOnPartialSplit}
                  onChange={(e) =>
                    onUpdateData((p) => ({
                      ...p,
                      config: {
                        ...p.config,
                        recursiveH2HOnPartialSplit: e.target.checked,
                      },
                    }))
                  }
                  className="mt-1 h-4 w-4 rounded border-slate-300 dark:border-white/20 text-emerald-600"
                />
                <span>
                  三隊同分經「局數差」分出 1 隊、剩餘 2 隊仍平手時，剩餘 2 隊優先回到「兩隊對戰勝負」判定
                </span>
              </label>
            </div>
          </div>
        )}

        {tab === 'publish' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form
              onSubmit={handlePublishGitHub}
              className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0B0F17] p-4 space-y-3"
            >
              <div>
                <h4 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <CloudUpload className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  一鍵發布至 GitHub Pages
                </h4>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  透過 GitHub API 直接更新 <code>public/data/tournament.json</code>。Token
                  僅存於本機瀏覽器。
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                    GitHub Owner
                  </label>
                  <input
                    type="text"
                    value={ghConfig.owner}
                    onChange={(e) => setGhConfig((c) => ({ ...c, owner: e.target.value }))}
                    placeholder="your-username"
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#131A26] px-3 py-2 text-base text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                    Repository 名稱
                  </label>
                  <input
                    type="text"
                    value={ghConfig.repo}
                    onChange={(e) => setGhConfig((c) => ({ ...c, repo: e.target.value }))}
                    placeholder="oscar-badminton-2026"
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#131A26] px-3 py-2 text-base text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                    Branch
                  </label>
                  <input
                    type="text"
                    value={ghConfig.branch}
                    onChange={(e) => setGhConfig((c) => ({ ...c, branch: e.target.value }))}
                    placeholder="main"
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#131A26] px-3 py-2 text-base text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                    JSON 路徑
                  </label>
                  <input
                    type="text"
                    value={ghConfig.filePath}
                    onChange={(e) => setGhConfig((c) => ({ ...c, filePath: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#131A26] px-3 py-2 text-base text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                  Fine-Grained / Classic Personal Access Token
                </label>
                <input
                  type="password"
                  value={ghConfig.token}
                  onChange={(e) => setGhConfig((c) => ({ ...c, token: e.target.value }))}
                  placeholder="github_pat_... 或 ghp_..."
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#131A26] px-3 py-2 text-base font-mono text-slate-900 dark:text-white"
                />
              </div>

              <button
                type="submit"
                disabled={publishing}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 dark:bg-emerald-500 px-4 py-3 min-h-[46px] text-sm font-black text-white dark:text-slate-950 hover:bg-emerald-700 dark:hover:bg-emerald-400 disabled:opacity-60"
              >
                <CloudUpload className="h-4 w-4" />
                {publishing ? '發布中...' : '立即提交並發布至 GitHub Pages'}
              </button>
            </form>

            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0B0F17] p-4 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
                  JSON 匯出 / 匯入與備份
                </h4>
                <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  可匯出 <code>tournament.json</code> 備份，或直接覆蓋專案內{' '}
                  <code>public/data/tournament.json</code> 並推送至 GitHub。
                </p>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => downloadTournamentJson(data)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-white px-4 py-2.5 min-h-[44px] text-sm font-black text-white dark:text-slate-950 hover:bg-slate-700 dark:hover:bg-slate-200"
                  >
                    <Download className="h-4 w-4" />
                    匯出 JSON
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#131A26] px-4 py-2.5 min-h-[44px] text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10"
                  >
                    <Upload className="h-4 w-4" />
                    匯入 JSON
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportJson}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={onResetToPublished}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-4 py-2.5 min-h-[44px] text-sm font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20"
                  >
                    <RotateCcw className="h-4 w-4" />
                    還原已發布版本
                  </button>
                </div>
              </div>

              {publishStatus && (
                <div
                  className={`rounded-xl border p-3.5 text-sm ${
                    publishStatus.type === 'success'
                      ? 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                      : 'border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-900 dark:text-rose-200'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div>{publishStatus.message}</div>
                      {publishStatus.url && (
                        <a
                          href={publishStatus.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-bold underline"
                        >
                          查看 GitHub Commit <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
