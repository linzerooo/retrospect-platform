const mongoose = require('mongoose');
const { Retrospective, Team, User } = require('../models');
const xpService = require('../services/xpService');
const { getDefaultColumnsForTemplate } = require('../utils/templateColumns');

const VALID_STAGES = ['created', 'ideation', 'linking', 'voting', 'rca_phase', 'analysis', 'completed'];

/** retroId -> Map(socketId -> userId) для рассылки списка участников. */
const roomParticipants = new Map();

function roomName(retroId) {
  return `retro:${retroId}`;
}

async function broadcastParticipants(io, retroId) {
  const bySocket = roomParticipants.get(retroId);
  if (!bySocket || bySocket.size === 0) {
    io.to(roomName(retroId)).emit('retro:participants', []);
    return;
  }
  const userIds = [...new Set(bySocket.values())].filter(Boolean);
  const objectIds = userIds
    .filter((id) => mongoose.Types.ObjectId.isValid(id))
    .map((id) => new mongoose.Types.ObjectId(id));
  if (objectIds.length === 0) {
    io.to(roomName(retroId)).emit('retro:participants', []);
    return;
  }
  const users = await User.find({ _id: { $in: objectIds } })
    .select('name avatar stats.xp')
    .lean();
  const byId = new Map(users.map((u) => [u._id.toString(), u]));
  const list = objectIds.map((oid) => {
    const u = byId.get(oid.toString());
    return {
      _id: oid.toString(),
      name: (u && u.name) || '',
      avatar: (u && u.avatar) || '',
      xp: (u && u.stats && u.stats.xp) || 0,
    };
  });
  io.to(roomName(retroId)).emit('retro:participants', list);
}

/**
 * Рассылает в комнату актуальный список активных пользователей (room:users).
 * Формат: { users: [{ _id, name, avatar, isFacilitator }] }
 */
async function broadcastRoomUsers(io, retroId) {
  const bySocket = roomParticipants.get(retroId);
  if (!bySocket || bySocket.size === 0) {
    io.to(roomName(retroId)).emit('room:users', { users: [] });
    return;
  }
  const userIds = [...new Set(bySocket.values())].filter(Boolean);
  const objectIds = userIds
    .filter((id) => mongoose.Types.ObjectId.isValid(id))
    .map((id) => new mongoose.Types.ObjectId(id));
  if (objectIds.length === 0) {
    io.to(roomName(retroId)).emit('room:users', { users: [] });
    return;
  }
  const [retro, users] = await Promise.all([
    Retrospective.findById(retroId).select('createdBy').lean(),
    User.find({ _id: { $in: objectIds } }).select('name avatar role').lean(),
  ]);
  const createdById = retro?.createdBy?.toString() || null;
  const byId = new Map(users.map((u) => [u._id.toString(), u]));
  const list = objectIds.map((oid) => {
    const u = byId.get(oid.toString());
    const idStr = oid.toString();
    const isFacilitator =
      (createdById && createdById === idStr) ||
      (u && Array.isArray(u.role) && (u.role.includes('facilitator') || u.role.includes('admin')));
    return {
      _id: idStr,
      name: (u && u.name) || '',
      avatar: (u && u.avatar) || '',
      isFacilitator: !!isFacilitator,
    };
  });
  io.to(roomName(retroId)).emit('room:users', { users: list });
}

function emitError(socket, code, message, event) {
  socket.emit('error', { code, message, event });
}

/**
 * Check if user has access to retro (member of team). Returns { retro, team, allowed }.
 */
async function checkRetroAccess(retroId, userId) {
  if (!retroId || !userId || !mongoose.Types.ObjectId.isValid(retroId)) {
    return { retro: null, team: null, allowed: false };
  }
  const retro = await Retrospective.findById(retroId);
  if (!retro) return { retro: null, team: null, allowed: false };
  const team = await Team.findById(retro.teamId);
  if (!team) return { retro, team: null, allowed: false };
  const isMember =
    team.ownerId?.toString() === userId ||
    (team.memberIds || []).some((m) => m && m.toString() === userId);
  return { retro, team, allowed: isMember };
}

/**
 * Check if user is facilitator: creator of retro, or has role facilitator/admin.
 */
