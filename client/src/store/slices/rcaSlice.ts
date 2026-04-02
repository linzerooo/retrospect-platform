import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { api } from '../../services/api';
import type { RcaCause, RcaCauseLink, RcaIdea, RcaProblemPayload, RcaProblemsResponse, RcaCategory } from '../../types';

export interface RcaState {
  problems: RcaProblemPayload[];
  categories: RcaCategory[];
  voteSettings: { maxVotesPerUser: number; userVotesUsed: number } | null;
  loading: boolean;
  error: string | null;
}

const initialState: RcaState = {
  problems: [],
  categories: [],
  voteSettings: null,
  loading: false,
  error: null,
};

function findProblemIndex(state: RcaState, problemCardId: string): number {
  return state.problems.findIndex((p) => p.card._id === problemCardId);
}

export const fetchRcaProblems = createAsyncThunk<RcaProblemsResponse, string, { rejectValue: string }>(
  'rca/fetchProblems',
  async (retroId, { rejectWithValue }) => {
    try {
      const res = await api.get<RcaProblemsResponse>(`/retros/${retroId}/rca/problems`);
      if (!res) throw new Error('Empty');
      return res;
    } catch (e) {
      return rejectWithValue(e instanceof Error ? e.message : 'RCA fetch failed');
    }
  }
);

