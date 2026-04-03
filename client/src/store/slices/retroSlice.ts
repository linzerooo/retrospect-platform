import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { api } from '../../services/api';
import type {
  Retrospective,
  RetroCard,
  GraphEdge,
  ActionItem,
  RetroStatus,
  RetroColumn,
} from '../../types';

export interface RetroParticipant {
  _id: string;
  name: string;
  avatar?: string;
  xp: number;
}

export interface RetroState {
  currentRetro: {
    id: string;
    title: string;
    description?: string;
    status: RetroStatus;
    teamId: string;
    template: string;
    columns: RetroColumn[];
    settings?: { maxVotesPerUser?: number; anonymousVoting?: boolean; rcaMaxCauseVotesPerUser?: number };
    completedAt?: string | null;
    createdAt?: string;
    /** Создатель ретро — всегда фасилитатор для этой ретроспективы */
    createdBy?: string;
  } | null;
  cards: RetroCard[];
  edges: GraphEdge[];
  actionItems: ActionItem[];
  retrosList: Retrospective[];
  participants: RetroParticipant[];
  /** Минуты для таймера этапа идеации (при переходе на ideation с сервера). */
  ideationTimerMinutes: number | null;
  /** ID карточки, которую только что добавили — открыть в режиме редактирования. */
  cardToOpenInEditMode: string | null;
  loading: boolean;
  error: string | null;
}

const initialState: RetroState = {
  currentRetro: null,
  cards: [],
  edges: [],
  actionItems: [],
  retrosList: [],
  participants: [],
  ideationTimerMinutes: null,
  cardToOpenInEditMode: null,
  loading: false,
  error: null,
};

function retroToCurrent(r: Retrospective): RetroState['currentRetro'] {
  return r
    ? {
        id: r._id,
        title: r.title,
        description: r.description,
        status: r.status,
        teamId: r.teamId,
        template: r.template,
        columns: r.columns ?? [],
        settings: r.settings,
        completedAt: r.completedAt,
        createdAt: r.createdAt,
        createdBy: r.createdBy ? String(r.createdBy) : undefined,
      }
    : null;
}

export const fetchRetro = createAsyncThunk<Retrospective, string, { rejectValue: string }>(
  'retro/fetchRetro',
  async (id, { rejectWithValue }) => {
    try {
      const res = await api.get<Retrospective>(`/retros/${id}`);
      if (!res) throw new Error('Not found');
      return res;
    } catch (e) {
      return rejectWithValue(e instanceof Error ? e.message : 'Fetch retro failed');
    }
  }
);

export const fetchRetros = createAsyncThunk<
  Retrospective[],
  { teamId?: string; status?: string } | void,
  { rejectValue: string }
>('retro/fetchRetros', async (params, { rejectWithValue }) => {
  try {
    const q = params && (params.teamId || params.status)
      ? '?' + new URLSearchParams(params as Record<string, string>).toString()
      : '';
    const res = await api.get<Retrospective[]>(`/retros${q}`);
    return res ?? [];
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Fetch retros failed');
  }
});

export const createRetro = createAsyncThunk<
  Retrospective,
  {
    title: string;
    teamId: string;
    template?: string;
    description?: string;
    settings?: Retrospective['settings'];
  },
  { rejectValue: string }
>('retro/createRetro', async (payload, { rejectWithValue }) => {
  try {
    const res = await api.post<Retrospective>('/retros', payload);
    if (!res) throw new Error('No response');
    return res;
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Create retro failed');
  }
});

export const addCard = createAsyncThunk<
  Retrospective,
  { retroId: string; text: string; columnId: string; shfCategory?: string; authorAnonymousId?: string },
  { rejectValue: string }
>('retro/addCard', async ({ retroId, ...body }, { rejectWithValue }) => {
  try {
    const res = await api.post<Retrospective>(`/retros/${retroId}/cards`, body);
    if (!res) throw new Error('No response');
    return res;
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Add card failed');
  }
});

export const updateCard = createAsyncThunk<
  Retrospective,
  { retroId: string; cardId: string; text: string; columnId?: string },
  { rejectValue: string }
>('retro/updateCard', async ({ retroId, cardId, ...body }, { rejectWithValue }) => {
  try {
    const res = await api.put<Retrospective>(`/retros/${retroId}/cards/${cardId}`, body);
    if (!res) throw new Error('No response');
    return res;
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Update card failed');
  }
});

export const deleteCard = createAsyncThunk<
  Retrospective,
  { retroId: string; cardId: string },
  { rejectValue: string }
