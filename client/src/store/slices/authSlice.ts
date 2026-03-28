import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { api } from '../../services/api';
import type { User } from '../../types';

export interface AuthState {
  user: User | null;
  token: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  error: string | null;
}

const initialState: AuthState = {
  user: null,
  token: localStorage.getItem('accessToken'),
  refreshToken: localStorage.getItem('refreshToken'),
  isAuthenticated: !!localStorage.getItem('accessToken'),
  loading: false,
  error: null,
};

const persistTokens = (access: string | null, refresh: string | null) => {
  if (access) localStorage.setItem('accessToken', access);
  else localStorage.removeItem('accessToken');
  if (refresh) localStorage.setItem('refreshToken', refresh);
  else localStorage.removeItem('refreshToken');
};

export const login = createAsyncThunk<
  { user: User; accessToken: string; refreshToken?: string; expiresIn?: number },
  { email: string; password: string },
  { rejectValue: string }
>('auth/login', async (payload, { rejectWithValue }) => {
  try {
    const res = await api.post<{ user: User; accessToken: string; refreshToken?: string; expiresIn?: number }>(
      '/auth/login',
      payload
    );
    return res!;
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Login failed');
  }
});

export const register = createAsyncThunk<
  { user: User; accessToken: string; refreshToken?: string; expiresIn?: number },
  { email: string; password: string; name: string },
  { rejectValue: string }
>('auth/register', async (payload, { rejectWithValue }) => {
  try {
    const res = await api.post<{ user: User; accessToken: string; refreshToken?: string; expiresIn?: number }>(
      '/auth/register',
      payload
    );
    return res!;
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Register failed');
  }
});

export const refreshToken = createAsyncThunk<
  { user: User; accessToken: string; refreshToken?: string; expiresIn?: number },
  void,
  { rejectValue: string }
>('auth/refreshToken', async (_, { getState, rejectWithValue }) => {
  const state = getState() as { auth: AuthState };
  const ref = state.auth.refreshToken;
  if (!ref) return rejectWithValue('No refresh token');
  try {
    const res = await api.post<{ user: User; accessToken: string; refreshToken?: string; expiresIn?: number }>(
      '/auth/refresh-token',
      { refreshToken: ref }
    );
    return res!;
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Refresh failed');
  }
});

export const fetchMe = createAsyncThunk<User, void, { rejectValue: string }>(
  'auth/fetchMe',
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.get<User>('/auth/me');
      return res!;
    } catch (e) {
      return rejectWithValue(e instanceof Error ? e.message : 'Fetch me failed');
    }
  }
);

export const updateProfile = createAsyncThunk<
  User,
  { userId: string; name?: string; avatar?: string; settings?: User['settings'] },
  { rejectValue: string }
>('auth/updateProfile', async ({ userId, ...body }, { rejectWithValue }) => {
  try {
    const res = await api.put<User>(`/users/${userId}`, body);
    return res!;
  } catch (e) {
    return rejectWithValue(e instanceof Error ? e.message : 'Update failed');
  }
});

export const forgotPassword = createAsyncThunk<void, { email: string }, { rejectValue: string }>(
  'auth/forgotPassword',
  async (payload, { rejectWithValue }) => {
    try {
      await api.post('/auth/forgot-password', payload);
    } catch (e) {
      return rejectWithValue(e instanceof Error ? e.message : 'Failed');
    }
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setTokens: (
      state,
      action: PayloadAction<{ accessToken: string; refreshToken?: string | null; user?: User | null }>
    ) => {
      state.token = action.payload.accessToken;
      if (action.payload.refreshToken !== undefined) state.refreshToken = action.payload.refreshToken;
      if (action.payload.user !== undefined) state.user = action.payload.user;
      state.isAuthenticated = true;
      state.error = null;
      persistTokens(action.payload.accessToken, action.payload.refreshToken ?? state.refreshToken);
    },
    logout: (state) => {
      state.user = null;
      state.token = null;
      state.refreshToken = null;
      state.isAuthenticated = false;
      state.error = null;
      persistTokens(null, null);
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(login.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(login.fulfilled, (state, { payload }) => {
        state.loading = false;
        state.user = payload.user;
        state.token = payload.accessToken;
        state.refreshToken = payload.refreshToken ?? state.refreshToken;
        state.isAuthenticated = true;
        state.error = null;
        persistTokens(payload.accessToken, payload.refreshToken ?? null);
      })
      .addCase(login.rejected, (state, { payload }) => {
        state.loading = false;
        state.error = payload ?? null;
      })
      .addCase(register.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(register.fulfilled, (state, { payload }) => {
        state.loading = false;
        state.user = payload.user;
        state.token = payload.accessToken;
        state.refreshToken = payload.refreshToken ?? state.refreshToken;
        state.isAuthenticated = true;
        state.error = null;
        persistTokens(payload.accessToken, payload.refreshToken ?? null);
      })
      .addCase(register.rejected, (state, { payload }) => {
        state.loading = false;
        state.error = payload ?? null;
      })
      .addCase(refreshToken.fulfilled, (state, { payload }) => {
        state.user = payload.user;
        state.token = payload.accessToken;
        state.refreshToken = payload.refreshToken ?? state.refreshToken;
        state.isAuthenticated = true;
        persistTokens(payload.accessToken, payload.refreshToken ?? null);
      })
      .addCase(refreshToken.rejected, (state) => {
        state.token = null;
        state.refreshToken = null;
        state.user = null;
        state.isAuthenticated = false;
        persistTokens(null, null);
      })
      .addCase(fetchMe.fulfilled, (state, { payload }) => {
        state.user = payload;
        state.isAuthenticated = true;
      })
      .addCase(fetchMe.rejected, (state) => {
        state.user = null;
        state.isAuthenticated = false;
      })
      .addCase(updateProfile.fulfilled, (state, { payload }) => {
        state.user = payload;
      });
  },
});

export const { setTokens, logout, clearError } = authSlice.actions;

export const selectAuth = (state: { auth: AuthState }) => state.auth;
export const selectUser = (state: { auth: AuthState }) => state.auth.user;
export const selectToken = (state: { auth: AuthState }) => state.auth.token;
export const selectIsAuthenticated = (state: { auth: AuthState }) => state.auth.isAuthenticated;
export const selectAuthLoading = (state: { auth: AuthState }) => state.auth.loading;
export const selectAuthError = (state: { auth: AuthState }) => state.auth.error;

export default authSlice.reducer;
