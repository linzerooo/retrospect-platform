/**
 * Redux middleware: при определённых действиях отправляет события через Socket.io
 * и при первом подключении регистрирует слушатели (socketListeners).
 */

import type { Middleware } from '@reduxjs/toolkit';
import type { AnyAction } from 'redux';
import * as socketService from '../services/socket';
import { registerSocketListeners } from './socketListeners';
import { clearPending, enqueuePending } from './slices/socketSlice';

let listenersRegistered = false;

export const SOCKET_CONNECT = 'socket/connect';
export const SOCKET_DISCONNECT = 'socket/disconnect';
export const SOCKET_LEAVE_RETRO = 'socket/leaveRetro';
export const SOCKET_EMIT_CARD_ADD = 'socket/emitCardAdd';
export const SOCKET_EMIT_CARD_UPDATE = 'socket/emitCardUpdate';
export const SOCKET_EMIT_CARD_DELETE = 'socket/emitCardDelete';
export const SOCKET_EMIT_EDGE_ADD = 'socket/emitEdgeAdd';
export const SOCKET_EMIT_EDGE_DELETE = 'socket/emitEdgeDelete';
export const SOCKET_EMIT_CARD_VOTE = 'socket/emitCardVote';
export const SOCKET_EMIT_STAGE_CHANGE = 'socket/emitStageChange';
export const SOCKET_EMIT_COMPLETE = 'socket/emitComplete';

export interface SocketConnectPayload {
  retroId?: string;
}

export interface SocketEmitCardAddPayload {
  retroId: string;
  text: string;
  columnId: string;
  shfCategory?: string;
  authorAnonymousId?: string;
  isAnonymous?: boolean;
  tempId?: string;
}

export interface SocketEmitEdgeAddPayload {
  retroId: string;
  source: string;
  target: string;
  tempId?: string;
}

function emitByType(type: string, payload: Record<string, unknown>) {
  switch (type) {
    case SOCKET_EMIT_CARD_ADD:
      socketService.emitCardAdd(payload as unknown as SocketEmitCardAddPayload);
      return;
    case SOCKET_EMIT_CARD_UPDATE:
      socketService.emitCardUpdate({
        retroId: payload?.retroId as string,
        cardId: payload?.cardId as string,
        text: payload?.text as string,
      });
      return;
    case SOCKET_EMIT_CARD_DELETE:
      socketService.emitCardDelete({
        retroId: payload?.retroId as string,
        cardId: payload?.cardId as string,
      });
      return;
    case SOCKET_EMIT_EDGE_ADD:
      socketService.emitEdgeAdd(payload as unknown as SocketEmitEdgeAddPayload);
      return;
    case SOCKET_EMIT_EDGE_DELETE:
      socketService.emitEdgeDelete({
        retroId: payload?.retroId as string,
        edgeId: payload?.edgeId as string,
      });
      return;
    case SOCKET_EMIT_CARD_VOTE:
      socketService.emitCardVote({
        retroId: payload?.retroId as string,
        cardId: payload?.cardId as string,
        action: (payload?.action as 'like' | 'dislike' | 'remove') ?? 'like',
      });
      return;
    case SOCKET_EMIT_STAGE_CHANGE:
      socketService.emitStageChange({
        retroId: payload?.retroId as string,
        stage: payload?.stage as string,
      });
      return;
    case SOCKET_EMIT_COMPLETE:
      socketService.emitComplete({ retroId: payload?.retroId as string });
      return;
    default:
      return;
  }
}

const socketMiddleware: Middleware = (store) => (next) => (action) => {
  const a = action as AnyAction;
  const type = a.type as string;
  const payload = a.payload as Record<string, unknown>;

  // Flush queued socket actions on reconnect
  if (type === 'socket/setConnected' && a.payload === true) {
    const queued = store.getState().socket.pendingQueue ?? [];
    queued.forEach((q: { type: string; payload?: unknown }) => {
      emitByType(q.type, (q.payload as Record<string, unknown>) ?? {});
    });
    if (queued.length) store.dispatch(clearPending());
    return next(action);
  }

  // Disconnect socket on logout
  if (type === 'auth/logout') {
    socketService.disconnect();
    listenersRegistered = false;
    return next(action);
  }

  switch (type) {
    case SOCKET_CONNECT: {
      const token = store.getState().auth.token;
      const sock = socketService.connect(token ?? null);
      if (sock) {
        registerSocketListeners(sock, store);
        listenersRegistered = true;
      }
      const retroId = (payload as SocketConnectPayload)?.retroId;
      if (retroId) socketService.joinRetro(retroId);
      return next(action);
    }

    case SOCKET_DISCONNECT:
      socketService.disconnect();
      listenersRegistered = false;
      return next(action);

    case SOCKET_LEAVE_RETRO:
      if (payload?.retroId) socketService.leaveRetro(payload.retroId as string);
      return next(action);

    case SOCKET_EMIT_CARD_ADD:
      if (!store.getState().socket.connected) store.dispatch(enqueuePending({ type, payload }));
      else emitByType(type, payload);
      return next(action);

    case SOCKET_EMIT_CARD_UPDATE:
      if (!store.getState().socket.connected) store.dispatch(enqueuePending({ type, payload }));
      else emitByType(type, payload);
      return next(action);

    case SOCKET_EMIT_CARD_DELETE:
      if (!store.getState().socket.connected) store.dispatch(enqueuePending({ type, payload }));
      else emitByType(type, payload);
      return next(action);

    case SOCKET_EMIT_EDGE_ADD:
      if (!store.getState().socket.connected) store.dispatch(enqueuePending({ type, payload }));
      else emitByType(type, payload);
      return next(action);

    case SOCKET_EMIT_EDGE_DELETE:
      if (!store.getState().socket.connected) store.dispatch(enqueuePending({ type, payload }));
      else emitByType(type, payload);
      return next(action);

    case SOCKET_EMIT_CARD_VOTE:
      if (!store.getState().socket.connected) store.dispatch(enqueuePending({ type, payload }));
      else emitByType(type, payload);
      return next(action);

    case SOCKET_EMIT_STAGE_CHANGE:
      if (!store.getState().socket.connected) store.dispatch(enqueuePending({ type, payload }));
      else emitByType(type, payload);
      return next(action);

    case SOCKET_EMIT_COMPLETE:
      if (!store.getState().socket.connected) store.dispatch(enqueuePending({ type, payload }));
      else emitByType(type, payload);
      return next(action);

    default:
      return next(action);
  }
};

export default socketMiddleware;
