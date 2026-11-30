export type Division = 'O' | 'S';

export type CourtId = 'A' | 'B' | 'D';

export type StageType = 'group' | 'semifinal' | 'final' | 'third_place';

export type RuleCode =
  | 'PENDING'
  | 'POINTS'
  | 'H2H'
  | 'SET_DIFF'
  | 'POINT_DIFF'
  | 'PLAYOFF_5PT'
  | 'NEED_PLAYOFF_5PT'
  | 'MATCH_WIN';

export interface Team {
  id: string;
  division: Division;
  name: string; // e.g., "王小明 / 陳大華"
  note?: string;
}

export interface SetScore {
  a: number | null;
  b: number | null;
}

export interface ParticipantRef {
  type: 'slot' | 'standing' | 'match_winner' | 'match_loser';
  /** e.g., 'O1-A' when type === 'slot' */
  slotId?: string;
  /** e.g., 'O1', 'O2', 'S_ALL' when type === 'standing' */
  poolId?: string;
  /** 1-indexed rank when type === 'standing' */
  rank?: number;
  /** e.g., 'O-SF1' when type === 'match_winner' | 'match_loser' */
  matchId?: string;
  /** Human-readable fallback label, e.g., 'O1 #1' */
  label: string;
}

export interface MatchDefinition {
  id: string;
  division: Division;
  stage: StageType;
  /** Sub-group or block label: e.g., 'O1', 'O2', 'S1', 'S2', 'S3', 'O-SF', 'S-SF', 'O-FINAL', 'S-FINAL' */
  groupLabel: string;
  /** Pool ID this group match contributes to: 'O1', 'O2', or 'S_ALL' */
  poolId?: string;
  title: string;
  court: CourtId;
  /** Time block ID matching TimetableBlock */
  blockId: string;
  /** Start offset in minutes from tournament startTime */
  startOffsetMin: number;
  /** Duration in minutes */
  durationMin: number;
  /** Target points per game (e.g., 15 or 21) */
  targetPoints: number;
  /** 1 for single game, 3 for BO3 */
  bestOf: 1 | 3;
  sideA: ParticipantRef;
  sideB: ParticipantRef;
  scores: SetScore[];
}

export interface PlayoffResult {
  /** Key identifying the tied group of slots, sorted and joined by '|' */
  tieKey: string;
  /** Pool ID: 'O1', 'O2', or 'S_ALL' */
  poolId: string;
  /** Ordered list of slotIds from highest to lowest after 5-point playoff */
  orderedSlotIds: string[];
  /** Optional text notes for the 5-point playoff scores, e.g., "S1-A 5-3 S1-B" */
  scoreNote?: string;
}

export interface SlotDefinition {
  id: string; // e.g., 'O1-A'
  division: Division;
  blockLabel: string; // 'O1' | 'O2' | 'S1' | 'S2' | 'S3'
  poolId: string; // 'O1' | 'O2' | 'S_ALL'
  label: string; // e.g., 'O1-A'
}

export interface TimetableBlock {
  id: string;
  label: string;
  startOffsetMin: number;
  durationMin: number;
  isBreak?: boolean;
  courtNotes?: Partial<Record<CourtId, string>>;
}

export interface TieBreakerConfig {
  /** Points awarded for a match win (default: 1) */
  winPoints: number;
  /** Points awarded for a match loss (default: 0) */
  lossPoints: number;
  /**
   * When a 3+ team tie is partially broken and exactly 2 teams remain tied:
   * true = re-apply Rule 1 (Head-to-Head) to those 2 teams;
   * false = continue applying 3-team criteria (point diff -> 5pt playoff).
   */
  recursiveH2HOnPartialSplit: boolean;
}

export interface TournamentData {
  version: number;
  title: string;
  subtitle: string;
  date: string;
  /** Start time in HH:mm format, e.g., "09:00" */
  startTime: string;
  updatedAt: string;
  config: TieBreakerConfig;
  teams: Team[];
  slots: SlotDefinition[];
  /** Map from slotId -> teamId (null if unassigned) */
  slotAssignments: Record<string, string | null>;
  timetableBlocks: TimetableBlock[];
  matches: MatchDefinition[];
  /** Manual 5-point playoff results keyed by `${poolId}::${tieKey}` */
  playoffs: Record<string, PlayoffResult>;
}

export interface TeamStandingRow {
  rank: number;
  slotId: string;
  teamId: string | null;
  teamName: string;
  played: number;
  wins: number;
  losses: number;
  points: number;
  setsWon: number;
  setsLost: number;
  setDiff: number;
  pointsWon: number;
  pointsLost: number;
  pointDiff: number;
  /** Sub-stats among tied teams only (if tie-breaker was invoked) */
  tieGroupStats?: {
    tiedSlotIds: string[];
    usedAllMatchesFallback: boolean;
    setsWon: number;
    setsLost: number;
    setDiff: number;
    pointsWon: number;
    pointsLost: number;
    pointDiff: number;
  };
  ruleCode: RuleCode;
  ruleBadge: string;
  ruleDetail: string;
  needsPlayoff: boolean;
  playoffTieKey?: string;
  playoffCandidates?: string[];
}

export interface PoolStandingsResult {
  poolId: string;
  division: Division;
  title: string;
  totalMatches: number;
  completedMatches: number;
  isComplete: boolean;
  rows: TeamStandingRow[];
  pendingPlayoffs: {
    poolId: string;
    tieKey: string;
    slotIds: string[];
    rankRange: [number, number];
  }[];
}

export interface ResolvedSide {
  ref: ParticipantRef;
  slotId: string | null;
  teamId: string | null;
  displayName: string;
  isResolved: boolean;
  ruleCode: RuleCode;
  ruleBadge: string;
  ruleDetail: string;
  needsPlayoff: boolean;
  standingRow?: TeamStandingRow;
}

export interface ResolvedMatch {
  match: MatchDefinition;
  sideA: ResolvedSide;
  sideB: ResolvedSide;
  setsWonA: number;
  setsWonB: number;
  isComplete: boolean;
  winner: 'A' | 'B' | null;
  /** True when BO3 is already decided 2-0 so Game 3 is not needed */
  game3NotNeeded: boolean;
}
