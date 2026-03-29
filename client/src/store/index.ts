import { configureStore } from '@reduxjs/toolkit';
import { setApiAuthHandlers, setApiTokenGetter } from '../services/api';
import authReducer from './slices/authSlice';
import teamsReducer from './slices/teamsSlice';
import retroReducer from './slices/retroSlice';
import analyticsReducer from './slices/analyticsSlice';
import gamificationReducer from './slices/gamificationSlice';
import uiReducer from './slices/uiSlice';
import socketReducer from './slices/socketSlice';
import activeUsersReducer from './slices/activeUsersSlice';
import rcaReducer from './slices/rcaSlice';
import socketMiddleware from './socketMiddleware';
import errorMiddleware from './errorMiddleware';
import { logout, setTokens } from './slices/authSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    teams: teamsReducer,
    retro: retroReducer,
    analytics: analyticsReducer,
    gamification: gamificationReducer,
  ui: uiReducer,
  socket: socketReducer,
  activeUsers: activeUsersReducer,
  rca: rcaReducer,
  },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(socketMiddleware, errorMiddleware),
});

setApiTokenGetter(() => store.getState().auth.token);
setApiAuthHandlers({
  getRefreshToken: () => store.getState().auth.refreshToken,
  onTokenRefreshed: (accessToken, refreshToken) => {
    store.dispatch(setTokens({ accessToken, refreshToken }));
  },
  onUnauthorized: () => {
    store.dispatch(logout());
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