>('retro/deleteCard', async ({ retroId, cardId }, { rejectWithValue }) => {
  try {
    const res = await api.delete<Retrospective>(`/retros/${retroId}/cards/${cardId}`);
    if (!res) throw new Error('No response');
    return res;
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Delete card failed');
  }
});

export const addEdge = createAsyncThunk<
  Retrospective,
  { retroId: string; sourceId: string; targetId: string },
  { rejectValue: string }
>('retro/addEdge', async ({ retroId, sourceId, targetId }, { rejectWithValue }) => {
  try {
    const res = await api.post<Retrospective>(`/retros/${retroId}/edges`, {
      sourceId,
      targetId,
    });
    if (!res) throw new Error('No response');
    return res;
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Add edge failed');
  }
});

export const deleteEdge = createAsyncThunk<
  Retrospective,
  { retroId: string; edgeId: string },
  { rejectValue: string }
>('retro/deleteEdge', async ({ retroId, edgeId }, { rejectWithValue }) => {
  try {
    const res = await api.delete<Retrospective>(`/retros/${retroId}/edges/${edgeId}`);
    if (!res) throw new Error('No response');
    return res;
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Delete edge failed');
  }
});

export const voteCard = createAsyncThunk<
  Retrospective,
  { retroId: string; cardId: string },
  { rejectValue: string }
>('retro/voteCard', async ({ retroId, cardId }, { rejectWithValue }) => {
  try {
    const res = await api.post<Retrospective>(`/retros/${retroId}/vote`, { cardId });
    if (!res) throw new Error('No response');
    return res;
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Vote failed');
  }
});

export const changeStage = createAsyncThunk<
  Retrospective,
  { retroId: string; stage: RetroStatus },
  { rejectValue: string }
>('retro/changeStage', async ({ retroId, stage }, { rejectWithValue }) => {
  try {
    const res = await api.put<Retrospective>(`/retros/${retroId}`, { status: stage });
    if (!res) throw new Error('No response');
    return res;
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Change stage failed');
  }
});

export const addActionItem = createAsyncThunk<
  Retrospective,
  { retroId: string; text: string; assignedTo?: string; dueDate?: string; linkedCardIds?: string[] },
  { rejectValue: string }
>('retro/addActionItem', async ({ retroId, ...body }, { rejectWithValue }) => {
  try {
    const res = await api.post<Retrospective>(`/retros/${retroId}/actions`, body);
    if (!res) throw new Error('No response');
    return res;
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Add action item failed');
  }
});

export const updateActionItem = createAsyncThunk<
  Retrospective,
  { retroId: string; actionId: string; status?: ActionItem['status']; text?: string; assignedTo?: string; dueDate?: string },
  { rejectValue: string }
>('retro/updateActionItem', async ({ retroId, actionId, ...body }, { rejectWithValue }) => {
  try {
    const res = await api.put<Retrospective>(`/retros/${retroId}/actions/${actionId}`, body);
    if (!res) throw new Error('No response');
    return res;
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Update action item failed');
  }
});

export const completeRetro = createAsyncThunk<
  Retrospective,
  string,
  { rejectValue: string }
>('retro/completeRetro', async (retroId, { rejectWithValue }) => {
  try {
    const res = await api.put<Retrospective>(`/retros/${retroId}`, { status: 'completed' });
    if (!res) throw new Error('No response');
    return res;
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Complete failed');
  }
});

export const updateRetroSettings = createAsyncThunk<
  Retrospective,
  {
    retroId: string;
    title?: string;
    description?: string;
    template?: RetroStatus;
    settings?: Retrospective['settings'];
  },
  { rejectValue: string }
>('retro/updateRetroSettings', async ({ retroId, ...body }, { rejectWithValue }) => {
  try {
    const res = await api.put<Retrospective>(`/retros/${retroId}`, body);
    if (!res) throw new Error('No response');
    return res;
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Update retro failed');
  }
});

