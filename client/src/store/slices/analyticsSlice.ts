import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { api } from '../../services/api';
import type { RootCause } from '../../types';

export interface GraphData {
  nodes: Array<{ id: string; [key: string]: unknown }>;
  edges: Array<{ id: string; source: string; target: string }>;
}

export interface TrendItem {
  period: string;
  value: number;
  label?: string;
}

export interface AnalyticsState {
  rootCauses: RootCause[];
  graphData: GraphData | null;
  trends: TrendItem[];
  loading: boolean;
  error: string | null;
}

const initialState: AnalyticsState = {
  rootCauses: [],
  graphData: null,
  trends: [],
  loading: false,
  error: null,
};

export const fetchRootCauses = createAsyncThunk<
  RootCause[],
  string,
  { rejectValue: string }
>('analytics/fetchRootCauses', async (retroId, { rejectWithValue }) => {
  try {
    const res = await api.get<RootCause[]>(`/retros/${retroId}/analysis/root-causes`);
    return res ?? [];
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Fetch root causes failed');
  }
});

export const fetchGraphData = createAsyncThunk<
  GraphData,
  string,
  { rejectValue: string }
>('analytics/fetchGraphData', async (retroId, { rejectWithValue }) => {
  try {
    const res = await api.get<GraphData>(`/retros/${retroId}/analysis/graph`);
    if (!res) throw new Error('No response');
    return res;
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Fetch graph failed');
  }
});

export const fetchTrends = createAsyncThunk<
  TrendItem[],
  { teamId: string },
  { rejectValue: string }
>('analytics/fetchTrends', async ({ teamId }, { rejectWithValue }) => {
  try {
    const res = await api.get<Record<string, number>>(`/teams/${teamId}/analytics`);
    if (!res) return [];
    return [{ period: 'all', value: res.totalRetros ?? 0, label: 'Ретроспектив' }];
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Fetch trends failed');
  }
});

const analyticsSlice = createSlice({
  name: 'analytics',
  initialState,
  reducers: {
    setRootCauses: (state, action) => {
      state.rootCauses = action.payload;
    },
    setGraphData: (state, action) => {
      state.graphData = action.payload;
    },
    clearAnalytics: (state) => {
      state.rootCauses = [];
      state.graphData = null;
      state.trends = [];
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchRootCauses.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchRootCauses.fulfilled, (state, { payload }) => {
        state.loading = false;
        state.rootCauses = payload;
        state.error = null;
      })
      .addCase(fetchRootCauses.rejected, (state, { payload }) => {
        state.loading = false;
        state.error = payload ?? null;
      })
      .addCase(fetchGraphData.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchGraphData.fulfilled, (state, { payload }) => {
        state.loading = false;
        state.graphData = payload;
      })
      .addCase(fetchGraphData.rejected, (state, { payload }) => {
        state.loading = false;
        state.error = payload ?? null;
      })
      .addCase(fetchTrends.fulfilled, (state, { payload }) => {
        state.trends = payload;
      });
  },
});

export const { setRootCauses, setGraphData, clearAnalytics, clearError } = analyticsSlice.actions;

export const selectRootCauses = (state: { analytics: AnalyticsState }) => state.analytics.rootCauses;
export const selectGraphData = (state: { analytics: AnalyticsState }) => state.analytics.graphData;
export const selectTrends = (state: { analytics: AnalyticsState }) => state.analytics.trends;
export const selectAnalyticsLoading = (state: { analytics: AnalyticsState }) => state.analytics.loading;
export const selectAnalyticsError = (state: { analytics: AnalyticsState }) => state.analytics.error;

export default analyticsSlice.reducer;
