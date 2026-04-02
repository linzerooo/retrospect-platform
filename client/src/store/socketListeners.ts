/**
 * Подписка на события Socket.io и диспатч соответствующих Redux-действий.
 * Вызывается при инициализации сокета (из middleware).
 */

import type { Socket } from 'socket.io-client';
import type { ThunkDispatch } from '@reduxjs/toolkit';
import type { AnyAction } from 'redux';
import { setConnected, setRetryCount, incrementRetryCount, setLastEvent } from './slices/socketSlice';
import {
  setRetroState,
  addCardFromSocket,
  replaceCardByTempId,
  updateCardLocal,
  removeCardLocal,
  addEdgeLocal,
  replaceEdgeByTempId,
  removeEdgeLocal,
  setEdges,
  setVoteUpdated,
  setStage,
  setCompleted,
  setRetroParticipants,
  setIdeationTimerMinutes,
  setCardToOpenInEditMode,
  setCardsRcaSelection,
  updateCardRcaSelection,
} from './slices/retroSlice';
import {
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
  fetchRcaProblems,
} from './slices/rcaSlice';
import { setRootCauses, setGraphData } from './slices/analyticsSlice';
import { setRoomUsers } from './slices/activeUsersSlice';
import { showNotification } from './slices/uiSlice';
import type { Retrospective, RetroCard, GraphEdge, ActionItem } from '../types';
import type { RootCause } from '../types';
import * as socketService from '../services/socket';

type GraphNodes = Retrospective['graph']['nodes'];

/** Привести payload retro:state от сервера к виду Retrospective */
function normalizeRetroState(payload: Record<string, unknown>): Retrospective {
  const graph = payload.graph as { nodes?: GraphNodes; edges?: GraphEdge[] } | undefined;
  const edges = Array.isArray(graph?.edges)
    ? graph.edges.map((e: GraphEdge & { id?: string }) => ({
        id: e.id ?? `${e.source}-${e.target}`,
        source: e.source ?? (e as { sourceId?: string }).sourceId ?? '',
        target: e.target ?? (e as { targetId?: string }).targetId ?? '',
      }))
    : [];
  const nodes: GraphNodes = Array.isArray(graph?.nodes) ? graph.nodes : [];

  return {
    _id: (payload.retroId as string) ?? '',
    title: (payload.title as string) ?? '',
    teamId: (payload.teamId as string) ?? '',
    template: ((payload.template as string) ?? 'custom') as Retrospective['template'],
    status: (payload.status as Retrospective['status']) ?? 'created',
    columns: (payload.columns as Retrospective['columns']) ?? [],
    cards: (payload.cards as RetroCard[]) ?? [],
    graph: { nodes, edges },
    actionItems: (payload.actionItems as ActionItem[]) ?? [],
    settings: payload.settings as Retrospective['settings'],
    completedAt: payload.completedAt as string | null | undefined,
    analysisResults: payload.analysisResults as Retrospective['analysisResults'],
    createdAt: (payload.createdAt as string) ?? new Date().toISOString(),
    createdBy: payload.createdBy != null ? String(payload.createdBy) : undefined,
  };
}

type AppThunkDispatch = ThunkDispatch<unknown, unknown, AnyAction>;