const retroSlice = createSlice({
  name: 'retro',
  initialState,
  reducers: {
    setRetroState: (state, action: PayloadAction<Retrospective | null>) => {
      const r = action.payload;
      state.currentRetro = retroToCurrent(r ?? undefined as unknown as Retrospective);
      state.cards = r?.cards ?? [];
      state.edges = Array.isArray(r?.graph?.edges) ? r.graph.edges : [];
      state.actionItems = r?.actionItems ?? [];
    },
    setCards: (state, action: PayloadAction<RetroCard[]>) => {
      state.cards = action.payload;
    },
    addCardOptimistic: (state, action: PayloadAction<RetroCard>) => {
      state.cards.push(action.payload);
    },
    addCardFromSocket: (state, action: PayloadAction<RetroCard>) => {
      if (!state.cards.some((c) => c._id === action.payload._id)) {
        state.cards.push(action.payload);
      }
    },
    replaceCardByTempId: (state, action: PayloadAction<{ tempId: string; card: RetroCard }>) => {
      const { tempId, card } = action.payload;
      const idx = state.cards.findIndex((c) => c._id === tempId);
      if (idx !== -1) {
        state.cards[idx] = card;
      } else if (!state.cards.some((c) => c._id === card._id)) {
        state.cards.push(card);
      }
    },
    setEdges: (state, action: PayloadAction<GraphEdge[]>) => {
      state.edges = action.payload;
    },
    replaceEdgeByTempId: (state, action: PayloadAction<{ tempId: string; edge: GraphEdge }>) => {
      const { tempId, edge } = action.payload;
      const idx = state.edges.findIndex((e) => e.id === tempId);
      if (idx !== -1) {
        state.edges[idx] = edge;
      } else if (!state.edges.some((e) => e.id === edge.id)) {
        state.edges.push(edge);
      }
    },
    updateCardLocal: (state, action: PayloadAction<{ cardId: string; text?: string; columnId?: string; votes?: number; voters?: string[] }>) => {
      const card = state.cards.find((c) => c._id === action.payload.cardId);
      if (card) {
        if (action.payload.text !== undefined) card.text = action.payload.text;
        if (action.payload.columnId !== undefined) card.columnId = action.payload.columnId;
        if (action.payload.votes !== undefined) card.votes = action.payload.votes;
        if (action.payload.voters !== undefined) card.voters = action.payload.voters;
      }
    },
    removeCardLocal: (state, action: PayloadAction<string>) => {
      state.cards = state.cards.filter((c) => c._id !== action.payload);
      state.edges = state.edges.filter(
        (e) => (e.source !== action.payload && e.target !== action.payload) &&
          (e.sourceId !== action.payload && e.targetId !== action.payload)
      );
    },
    addEdgeLocal: (state, action: PayloadAction<GraphEdge>) => {
      state.edges.push(action.payload);
    },
    removeEdgeLocal: (state, action: PayloadAction<string>) => {
      state.edges = state.edges.filter((e) => e.id !== action.payload);
    },
    setVoteUpdated: (state, action: PayloadAction<{ cardId: string; votes: number; votersCount?: number }>) => {
      const card = state.cards.find((c) => c._id === action.payload.cardId);
      if (card) {
        card.votes = action.payload.votes;
      }
    },
    setStage: (state, action: PayloadAction<RetroStatus>) => {
      if (state.currentRetro) state.currentRetro.status = action.payload;
    },
    setIdeationTimerMinutes: (state, action: PayloadAction<number | null>) => {
      state.ideationTimerMinutes = action.payload;
    },
    setCardToOpenInEditMode: (state, action: PayloadAction<string | null>) => {
      state.cardToOpenInEditMode = action.payload;
    },
    setCardsRcaSelection: (state, action: PayloadAction<string[]>) => {
      const ids = new Set(action.payload);
      state.cards.forEach((c) => {
        c.selectedForRca = ids.has(c._id);
      });
    },
    updateCardRcaSelection: (state, action: PayloadAction<{ cardId: string; selectedForRca: boolean }>) => {
      const card = state.cards.find((c) => c._id === action.payload.cardId);
      if (card) card.selectedForRca = action.payload.selectedForRca;
    },
    setActionItems: (state, action: PayloadAction<ActionItem[]>) => {
      state.actionItems = action.payload;
    },
    addActionItemLocal: (state, action: PayloadAction<ActionItem>) => {
      state.actionItems.push(action.payload);
    },
    updateActionItemLocal: (state, action: PayloadAction<{ actionId: string; status?: ActionItem['status']; text?: string }>) => {
      const item = state.actionItems.find((a) => a._id === action.payload.actionId);
      if (item) {
        if (action.payload.status !== undefined) item.status = action.payload.status;
        if (action.payload.text !== undefined) item.text = action.payload.text;
      }
    },
    removeActionItemLocal: (state, action: PayloadAction<string>) => {
      state.actionItems = state.actionItems.filter((a) => a._id !== action.payload);
    },
    setCompleted: (state) => {
      if (state.currentRetro) {
        state.currentRetro.status = 'completed';
        state.currentRetro.completedAt = new Date().toISOString();
      }
    },
    clearRetro: (state) => {
      state.currentRetro = null;
      state.cards = [];
      state.edges = [];
      state.actionItems = [];
      state.participants = [];
      state.ideationTimerMinutes = null;
      state.cardToOpenInEditMode = null;
      state.error = null;
    },
    setRetroParticipants: (state, action: PayloadAction<RetroParticipant[]>) => {
      state.participants = action.payload ?? [];
    },
    setRetrosList: (state, action: PayloadAction<Retrospective[]>) => {
      state.retrosList = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchRetro.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchRetro.fulfilled, (state, { payload }) => {
        state.loading = false;
        state.currentRetro = retroToCurrent(payload);
        state.cards = payload.cards ?? [];
        state.edges = Array.isArray(payload.graph?.edges) ? payload.graph.edges : [];
        state.actionItems = payload.actionItems ?? [];
        state.error = null;
      })
      .addCase(fetchRetro.rejected, (state, { payload }) => {
        state.loading = false;
        state.error = payload ?? null;
      })
      .addCase(addCard.fulfilled, (state, { payload }) => {
        state.cards = payload.cards ?? state.cards;
      })
      .addCase(updateCard.fulfilled, (state, { payload }) => {
        state.cards = payload.cards ?? state.cards;
      })
      .addCase(deleteCard.fulfilled, (state, { payload }) => {
        state.cards = payload.cards ?? state.cards;
        state.edges = Array.isArray(payload.graph?.edges) ? payload.graph.edges : state.edges;
      })
      .addCase(addEdge.fulfilled, (state, { payload }) => {
        state.edges = Array.isArray(payload.graph?.edges) ? payload.graph.edges : state.edges;
      })
      .addCase(deleteEdge.fulfilled, (state, { payload }) => {
        state.edges = Array.isArray(payload.graph?.edges) ? payload.graph.edges : state.edges;
      })
      .addCase(voteCard.fulfilled, (state, { payload }) => {
        state.cards = payload.cards ?? state.cards;
      })
      .addCase(changeStage.fulfilled, (state, { payload }) => {
        state.currentRetro = retroToCurrent(payload);
        state.cards = payload.cards ?? state.cards;
        state.edges = Array.isArray(payload.graph?.edges) ? payload.graph.edges : state.edges;
        state.actionItems = payload.actionItems ?? state.actionItems;
      })
      .addCase(addActionItem.fulfilled, (state, { payload }) => {
        state.actionItems = payload.actionItems ?? state.actionItems;
      })
      .addCase(updateActionItem.fulfilled, (state, { payload }) => {
        state.actionItems = payload.actionItems ?? state.actionItems;
      })
      .addCase(completeRetro.fulfilled, (state, { payload }) => {
        if (state.currentRetro) {
          state.currentRetro.status = 'completed';
          state.currentRetro.completedAt = payload.completedAt ?? new Date().toISOString();
        }
      })
      .addCase(fetchRetros.fulfilled, (state, { payload }) => {
        state.retrosList = payload;
      })
      .addCase(createRetro.fulfilled, (state, { payload }) => {
        if (!state.retrosList.some((r) => r._id === payload._id)) {
          state.retrosList.unshift(payload);
        }
      })
      .addCase(updateRetroSettings.fulfilled, (state, { payload }) => {
        state.currentRetro = retroToCurrent(payload);
        state.error = null;
      });
  },
});