const rcaSlice = createSlice({
  name: 'rca',
  initialState,
  reducers: {
    clearRca: () => initialState,
    setRcaProblems: (state, action: PayloadAction<RcaProblemsResponse>) => {
      state.problems = action.payload.problems ?? [];
      state.categories = action.payload.categories ?? state.categories;
      state.voteSettings = action.payload.voteSettings ?? null;
    },
    causeCreated: (state, action: PayloadAction<{ cause: RcaCause }>) => {
      const c = action.payload.cause;
      const idx = findProblemIndex(state, c.problemCardId);
      if (idx === -1) return;
      if (!state.problems[idx].causes.some((x) => x._id === c._id)) {
        state.problems[idx].causes.push({
          ...c,
          voteSummary: c.voteSummary ?? { up: 0, down: 0, byUser: {} },
          outDegree: c.outDegree ?? 0,
          isHub: c.isHub ?? false,
          hasIdeas: c.hasIdeas ?? false,
        });
      }
    },
    causeUpdated: (state, action: PayloadAction<{ cause: RcaCause }>) => {
      const c = action.payload.cause;
      const idx = findProblemIndex(state, c.problemCardId);
      if (idx === -1) return;
      const ci = state.problems[idx].causes.findIndex((x) => x._id === c._id);
      if (ci !== -1) {
        const prev = state.problems[idx].causes[ci];
        state.problems[idx].causes[ci] = { ...prev, ...c };
      }
    },
    causeCategoriesUpdated: (state, action: PayloadAction<{ causeId: string; categoryIds: string[] }>) => {
      const { causeId, categoryIds } = action.payload;
      state.problems.forEach((p) => {
        const cause = p.causes.find((c) => c._id === causeId);
        if (cause) cause.categoryIds = categoryIds;
      });
    },
    causeDeleted: (state, action: PayloadAction<{ causeId: string }>) => {
      const id = action.payload.causeId;
      state.problems.forEach((p) => {
        p.causes = p.causes.filter((c) => c._id !== id);
        p.links = p.links.filter((l) => l.fromCauseId !== id && l.toCauseId !== id);
        Object.keys(p.ideasByCause).forEach((k) => {
          if (k === id) delete p.ideasByCause[k];
        });
      });
    },
    linkCreated: (state, action: PayloadAction<{ link: RcaCauseLink }>) => {
      const link = action.payload.link;
      const fromId = link.fromCauseId;
      const toId = link.toCauseId;
      state.problems.forEach((p) => {
        const rootId = `problem-${p.card._id}`;
        const hasFrom = p.causes.some((c) => c._id === fromId) || fromId === rootId;
        const hasTo = p.causes.some((c) => c._id === toId) || toId === rootId;
        if (!hasFrom || !hasTo) return;
        if (!p.links.some((l) => l._id === link._id)) {
          p.links.push(link);
        }
        p.causes.forEach((c) => {
          if (c._id === fromId) {
            const od = (c.outDegree ?? 0) + 1;
            c.outDegree = od;
            c.isHub = od >= 2;
          }
        });
      });
    },
    linkDeleted: (state, action: PayloadAction<{ linkId: string }>) => {
      const lid = action.payload.linkId;
      state.problems.forEach((p) => {
        const link = p.links.find((l) => l._id === lid);
        p.links = p.links.filter((l) => l._id !== lid);
        if (link) {
          const fromId = link.fromCauseId;
          const c = p.causes.find((x) => x._id === fromId);
          if (c) {
            const od = Math.max(0, (c.outDegree ?? 1) - 1);
            c.outDegree = od;
            c.isHub = od >= 2;
          }
        }
      });
    },
    voteChanged: (
      state,
      action: PayloadAction<{ causeId: string; voteSummary: RcaCause['voteSummary'] }>
    ) => {
      const { causeId, voteSummary } = action.payload;
      state.problems.forEach((p) => {
        const c = p.causes.find((x) => x._id === causeId);
        if (c && voteSummary) c.voteSummary = voteSummary;
      });
    },
    ideaCreated: (state, action: PayloadAction<{ idea: RcaIdea }>) => {
      const idea = action.payload.idea;
      const cid = idea.causeId;
      state.problems.forEach((p) => {
        const has = p.causes.some((c) => c._id === cid);
        if (!has) return;
        if (!p.ideasByCause[cid]) p.ideasByCause[cid] = [];
        if (!p.ideasByCause[cid].some((i) => i._id === idea._id)) {
          p.ideasByCause[cid].push(idea);
        }
        const cause = p.causes.find((c) => c._id === cid);
        if (cause) cause.hasIdeas = true;
      });
    },
    ideaUpdated: (state, action: PayloadAction<{ idea: RcaIdea }>) => {
      const idea = action.payload.idea;
      const cid = idea.causeId;
      state.problems.forEach((p) => {
        const arr = p.ideasByCause[cid];
        if (!arr) return;
        const j = arr.findIndex((i) => i._id === idea._id);
        if (j !== -1) arr[j] = idea;
      });
    },
    categoryCreated: (state, action: PayloadAction<{ category: RcaCategory }>) => {
      if (!state.categories.some((c) => c.id === action.payload.category.id)) {
        state.categories.push(action.payload.category);
      }
      state.categories.sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
    },
    categoryUpdated: (state, action: PayloadAction<{ category: RcaCategory }>) => {
      const idx = state.categories.findIndex((c) => c.id === action.payload.category.id);
      if (idx === -1) state.categories.push(action.payload.category);
      else state.categories[idx] = action.payload.category;
      state.categories.sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
    },
    categoryDeleted: (state, action: PayloadAction<{ categoryId: string }>) => {
      state.categories = state.categories.filter((c) => c.id !== action.payload.categoryId);
      state.problems.forEach((p) => {
        p.causes.forEach((cause) => {
          cause.categoryIds = (cause.categoryIds || []).filter((id) => id !== action.payload.categoryId);
        });
      });
    },
  },
  extraReducers: (b) => {
    b.addCase(fetchRcaProblems.pending, (s) => {
      s.loading = true;
      s.error = null;
    })
      .addCase(fetchRcaProblems.fulfilled, (s, { payload }) => {
        s.loading = false;
        s.problems = payload.problems ?? [];
        s.categories = payload.categories ?? s.categories;
        s.voteSettings = payload.voteSettings ?? null;
      })
      .addCase(fetchRcaProblems.rejected, (s, { payload }) => {
        s.loading = false;
        s.error = payload ?? null;
      });
  },
});

export const {
  clearRca,
  setRcaProblems,
  causeCreated,
  causeUpdated,
  causeCategoriesUpdated,
  causeDeleted,
  linkCreated,
  linkDeleted,
  voteChanged,
  ideaCreated,
  ideaUpdated,
  categoryCreated,
  categoryUpdated,
  categoryDeleted,
} = rcaSlice.actions;

export const selectRcaProblems = (state: { rca: RcaState }) => state.rca.problems;
export const selectRcaCategories = (state: { rca: RcaState }) => state.rca.categories;
export const selectRcaVoteSettings = (state: { rca: RcaState }) => state.rca.voteSettings;
export const selectRcaLoading = (state: { rca: RcaState }) => state.rca.loading;

export default rcaSlice.reducer;