async function isFacilitator(retro, userId) {
  if (retro.createdBy && retro.createdBy.toString() === userId) return true;
  const user = await User.findById(userId).select('role').lean();
  return user && Array.isArray(user.role) && (user.role.includes('facilitator') || user.role.includes('admin'));
}

function toRetroState(retro) {
  return {
    retroId: retro._id.toString(),
    teamId: retro.teamId ? retro.teamId.toString() : undefined,
    title: retro.title,
    status: retro.status,
    columns: retro.columns || [],
    cards: retro.cards || [],
    graph: retro.graph || { nodes: [], edges: [] },
    actionItems: retro.actionItems || [],
    settings: retro.settings || {},
    analysisResults: retro.analysisResults || {},
    completedAt: retro.completedAt,
    createdAt: retro.createdAt,
    createdBy: retro.createdBy ? retro.createdBy.toString() : undefined,
    template: retro.template,
  };
}

function registerHandlers(io, socket) {
  // --- join-retro ---
  socket.on('join-retro', async (data) => {
    const rawRetroId = data?.retroId;
    const retroId = rawRetroId != null ? String(rawRetroId).trim() : '';
    if (!retroId) {
      emitError(socket, 'VALIDATION_ERROR', 'retroId is required', 'join-retro');
      return;
    }
    const userId = socket.userId;
    if (!userId) {
      emitError(socket, 'UNAUTHORIZED', 'Not authenticated', 'join-retro');
      return;
    }
    try {
      const { retro, allowed } = await checkRetroAccess(retroId, userId);
      if (!retro) {
        emitError(socket, 'NOT_FOUND', 'Retrospective not found', 'join-retro');
        return;
      }
      if (!allowed) {
        emitError(socket, 'FORBIDDEN', 'Access denied to this retrospective', 'join-retro');
        return;
      }
      const room = roomName(retroId);
      await socket.join(room);
      if (!roomParticipants.has(retroId)) roomParticipants.set(retroId, new Map());
      roomParticipants.get(retroId).set(socket.id, String(userId));
      if (!socket.retroIds) socket.retroIds = new Set();
      socket.retroIds.add(retroId);
      const state = toRetroState(retro);
      if (!state.columns || state.columns.length === 0) {
        state.columns = getDefaultColumnsForTemplate(retro.template || 'starfish');
      }
      socket.emit('retro:state', state);
      await broadcastParticipants(io, retroId);
      await broadcastRoomUsers(io, retroId);
    } catch (err) {
      console.error('join-retro error:', err);
      emitError(socket, 'SERVER_ERROR', err.message || 'Server error', 'join-retro');
    }
  });

  // --- leave-retro ---
  socket.on('leave-retro', async (data) => {
    const { retroId } = data || {};
    if (!retroId) return;
    const room = roomName(retroId);
    await socket.leave(room);
    const bySocket = roomParticipants.get(retroId);
    if (bySocket) {
      bySocket.delete(socket.id);
      if (socket.retroIds) socket.retroIds.delete(retroId);
      await broadcastParticipants(io, retroId);
      await broadcastRoomUsers(io, retroId);
    }
  });

  // --- card:add ---
  socket.on('card:add', async (data) => {
    const { retroId, text, columnId, shfCategory, authorAnonymousId, isAnonymous: reqAnonymous } = data || {};
    if (!retroId || !text || !columnId) {
      emitError(socket, 'VALIDATION_ERROR', 'retroId, text and columnId are required', 'card:add');
      return;
    }
    const userId = socket.userId;
    try {
      const { retro, allowed } = await checkRetroAccess(retroId, userId);
      if (!retro || !allowed) {
        emitError(socket, allowed ? 'NOT_FOUND' : 'FORBIDDEN', allowed ? 'Retrospective not found' : 'Access denied', 'card:add');
        return;
      }
      if (retro.status === 'completed') {
        emitError(socket, 'FORBIDDEN', 'Cannot add cards to completed retrospective', 'card:add');
        return;
      }
      const allowAnonymous = !!retro.settings?.anonymousVoting;
      const isAnonymous = allowAnonymous && !!reqAnonymous;
      const cardData = {
        text: String(text).trim(),
        columnId,
        authorAnonymousId: authorAnonymousId || '',
        shfCategory: shfCategory || '',
        isAnonymous,
        votes: 0,
        voters: [],
      };
      if (!isAnonymous) {
        cardData.authorId = userId;
        const author = await User.findById(userId).select('name').lean();
        cardData.authorName = (author && author.name) || '';
      }
      retro.cards.push(cardData);
      await retro.save();
      const card = retro.cards[retro.cards.length - 1];
      const cardObj = card.toObject ? card.toObject() : card;
      cardObj._id = cardObj._id.toString();
      if (cardObj.authorId) cardObj.authorId = cardObj.authorId.toString();
      if (cardObj.voters) cardObj.voters = (cardObj.voters || []).map((v) => (v && v.toString ? v.toString() : v));
      if (cardObj.createdAt && typeof cardObj.createdAt.toISOString === 'function') cardObj.createdAt = cardObj.createdAt.toISOString();
      if (retro.settings?.gamificationEnabled && !isAnonymous) {
        await xpService.awardXp(userId, 'create_card', { retroId });
      }
      io.to(roomName(retroId)).emit('card:added', { card: cardObj, retroId });
    } catch (err) {
      console.error('card:add error:', err);
      emitError(socket, 'SERVER_ERROR', err.message || 'Server error', 'card:add');
    }
  });

  // --- card:update ---
  socket.on('card:update', async (data) => {
    const { retroId, cardId, text } = data || {};
    if (!retroId || !cardId || text === undefined) {
      emitError(socket, 'VALIDATION_ERROR', 'retroId, cardId and text are required', 'card:update');
      return;
    }
    const userId = socket.userId;
    try {
      const { retro, allowed } = await checkRetroAccess(retroId, userId);
      if (!retro || !allowed) {
        emitError(socket, allowed ? 'NOT_FOUND' : 'FORBIDDEN', allowed ? 'Retrospective not found' : 'Access denied', 'card:update');
        return;
      }
      const card = retro.cards.id(cardId);
      if (!card) {
        emitError(socket, 'NOT_FOUND', 'Card not found', 'card:update');
        return;
      }
      card.text = String(text).trim();
      await retro.save();
      io.to(roomName(retroId)).emit('card:updated', { cardId, text: card.text, retroId });
    } catch (err) {
      console.error('card:update error:', err);
      emitError(socket, 'SERVER_ERROR', err.message || 'Server error', 'card:update');
    }
  });

  // --- card:delete ---
  socket.on('card:delete', async (data) => {
    const { retroId, cardId } = data || {};
    if (!retroId || !cardId) {
      emitError(socket, 'VALIDATION_ERROR', 'retroId and cardId are required', 'card:delete');
      return;
    }
    const userId = socket.userId;
    try {
      const { retro, allowed } = await checkRetroAccess(retroId, userId);
      if (!retro || !allowed) {
        emitError(socket, allowed ? 'NOT_FOUND' : 'FORBIDDEN', allowed ? 'Retrospective not found' : 'Access denied', 'card:delete');
        return;
      }
      const card = retro.cards.id(cardId);
      if (!card) {
        emitError(socket, 'NOT_FOUND', 'Card not found', 'card:delete');
        return;
      }
      const isFac = await isFacilitator(retro, userId);
      const isAuthor = card.authorId && card.authorId.toString() === userId;
      if (!isFac && !isAuthor) {
        emitError(socket, 'FORBIDDEN', 'You can delete only your own cards', 'card:delete');
        return;
      }
      card.deleteOne();
      const edges = Array.isArray(retro.graph?.edges) ? retro.graph.edges : [];
      retro.graph = retro.graph || {};
      retro.graph.edges = edges.filter(
        (e) => (e.source || e.sourceId) !== cardId && (e.target || e.targetId) !== cardId
      );
      await retro.save();
      io.to(roomName(retroId)).emit('card:deleted', { cardId, retroId });
    } catch (err) {
      console.error('card:delete error:', err);
      emitError(socket, 'SERVER_ERROR', err.message || 'Server error', 'card:delete');
    }
  });

  // --- edge:add ---
  socket.on('edge:add', async (data) => {
    const { retroId, source, target } = data || {};
    if (!retroId || !source || !target) {
      emitError(socket, 'VALIDATION_ERROR', 'retroId, source and target are required', 'edge:add');
      return;
    }
    const userId = socket.userId;
    try {
      const { retro, allowed } = await checkRetroAccess(retroId, userId);
      if (!retro || !allowed) {
        emitError(socket, allowed ? 'NOT_FOUND' : 'FORBIDDEN', allowed ? 'Retrospective not found' : 'Access denied', 'edge:add');
        return;
      }
      const hasSource = retro.cards.some((c) => c._id && c._id.toString() === source);
      const hasTarget = retro.cards.some((c) => c._id && c._id.toString() === target);
      if (!hasSource || !hasTarget) {
        emitError(socket, 'VALIDATION_ERROR', 'Source or target card not found in this retrospective', 'edge:add');
        return;
      }
      const edgeId = new mongoose.Types.ObjectId().toString();
      const edge = { id: edgeId, source, target, sourceId: source, targetId: target };
      const edges = Array.isArray(retro.graph?.edges) ? retro.graph.edges : [];
      edges.push(edge);
      retro.graph = retro.graph || {};
      retro.graph.edges = edges;
      await retro.save();
      io.to(roomName(retroId)).emit('edge:added', { edge: { id: edgeId, source, target }, retroId });
    } catch (err) {
      console.error('edge:add error:', err);
      emitError(socket, 'SERVER_ERROR', err.message || 'Server error', 'edge:add');
    }
  });

  // --- edge:delete ---
  socket.on('edge:delete', async (data) => {
    const { retroId, edgeId } = data || {};
    if (!retroId || !edgeId) {
      emitError(socket, 'VALIDATION_ERROR', 'retroId and edgeId are required', 'edge:delete');
      return;
    }
    const userId = socket.userId;
    try {
      const { retro, allowed } = await checkRetroAccess(retroId, userId);
      if (!retro || !allowed) {
        emitError(socket, allowed ? 'NOT_FOUND' : 'FORBIDDEN', allowed ? 'Retrospective not found' : 'Access denied', 'edge:delete');
        return;
      }
      const edges = Array.isArray(retro.graph?.edges) ? retro.graph.edges : [];
      const filtered = edges.filter((e) => (e.id || e._id) !== edgeId);
      if (filtered.length === edges.length) {
        emitError(socket, 'NOT_FOUND', 'Edge not found', 'edge:delete');
        return;
      }
      retro.graph = retro.graph || {};
      retro.graph.edges = filtered;
      await retro.save();
      io.to(roomName(retroId)).emit('edge:deleted', { edgeId, retroId });
    } catch (err) {
      console.error('edge:delete error:', err);
      emitError(socket, 'SERVER_ERROR', err.message || 'Server error', 'edge:delete');
    }
  });

  // --- card:vote ---
  socket.on('card:vote', async (data) => {
    const { retroId, cardId, action } = data || {};
    if (!retroId || !cardId) {
      emitError(socket, 'VALIDATION_ERROR', 'retroId and cardId are required', 'card:vote');
      return;
    }
    const validActions = ['like', 'dislike', 'remove'];
    const voteAction = validActions.includes(action) ? action : 'like';
    const userId = socket.userId;
    try {
      const { retro, allowed } = await checkRetroAccess(retroId, userId);
      if (!retro || !allowed) {
        emitError(socket, allowed ? 'NOT_FOUND' : 'FORBIDDEN', allowed ? 'Retrospective not found' : 'Access denied', 'card:vote');
        return;
      }
      const card = retro.cards.id(cardId);
      if (!card) {
        emitError(socket, 'NOT_FOUND', 'Card not found', 'card:vote');
        return;
      }
      const maxVotes = retro.settings?.maxVotesPerUser ?? 5;
      const voters = card.voters || [];
      const alreadyVoted = voters.some((v) => v && v.toString() === userId);
      const userVoteCount = retro.cards.filter((c) =>
        (c.voters || []).some((v) => v && v.toString() === userId)
      ).length;

      if (voteAction === 'remove' || voteAction === 'dislike') {
        if (alreadyVoted) {
          card.voters = card.voters.filter((v) => v && v.toString() !== userId);
          card.votes = Math.max(0, (card.votes || 0) - 1);
        }
      } else {
        if (alreadyVoted) {
          // already liked, ignore or treat as remove
        } else if (userVoteCount >= maxVotes) {
          emitError(socket, 'VALIDATION_ERROR', 'Max votes per user exceeded', 'card:vote');
          return;
        } else {
          card.voters = card.voters || [];
          card.voters.push(userId);
          card.votes = (card.votes || 0) + 1;
        }
      }
      await retro.save();
      const votersCount = (card.voters && card.voters.length) || 0;
      io.to(roomName(retroId)).emit('vote:updated', {
        cardId,
        votes: card.votes,
        votersCount,
        retroId,
      });
    } catch (err) {
      console.error('card:vote error:', err);
      emitError(socket, 'SERVER_ERROR', err.message || 'Server error', 'card:vote');
    }
  });

  // --- retro:stage-change ---
  socket.on('retro:stage-change', async (data) => {
    const { retroId, stage } = data || {};
    if (!retroId || !stage) {
      emitError(socket, 'VALIDATION_ERROR', 'retroId and stage are required', 'retro:stage-change');
      return;
    }
    if (!VALID_STAGES.includes(stage)) {
      emitError(socket, 'VALIDATION_ERROR', `stage must be one of: ${VALID_STAGES.join(', ')}`, 'retro:stage-change');
      return;
    }
    const userId = socket.userId;
    try {
      const { retro, allowed } = await checkRetroAccess(retroId, userId);
      if (!retro || !allowed) {
        emitError(socket, allowed ? 'NOT_FOUND' : 'FORBIDDEN', allowed ? 'Retrospective not found' : 'Access denied', 'retro:stage-change');
        return;
      }
      const canChange = await isFacilitator(retro, userId);
      if (!canChange) {
        emitError(socket, 'FORBIDDEN', 'Only facilitator can change stage', 'retro:stage-change');
        return;
      }
      const previousStage = retro.status;
      retro.status = stage;
      await retro.save();
      const timerMinutes = stage === 'ideation' ? (retro.settings?.timers?.ideation ?? 10) : undefined;
      io.to(roomName(retroId)).emit('retro:stage-changed', {
        retroId,
        stage,
        previousStage,
        timerMinutes,
      });
    } catch (err) {
      console.error('retro:stage-change error:', err);
      emitError(socket, 'SERVER_ERROR', err.message || 'Server error', 'retro:stage-change');
    }
  });

  // --- retro:complete ---
  socket.on('retro:complete', async (data) => {
    const { retroId } = data || {};
    if (!retroId) {
      emitError(socket, 'VALIDATION_ERROR', 'retroId is required', 'retro:complete');
      return;
    }
    const userId = socket.userId;
    try {
      const { retro, allowed } = await checkRetroAccess(retroId, userId);
      if (!retro || !allowed) {
        emitError(socket, allowed ? 'NOT_FOUND' : 'FORBIDDEN', allowed ? 'Retrospective not found' : 'Access denied', 'retro:complete');
        return;
      }
      const canComplete = await isFacilitator(retro, userId);
      if (!canComplete) {
        emitError(socket, 'FORBIDDEN', 'Only facilitator can complete retrospective', 'retro:complete');
        return;
      }
      if (retro.status === 'completed') {
        emitError(socket, 'VALIDATION_ERROR', 'Retrospective already completed', 'retro:complete');
        return;
      }
      retro.status = 'completed';
      retro.completedAt = retro.completedAt || new Date();
      await retro.save();
      const payload = {
        retroId,
        completedAt: retro.completedAt?.toISOString?.(),
        gamification: retro.gamification ? {
          xpAwarded: retro.gamification.xpAwarded,
          badgesUnlocked: retro.gamification.badgesUnlocked || [],
        } : undefined,
      };
      io.to(roomName(retroId)).emit('retro:completed', payload);
    } catch (err) {
      console.error('retro:complete error:', err);
      emitError(socket, 'SERVER_ERROR', err.message || 'Server error', 'retro:complete');
    }
  });

  socket.on('disconnect', async () => {
    if (socket.retroIds && socket.retroIds.size > 0) {
      for (const retroId of socket.retroIds) {
        const bySocket = roomParticipants.get(retroId);
        if (bySocket) {
          bySocket.delete(socket.id);
          await broadcastParticipants(io, retroId);
          await broadcastRoomUsers(io, retroId);
        }
      }
    }
  });
}

module.exports = { registerHandlers };