export const {
  setRetroState,
  setCards,
  addCardOptimistic,
  addCardFromSocket,
  replaceCardByTempId,
  setEdges,
  replaceEdgeByTempId,
  updateCardLocal,
  removeCardLocal,
  addEdgeLocal,
  removeEdgeLocal,
  setVoteUpdated,
  setStage,
  setIdeationTimerMinutes,
  setCardToOpenInEditMode,
  setCardsRcaSelection,
  updateCardRcaSelection,
  setActionItems,
  addActionItemLocal,
  updateActionItemLocal,
  removeActionItemLocal,
  setCompleted,
  clearRetro,
  setRetroParticipants,
  setRetrosList,
  clearError,
} = retroSlice.actions;

export const selectCurrentRetro = (state: { retro: RetroState }) => state.retro.currentRetro;
export const selectRetroCards = (state: { retro: RetroState }) => state.retro.cards;
export const selectRetroEdges = (state: { retro: RetroState }) => state.retro.edges;
export const selectRetroActionItems = (state: { retro: RetroState }) => state.retro.actionItems;
export const selectRetrosList = (state: { retro: RetroState }) => state.retro.retrosList;
export const selectRetroLoading = (state: { retro: RetroState }) => state.retro.loading;
export const selectRetroError = (state: { retro: RetroState }) => state.retro.error;
export const selectRetroParticipants = (state: { retro: RetroState }) => state.retro.participants;
export const selectIdeationTimerMinutes = (state: { retro: RetroState }) => state.retro.ideationTimerMinutes;
export const selectCardToOpenInEditMode = (state: { retro: RetroState }) => state.retro.cardToOpenInEditMode;

export default retroSlice.reducer;
