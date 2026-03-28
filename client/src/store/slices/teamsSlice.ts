import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { api } from '../../services/api';
import type { Team, Retrospective } from '../../types';

export interface TeamsState {
  teams: Team[];
  currentTeam: Team | null;
  teamRetros: Retrospective[];
  loading: boolean;
  error: string | null;
}

const initialState: TeamsState = {
  teams: [],
  currentTeam: null,
  teamRetros: [],
  loading: false,
  error: null,
};

export const fetchTeams = createAsyncThunk<Team[], void, { rejectValue: string }>(
  'teams/fetchTeams',
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.get<Team[]>('/teams');
      return res ?? [];
    } catch (e) {
      return rejectWithValue(e instanceof Error ? e.message : 'Fetch teams failed');
    }
  }
);

export const fetchTeamById = createAsyncThunk<Team, string, { rejectValue: string }>(
  'teams/fetchTeamById',
  async (id, { rejectWithValue }) => {
    try {
      const res = await api.get<Team>(`/teams/${id}`);
      if (!res) throw new Error('Not found');
      return res;
    } catch (e) {
      return rejectWithValue(e instanceof Error ? e.message : 'Fetch team failed');
    }
  }
);

export const createTeam = createAsyncThunk<
  Team,
  { name: string; description?: string },
  { rejectValue: string }
>('teams/createTeam', async (payload, { rejectWithValue }) => {
  try {
    const res = await api.post<Team>('/teams', payload);
    if (!res) throw new Error('No response');
    return res;
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Create team failed');
  }
});

export const updateTeam = createAsyncThunk<
  Team,
  { id: string; name?: string; description?: string },
  { rejectValue: string }
>('teams/updateTeam', async ({ id, ...body }, { rejectWithValue }) => {
  try {
    const res = await api.put<Team>(`/teams/${id}`, body);
    if (!res) throw new Error('No response');
    return res;
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Update team failed');
  }
});

export const deleteTeam = createAsyncThunk<string, string, { rejectValue: string }>(
  'teams/deleteTeam',
  async (id, { rejectWithValue }) => {
    try {
      await api.delete(`/teams/${id}`);
      return id;
    } catch (e) {
      return rejectWithValue(e instanceof Error ? e.message : 'Delete team failed');
    }
  }
);

export const inviteMember = createAsyncThunk<
  { inviteCode: string },
  string,
  { rejectValue: string }
>('teams/inviteMember', async (teamId, { rejectWithValue }) => {
  try {
    const res = await api.post<{ inviteCode: string }>(`/teams/${teamId}/invite`);
    if (!res) throw new Error('No response');
    return res;
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Invite failed');
  }
});

export const joinTeam = createAsyncThunk<Team, { inviteCode: string }, { rejectValue: string }>(
  'teams/joinTeam',
  async ({ inviteCode }, { rejectWithValue }) => {
    try {
      const res = await api.post<Team>('/teams/join', { inviteCode: inviteCode.trim() });
      if (!res) throw new Error('No response');
      return res;
    } catch (e) {
      return rejectWithValue(e instanceof Error ? e.message : 'Join failed');
    }
  }
);

export const fetchTeamRetros = createAsyncThunk<
  Retrospective[],
  string,
  { rejectValue: string }
>('teams/fetchTeamRetros', async (teamId, { rejectWithValue }) => {
  try {
    const res = await api.get<Retrospective[]>(`/teams/${teamId}/retros`);
    return res ?? [];
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Fetch team retros failed');
  }
});

const teamsSlice = createSlice({
  name: 'teams',
  initialState,
  reducers: {
    clearCurrentTeam: (state) => {
      state.currentTeam = null;
      state.teamRetros = [];
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTeams.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchTeams.fulfilled, (state, { payload }) => {
        state.loading = false;
        state.teams = payload;
        state.error = null;
      })
      .addCase(fetchTeams.rejected, (state, { payload }) => {
        state.loading = false;
        state.error = payload ?? null;
      })
      .addCase(fetchTeamById.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchTeamById.fulfilled, (state, { payload }) => {
        state.loading = false;
        state.currentTeam = payload;
        state.error = null;
      })
      .addCase(fetchTeamById.rejected, (state, { payload }) => {
        state.loading = false;
        state.currentTeam = null;
        state.error = payload ?? null;
      })
      .addCase(createTeam.fulfilled, (state, { payload }) => {
        if (!state.teams.some((t) => t._id === payload._id)) {
          state.teams.unshift(payload);
        }
      })
      .addCase(updateTeam.fulfilled, (state, { payload }) => {
        const i = state.teams.findIndex((t) => t._id === payload._id);
        if (i >= 0) state.teams[i] = payload;
        if (state.currentTeam?._id === payload._id) state.currentTeam = payload;
      })
      .addCase(deleteTeam.fulfilled, (state, { payload }) => {
        state.teams = state.teams.filter((t) => t._id !== payload);
        if (state.currentTeam?._id === payload) state.currentTeam = null;
      })
      .addCase(joinTeam.fulfilled, (state, { payload }) => {
        if (!state.teams.some((t) => t._id === payload._id)) {
          state.teams.unshift(payload);
        }
      })
      .addCase(fetchTeamRetros.fulfilled, (state, { payload }) => {
        state.teamRetros = payload;
      });
  },
});

export const { clearCurrentTeam, clearError } = teamsSlice.actions;

export const selectTeams = (state: { teams: TeamsState }) => state.teams.teams;
export const selectCurrentTeam = (state: { teams: TeamsState }) => state.teams.currentTeam;
export const selectTeamRetros = (state: { teams: TeamsState }) => state.teams.teamRetros;
export const selectTeamsLoading = (state: { teams: TeamsState }) => state.teams.loading;
export const selectTeamsError = (state: { teams: TeamsState }) => state.teams.error;

export default teamsSlice.reducer;
