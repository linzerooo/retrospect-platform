/**
 * WebSocket (Socket.io) сервис для реального времени.
 * Подключение с JWT, комната ретроспективы, эмит событий, переподключение.
 */

import { io, Socket } from 'socket.io-client';

const SOCKET_URL =
  process.env.REACT_APP_WS_URL ||
  process.env.REACT_APP_API_URL ||
  'http://localhost:5000';

let socket: Socket | null = null;
let currentRetroId: string | null = null;
/** Токен, с которым было установлено текущее соединение (для переподключения при смене пользователя). */
let lastConnectedToken: string | null = null;

/** Временный id карточки до ответа сервера — для подмены на серверный _id */
let pendingCardTempId: string | null = null;
let pendingEdgeTempId: string | null = null;

export function getSocket(): Socket | null {
  return socket;
}

export function isConnected(): boolean {
  return socket?.connected ?? false;
}

export function getCurrentRetroId(): string | null {
  return currentRetroId;
}

export function setPendingCardTempId(id: string | null): void {
  pendingCardTempId = id;
}

export function getPendingCardTempId(): string | null {
  return pendingCardTempId;
}

export function clearPendingCardTempId(): void {
  pendingCardTempId = null;
}

export function setPendingEdgeTempId(id: string | null): void {
  pendingEdgeTempId = id;
}

export function getPendingEdgeTempId(): string | null {
  return pendingEdgeTempId;
}

export function clearPendingEdgeTempId(): void {
  pendingEdgeTempId = null;
}

/**
 * Инициализация соединения с JWT.
 * Переподключение при обрыве обрабатывает Socket.io (reconnection: true).
 */
export function connect(token: string | null): Socket | null {
  if (!token) return null;
  if (socket?.connected && lastConnectedToken === token) return socket;
  if (socket?.connected && lastConnectedToken !== token) disconnect();

  disconnect();

  lastConnectedToken = token;
  socket = io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    timeout: 20000,
  });

  return socket;
}

export function disconnect(): void {
  if (socket) {
    if (currentRetroId) {
      socket.emit('leave-retro', { retroId: currentRetroId });
      currentRetroId = null;
    }
    socket.disconnect();
    socket = null;
  }
  lastConnectedToken = null;
  pendingCardTempId = null;
  pendingEdgeTempId = null;
}

/**
 * Подключиться к комнате ретроспективы. После этого сервер пришлёт retro:state.
 */
export function joinRetro(retroId: string): void {
  if (!socket) return;
  currentRetroId = retroId;
  socket.emit('join-retro', { retroId });
}

/**
 * Покинуть комнату ретроспективы.
 */
export function leaveRetro(retroId: string): void {
  if (!socket) return;
  socket.emit('leave-retro', { retroId });
  if (currentRetroId === retroId) currentRetroId = null;
}

// ——— Эмит событий (клиент → сервер) ———

export function emitCardAdd(payload: {
  retroId: string;
  text: string;
  columnId: string;
  shfCategory?: string;
  authorAnonymousId?: string;
  isAnonymous?: boolean;
  tempId?: string;
}): void {
  if (payload.tempId) setPendingCardTempId(payload.tempId);
  socket?.emit('card:add', {
    retroId: payload.retroId,
    text: payload.text,
    columnId: payload.columnId,
    shfCategory: payload.shfCategory,
    authorAnonymousId: payload.authorAnonymousId,
    isAnonymous: payload.isAnonymous,
  });
}

export function emitCardUpdate(payload: { retroId: string; cardId: string; text: string }): void {
  socket?.emit('card:update', payload);
}

export function emitCardDelete(payload: { retroId: string; cardId: string }): void {
  socket?.emit('card:delete', payload);
}

export function emitEdgeAdd(payload: {
  retroId: string;
  source: string;
  target: string;
  tempId?: string;
}): void {
  if (payload.tempId) setPendingEdgeTempId(payload.tempId);
  socket?.emit('edge:add', {
    retroId: payload.retroId,
    source: payload.source,
    target: payload.target,
  });
}

export function emitEdgeDelete(payload: { retroId: string; edgeId: string }): void {
  socket?.emit('edge:delete', payload);
}

export function emitCardVote(payload: {
  retroId: string;
  cardId: string;
  action: 'like' | 'dislike' | 'remove';
}): void {
  socket?.emit('card:vote', payload);
}

export function emitStageChange(payload: { retroId: string; stage: string }): void {
  socket?.emit('retro:stage-change', payload);
}

export function emitComplete(payload: { retroId: string }): void {
  socket?.emit('retro:complete', payload);
}
