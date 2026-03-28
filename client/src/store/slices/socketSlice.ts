import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface SocketState {
  connected: boolean;
  retryCount: number;
  lastEvent: string | null;
  lastEventAt: number | null;
  pendingQueue: Array<{ type: string; payload?: unknown }>;
}

const initialState: SocketState = {
  connected: false,
  retryCount: 0,
  lastEvent: null,
  lastEventAt: null,
  pendingQueue: [],
};

const socketSlice = createSlice({
  name: 'socket',
  initialState,
  reducers: {
    setConnected: (state, action: PayloadAction<boolean>) => {
      state.connected = action.payload;
      if (action.payload) state.retryCount = 0;
    },
    setRetryCount: (state, action: PayloadAction<number>) => {
      state.retryCount = action.payload;
    },
    incrementRetryCount: (state) => {
      state.retryCount += 1;
    },
    setLastEvent: (state, action: PayloadAction<string>) => {
      state.lastEvent = action.payload;
      state.lastEventAt = Date.now();
    },
    enqueuePending: (state, action: PayloadAction<{ type: string; payload?: unknown }>) => {
      state.pendingQueue.push(action.payload);
      if (state.pendingQueue.length > 100) state.pendingQueue.shift();
    },
    clearPending: (state) => {
      state.pendingQueue = [];
    },
  },
});

export const { setConnected, setRetryCount, incrementRetryCount, setLastEvent, enqueuePending, clearPending } =
  socketSlice.actions;

export const selectSocketConnected = (state: { socket: SocketState }) => state.socket.connected;
export const selectSocketRetryCount = (state: { socket: SocketState }) => state.socket.retryCount;
export const selectLastEvent = (state: { socket: SocketState }) => state.socket.lastEvent;
export const selectSocketPendingQueue = (state: { socket: SocketState }) => state.socket.pendingQueue;

export default socketSlice.reducer;
