import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { api } from '../../services/api';
import type { UserStats, Achievement, Challenge, LeaderboardEntry } from '../../types';

export interface GamificationState {
  userStats: UserStats | null;
  achievements: Achievement[];
  challenges: Challenge[];
  leaderboard: {
    global: LeaderboardEntry[];
    team: LeaderboardEntry[] | null;
    sprint: LeaderboardEntry[];
  };
  loading: boolean;
  error: string | null;
}

const initialState: GamificationState = {
  userStats: null,
  achievements: [],
  challenges: [],
  leaderboard: {
    global: [],
    team: null,
    sprint: [],
  },
  loading: false,
  error: null,
};

export const fetchUserStats = createAsyncThunk<
  UserStats,
  string,
  { rejectValue: string }
>('gamification/fetchUserStats', async (userId, { rejectWithValue }) => {
  try {
    const res = await api.get<UserStats>(`/users/${userId}/stats`);
    if (!res) throw new Error('No response');
    return res;
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Fetch stats failed');
  }
});

export const fetchAchievements = createAsyncThunk<
  Achievement[],
  void,
  { rejectValue: string }
>('gamification/fetchAchievements', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get<Achievement[]>('/achievements');
    return res ?? [];
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Fetch achievements failed');
  }
});

export const fetchChallenges = createAsyncThunk<
  Challenge[],
  void,
  { rejectValue: string }
>('gamification/fetchChallenges', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get<Challenge[]>('/challenges/active');
    return res ?? [];
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Fetch challenges failed');
  }
});

export const fetchLeaderboard = createAsyncThunk<
  { type: 'global' | 'team' | 'sprint'; data: LeaderboardEntry[]; teamId?: string },
  { type: 'global' | 'team' | 'sprint'; teamId?: string },
  { rejectValue: string }
>('gamification/fetchLeaderboard', async ({ type, teamId }, { rejectWithValue }) => {
  try {
    if (type === 'global') {
      const res = await api.get<LeaderboardEntry[]>('/leaderboard/global');
      return { type: 'global', data: res ?? [] };
    }
    if (type === 'team' && teamId) {
      const res = await api.get<LeaderboardEntry[]>(`/leaderboard/team/${teamId}`);
      return { type: 'team', data: res ?? [], teamId };
    }
    if (type === 'sprint') {
      const res = await api.get<LeaderboardEntry[]>('/leaderboard/sprint');
      return { type: 'sprint', data: res ?? [] };
    }
    return { type: 'global', data: [] };
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Fetch leaderboard failed');
  }
});

export const joinChallenge = createAsyncThunk<
  Challenge,
  string,
  { rejectValue: string }
>('gamification/joinChallenge', async (challengeId, { rejectWithValue }) => {
  try {
    const res = await api.post<Challenge>(`/challenges/${challengeId}/join`);
    if (!res) throw new Error('No response');
    return res;
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Join challenge failed');
  }
});

const gamificationSlice = createSlice({
  name: 'gamification',
  initialState,
  reducers: {
    setUserStats: (state, action) => {
      state.userStats = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchUserStats.fulfilled, (state, { payload }) => {
        state.userStats = payload;
      })
      .addCase(fetchAchievements.fulfilled, (state, { payload }) => {
        state.achievements = payload;
      })
      .addCase(fetchChallenges.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchChallenges.fulfilled, (state, { payload }) => {
        state.loading = false;
        state.challenges = payload;
      })
      .addCase(fetchChallenges.rejected, (state, { payload }) => {
        state.loading = false;
        state.error = payload ?? null;
      })
      .addCase(fetchLeaderboard.fulfilled, (state, { payload }) => {
        if (payload.type === 'global') state.leaderboard.global = payload.data;
        if (payload.type === 'team') state.leaderboard.team = payload.data;
        if (payload.type === 'sprint') state.leaderboard.sprint = payload.data;
      })
      .addCase(joinChallenge.fulfilled, (state, { payload }) => {
        if (!state.challenges.some((c) => c._id === payload._id)) {
          state.challenges.push(payload);
        }
      });
  },
});

export const { setUserStats, clearError } = gamificationSlice.actions;

export const selectUserStats = (state: { gamification: GamificationState }) => state.gamification.userStats;
export const selectAchievements = (state: { gamification: GamificationState }) => state.gamification.achievements;
export const selectChallenges = (state: { gamification: GamificationState }) => state.gamification.challenges;
export const selectLeaderboardGlobal = (state: { gamification: GamificationState }) => state.gamification.leaderboard.global;
export const selectLeaderboardTeam = (state: { gamification: GamificationState }) => state.gamification.leaderboard.team;
export const selectLeaderboardSprint = (state: { gamification: GamificationState }) => state.gamification.leaderboard.sprint;
export const selectGamificationLoading = (state: { gamification: GamificationState }) => state.gamification.loading;
export const selectGamificationError = (state: { gamification: GamificationState }) => state.gamification.error;

export default gamificationSlice.reducer;
