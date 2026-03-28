/** Общие типы платформы RetroSpect */

export type RetroStatus =
  | 'created'
  | 'ideation'
  | 'linking'
  | 'voting'
  | 'analysis'
  | 'completed';

export type RetroTemplate = 'starfish' | '4l' | 'start-stop-continue' | 'sailboat' | 'custom';

export interface RetroColumn {
  id: string;
  title: string;
  description?: string;
  order: number;
}

export interface RetroCard {
  _id: string;
  text: string;
  columnId: string;
  authorId?: string;
  authorName?: string;
  authorAnonymousId?: string;
  isAnonymous?: boolean;
  shfCategory?: string;
  votes: number;
  voters: string[];
  createdAt: string;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  sourceId?: string;
  targetId?: string;
}

export interface GraphData {
  nodes: Array<{ id: string; [key: string]: unknown }>;
  edges: GraphEdge[];
}

export interface ActionItem {
  _id: string;
  text: string;
  assignedTo?: string;
  dueDate?: string;
  status: 'pending' | 'in-progress' | 'done' | 'cancelled';
  linkedCardIds?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface RootCause {
  nodeId: string;
  inDegree: number;
  outDegree: number;
  votes: number;
  impactScore: number;
  rank: number;
}

export interface User {
  _id: string;
  email: string;
  name: string;
  avatar?: string;
  role?: string[];
  teamIds?: string[];
  stats?: UserStats;
  settings?: { theme?: string; emailNotifications?: boolean; anonymousByDefault?: boolean };
  createdAt?: string;
  lastLoginAt?: string | null;
}

export interface UserStats {
  level: number;
  xp: number;
  badges: string[];
  retrospectivesCount: number;
  cardsCreated: number;
  votesReceived: number;
  connectionsCreated: number;
}

export interface Team {
  _id: string;
  name: string;
  description?: string;
  ownerId: string;
  memberIds: string[];
  settings?: { defaultTemplate?: RetroTemplate; gamificationEnabled?: boolean; publicTeam?: boolean };
  inviteCode?: string;
  createdAt: string;
}

export interface Retrospective {
  _id: string;
  title: string;
  description?: string;
  teamId: string;
  template: RetroTemplate;
  status: RetroStatus;
  createdBy?: string;
  columns: RetroColumn[];
  cards: RetroCard[];
  graph: GraphData;
  actionItems: ActionItem[];
  settings?: {
    anonymousVoting?: boolean;
    maxVotesPerUser?: number;
    timers?: Record<string, unknown>;
    gamificationEnabled?: boolean;
  };
  completedAt?: string | null;
  analysisResults?: { rootCauses?: RootCause[]; cycles?: unknown[]; averagePathLength?: number };
  createdAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  avatar: string;
  xp: number;
  level: number;
  sprintXp?: number;
  teamId?: string;
}

export interface Challenge {
  _id: string;
  title: string;
  description?: string;
  type: 'individual' | 'team';
  teamId?: string | null;
  goal: { metric: string; target: unknown };
  reward?: { xp?: number; badgeId?: string };
  startDate: string;
  endDate: string;
  participants: string[];
  progress?: Record<string, unknown>;
  status: 'draft' | 'active' | 'completed' | 'cancelled';
}

export interface Achievement {
  _id: string;
  name: string;
  description?: string;
  icon?: string;
  condition: { type: string; threshold: unknown; scope?: string };
  xpReward: number;
  rarity?: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
}
