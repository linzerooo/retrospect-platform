/**
 * Активные пользователи в комнате ретроспективы (онлайн).
 * Обновляется по событию room:users от сервера.
 */

import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface ActiveUser {
  _id: string;
  name: string;
  avatar?: string;
  isFacilitator: boolean;
}

export interface ActiveUsersState {
  users: ActiveUser[];
}

const initialState: ActiveUsersState = {
  users: [],
};

const activeUsersSlice = createSlice({
  name: 'activeUsers',
  initialState,
  reducers: {
    setRoomUsers: (state, action: PayloadAction<ActiveUser[]>) => {
      state.users = action.payload ?? [];
    },
    clearRoomUsers: (state) => {
      state.users = [];
    },
  },
});

export const { setRoomUsers, clearRoomUsers } = activeUsersSlice.actions;
export const selectActiveUsers = (state: { activeUsers: ActiveUsersState }) => state.activeUsers.users;
export default activeUsersSlice.reducer;
