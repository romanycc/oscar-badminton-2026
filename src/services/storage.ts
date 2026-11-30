import { TournamentData } from '../types/tournament';
import { createDefaultTournament } from '../data/defaultTournament';
import { normalizeTournamentData } from '../engine/bracketResolver';

const DRAFT_STORAGE_KEY = 'oscar_badminton_2026_draft_v1';
const GH_CONFIG_STORAGE_KEY = 'oscar_badminton_2026_gh_config_v1';

export interface GitHubPublishConfig {
  owner: string;
  repo: string;
  branch: string;
  filePath: string;
  token: string;
}

export function detectDefaultGitHubRepo(): { owner: string; repo: string } {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    const pathParts = window.location.pathname.split('/').filter(Boolean);
    if (host.endsWith('.github.io')) {
      const owner = host.replace('.github.io', '');
      const repo = pathParts[0] || `${owner}.github.io`;
      return { owner, repo };
    }
  }
  return { owner: '', repo: '' };
}

export function loadGitHubConfig(): GitHubPublishConfig {
  const detected = detectDefaultGitHubRepo();
  const fallback: GitHubPublishConfig = {
    owner: detected.owner,
    repo: detected.repo,
    branch: 'main',
    filePath: 'public/data/tournament.json',
    token: '',
  };
  try {
    const raw = localStorage.getItem(GH_CONFIG_STORAGE_KEY);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export function saveGitHubConfig(cfg: GitHubPublishConfig): void {
  try {
    localStorage.setItem(GH_CONFIG_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

export function loadLocalDraft(): TournamentData | null {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TournamentData;
    if (!parsed || !Array.isArray(parsed.matches) || !Array.isArray(parsed.slots)) {
      return null;
    }
    return normalizeTournamentData(parsed);
  } catch {
    return null;
  }
}

export function saveLocalDraft(data: TournamentData): void {
  try {
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export function clearLocalDraft(): void {
  try {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export async function fetchPublishedTournament(): Promise<TournamentData> {
  try {
    const url = `./data/tournament.json?t=${Date.now()}`;
    const res = await fetch(url, { cache: 'no-store' });
    if (res.ok) {
      const parsed = (await res.json()) as TournamentData;
      if (parsed && Array.isArray(parsed.matches) && Array.isArray(parsed.slots)) {
        return normalizeTournamentData(parsed);
      }
    }
  } catch {
    // fallback to default
  }
  return createDefaultTournament();
}

export function downloadTournamentJson(data: TournamentData): void {
  const payload = JSON.stringify(
    { ...data, updatedAt: new Date().toISOString() },
    null,
    2
  );
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tournament-${data.date || '2026'}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Publishes tournament.json directly to GitHub via the GitHub Contents API.
 * Requires a Fine-Grained PAT with Contents: Read and write permission on the repo.
 */
export async function publishToGitHub(
  data: TournamentData,
  cfg: GitHubPublishConfig
): Promise<{ commitUrl: string; message: string }> {
  const { owner, repo, branch, filePath, token } = cfg;
  if (!owner.trim() || !repo.trim() || !token.trim()) {
    throw new Error('請填寫完整的 GitHub Owner、Repo 名稱與 Personal Access Token。');
  }

  const cleanPath = filePath.replace(/^\/+/, '');
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(
    owner.trim()
  )}/${encodeURIComponent(repo.trim())}/contents/${cleanPath}`;

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token.trim()}`,
    'X-GitHub-Api-Version': '2022-11-28',
  };

  // 1. Fetch existing file SHA if present
  let existingSha: string | undefined;
  const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch.trim() || 'main')}`, {
    headers,
  });
  if (getRes.ok) {
    const existing = (await getRes.json()) as { sha?: string };
    existingSha = existing.sha;
  } else if (getRes.status !== 404) {
    const errText = await getRes.text();
    throw new Error(`無法讀取 GitHub 檔案狀態 (${getRes.status})：${errText}`);
  }

  // 2. Commit updated JSON
  const updatedData: TournamentData = normalizeTournamentData({
    ...data,
    updatedAt: new Date().toISOString(),
  });
  const contentBase64 = utf8ToBase64(JSON.stringify(updatedData, null, 2) + '\n');

  const putRes = await fetch(apiUrl, {
    method: 'PUT',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: `chore: update tournament schedule & scores (${new Date().toLocaleString('zh-TW')})`,
      content: contentBase64,
      branch: branch.trim() || 'main',
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });

  if (!putRes.ok) {
    const errJson = await putRes.json().catch(() => ({}));
    throw new Error(
      `GitHub 發布失敗 (${putRes.status})：${(errJson as { message?: string }).message ?? '請檢查 Token 權限（需 Contents: Read and write）'}`
    );
  }

  const result = (await putRes.json()) as { commit?: { html_url?: string } };
  return {
    commitUrl: result.commit?.html_url ?? '',
    message: '已成功提交至 GitHub！GitHub Actions 將自動重新部署（約 30–60 秒後訪客端即可看到最新賽況）。',
  };
}