export function registerSocketListeners(sock: Socket | null, api: { dispatch: AppThunkDispatch }): void {
  const store = api;
  if (!sock) return;

  sock.off('connect');
  sock.on('connect', () => {
    store.dispatch(setConnected(true));
    store.dispatch(setRetryCount(0));
    const retroId = socketService.getCurrentRetroId();
    if (retroId) socketService.joinRetro(retroId);
  });

  sock.off('disconnect');
  sock.on('disconnect', () => {
    store.dispatch(setConnected(false));
    store.dispatch(incrementRetryCount());
  });

  sock.off('retro:state');
  sock.on('retro:state', (payload: Record<string, unknown>) => {
    store.dispatch(setLastEvent('retro:state'));
    const normalized = normalizeRetroState(payload);
    store.dispatch(setRetroState(normalized));
  });

  sock.off('retro:participants');
  sock.on('retro:participants', (payload: Array<{ _id: string; name: string; avatar?: string; xp: number }>) => {
    store.dispatch(setRetroParticipants(payload ?? []));
    store.dispatch(setRoomUsers((payload ?? []).map((p) => ({ _id: p._id, name: p.name, avatar: p.avatar, isFacilitator: false }))));
  });

  sock.off('room:users');
  sock.on('room:users', (payload: { users?: Array<{ _id: string; name: string; avatar?: string; isFacilitator: boolean }> }) => {
    store.dispatch(setRoomUsers(payload?.users ?? []));
  });

  sock.off('card:added');
  sock.on('card:added', (payload: { card: RetroCard; retroId: string }) => {
    store.dispatch(setLastEvent('card:added'));
    const tempId = socketService.getPendingCardTempId();
    if (tempId) {
      store.dispatch(replaceCardByTempId({ tempId, card: payload.card }));
      store.dispatch(setCardToOpenInEditMode(payload.card._id));
      socketService.clearPendingCardTempId();
    } else {
      store.dispatch(addCardFromSocket(payload.card));
    }
  });

  sock.off('card:updated');
  sock.on('card:updated', (payload: { cardId: string; text: string; retroId?: string }) => {
    store.dispatch(setLastEvent('card:updated'));
    store.dispatch(updateCardLocal({ cardId: payload.cardId, text: payload.text }));
  });

  sock.off('card:deleted');
  sock.on('card:deleted', (payload: { cardId: string; retroId?: string }) => {
    store.dispatch(setLastEvent('card:deleted'));
    store.dispatch(removeCardLocal(payload.cardId));
  });

  sock.off('vote:updated');
  sock.on('vote:updated', (payload: { cardId: string; votes: number; votersCount?: number }) => {
    store.dispatch(setLastEvent('vote:updated'));
    store.dispatch(setVoteUpdated({ cardId: payload.cardId, votes: payload.votes, votersCount: payload.votersCount }));
  });

  sock.off('edge:added');
  sock.on('edge:added', (payload: { edge: GraphEdge & { id?: string }; retroId?: string }) => {
    store.dispatch(setLastEvent('edge:added'));
    const edge = payload.edge;
    const normalized: GraphEdge = {
      id: edge.id ?? `${edge.source}-${edge.target}`,
      source: edge.source ?? (edge as { sourceId?: string }).sourceId ?? '',
      target: edge.target ?? (edge as { targetId?: string }).targetId ?? '',
    };
    const tempId = socketService.getPendingEdgeTempId();
    if (tempId) {
      store.dispatch(replaceEdgeByTempId({ tempId, edge: normalized }));
      socketService.clearPendingEdgeTempId();
    } else {
      store.dispatch(addEdgeLocal(normalized));
    }
  });

  sock.off('edge:deleted');
  sock.on('edge:deleted', (payload: { edgeId: string; retroId?: string }) => {
    store.dispatch(setLastEvent('edge:deleted'));
    store.dispatch(removeEdgeLocal(payload.edgeId));
  });

  sock.off('graph:updated');
  sock.on('graph:updated', (payload: { graph: { nodes?: unknown[]; edges?: GraphEdge[] }; retroId?: string }) => {
    store.dispatch(setLastEvent('graph:updated'));
    const edges = Array.isArray(payload.graph?.edges)
      ? payload.graph.edges.map((e: GraphEdge & { id?: string }) => ({
          id: e.id ?? `${e.source}-${e.target}`,
          source: e.source ?? (e as { sourceId?: string }).sourceId ?? '',
          target: e.target ?? (e as { targetId?: string }).targetId ?? '',
        }))
      : [];
    store.dispatch(setEdges(edges));
    if (payload.graph) {
      store.dispatch(setGraphData({ nodes: payload.graph.nodes ?? [], edges }));
    }
  });

  sock.off('root-causes:updated');
  sock.on('root-causes:updated', (payload: { rootCauses: RootCause[]; retroId?: string }) => {
    store.dispatch(setLastEvent('root-causes:updated'));
    store.dispatch(setRootCauses(payload.rootCauses ?? []));
  });

  sock.off('retro:stage-changed');
  sock.on('retro:stage-changed', (payload: { retroId?: string; stage: string; timerMinutes?: number }) => {
    store.dispatch(setLastEvent('retro:stage-changed'));
    store.dispatch(setStage(payload.stage as Retrospective['status']));
    if (payload.stage === 'ideation' && payload.timerMinutes != null) {
      store.dispatch(setIdeationTimerMinutes(payload.timerMinutes));
    }
    if (payload.stage === 'rca_phase' && payload.retroId) {
      store.dispatch(fetchRcaProblems(payload.retroId));
    }
  });

  sock.off('retro:completed');
  sock.on('retro:completed', (_payload: { retroId?: string; completedAt?: string }) => {
    store.dispatch(setLastEvent('retro:completed'));
    store.dispatch(setCompleted());
  });

  sock.off('rca:problems-selected');
  sock.on('rca:problems-selected', (payload: { problemIds?: string[] }) => {
    store.dispatch(setLastEvent('rca:problems-selected'));
    store.dispatch(setCardsRcaSelection(payload.problemIds ?? []));
  });

  sock.off('rca:card-selection');
  sock.on('rca:card-selection', (payload: { cardId?: string; selectedForRca?: boolean }) => {
    store.dispatch(setLastEvent('rca:card-selection'));
    if (payload.cardId != null && payload.selectedForRca != null) {
      store.dispatch(updateCardRcaSelection({ cardId: payload.cardId, selectedForRca: payload.selectedForRca }));
    }
  });

  sock.off('cause:created');
  sock.on('cause:created', (payload: { cause?: import('../types').RcaCause }) => {
    store.dispatch(setLastEvent('cause:created'));
    if (payload.cause) store.dispatch(causeCreated({ cause: payload.cause }));
  });

  sock.off('cause:updated');
  sock.on('cause:updated', (payload: { cause?: import('../types').RcaCause }) => {
    store.dispatch(setLastEvent('cause:updated'));
    if (payload.cause) store.dispatch(causeUpdated({ cause: payload.cause }));
  });

  sock.off('cause:deleted');
  sock.on('cause:deleted', (payload: { causeId?: string }) => {
    store.dispatch(setLastEvent('cause:deleted'));
    if (payload.causeId) store.dispatch(causeDeleted({ causeId: payload.causeId }));
  });

  sock.off('link:created');
  sock.on('link:created', (payload: { link?: import('../types').RcaCauseLink }) => {
    store.dispatch(setLastEvent('link:created'));
    if (payload.link) store.dispatch(linkCreated({ link: payload.link }));
  });

  sock.off('link:deleted');
  sock.on('link:deleted', (payload: { linkId?: string }) => {
    store.dispatch(setLastEvent('link:deleted'));
    if (payload.linkId) store.dispatch(linkDeleted({ linkId: payload.linkId }));
  });

  sock.off('vote:changed');
  sock.on(
    'vote:changed',
    (payload: {
      causeId?: string;
      voteSummary?: { up: number; down: number; byUser: Record<string, 1 | -1> };
    }) => {
      store.dispatch(setLastEvent('vote:changed'));
      if (payload.causeId && payload.voteSummary) {
        store.dispatch(voteChanged({ causeId: payload.causeId, voteSummary: payload.voteSummary }));
      }
    }
  );

  sock.off('idea:created');
  sock.on('idea:created', (payload: { idea?: import('../types').RcaIdea }) => {
    store.dispatch(setLastEvent('idea:created'));
    if (payload.idea) store.dispatch(ideaCreated({ idea: payload.idea }));
  });

  sock.off('idea:updated');
  sock.on('idea:updated', (payload: { idea?: import('../types').RcaIdea }) => {
    store.dispatch(setLastEvent('idea:updated'));
    if (payload.idea) store.dispatch(ideaUpdated({ idea: payload.idea }));
  });

  sock.off('category:created');
  sock.on('category:created', (payload: { category?: import('../types').RcaCategory }) => {
    store.dispatch(setLastEvent('category:created'));
    if (payload.category) store.dispatch(categoryCreated({ category: payload.category }));
  });

  sock.off('category:updated');
  sock.on('category:updated', (payload: { category?: import('../types').RcaCategory }) => {
    store.dispatch(setLastEvent('category:updated'));
    if (payload.category) store.dispatch(categoryUpdated({ category: payload.category }));
  });

  sock.off('category:deleted');
  sock.on('category:deleted', (payload: { categoryId?: string }) => {
    store.dispatch(setLastEvent('category:deleted'));
    if (payload.categoryId) store.dispatch(categoryDeleted({ categoryId: payload.categoryId }));
  });

  sock.off('card:categories:updated');
  sock.on('card:categories:updated', (payload: { causeId?: string; categoryIds?: string[] }) => {
    store.dispatch(setLastEvent('card:categories:updated'));
    if (payload.causeId) {
      store.dispatch(causeCategoriesUpdated({ causeId: payload.causeId, categoryIds: payload.categoryIds ?? [] }));
    }
  });

  sock.off('error');
  sock.on('error', (payload: { code?: string; message?: string; event?: string }) => {
    store.dispatch(setLastEvent('error'));
    store.dispatch(
      showNotification({
        type: 'error',
        message: payload.message ?? 'Ошибка соединения',
        description: payload.code,
      })
    );
  });
}
