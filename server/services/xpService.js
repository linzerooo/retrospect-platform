/**
 * Алгоритм 4: Начисление XP и обновление статистики пользователя.
 *
 * Вход: userId, action (тип действия), metadata (retroId, cardId, voteCount и т.д.).
 * Шаги: базовые XP по словарю -> запись в XpLog -> обновление User.stats -> проверка челленджей -> проверка уровня.
 * Выход: { xpEarned, totalXp, newLevel, levelUp, stats, challengeProgress? }.
 */

const { User, Challenge } = require('../models');
const XpLog = require('../models/XpLog');

/** Базовые XP за действия (настраиваемые). Для action 'achievement' используется metadata.amount. */
const XP_ACTIONS = {
  create_card: 10,
  receive_vote: 5,
  create_edge: 3,
  win_vote: 50,
  complete_retro: 100,
  complete_action: 50,
  achievement: 0,
};

/** XP для одного уровня: уровень N требует (N-1) * 100 XP (уровень 1 = 0, уровень 2 = 100, уровень 3 = 200, ...). */
const XP_PER_LEVEL = 100;

/**
 * Вычисляет уровень по суммарному XP.
 * Формула: level = 1 + floor(xp / XP_PER_LEVEL).
 */
function getLevelFromXp(xp) {
  if (xp <= 0) return 1;
  return 1 + Math.floor(xp / XP_PER_LEVEL);
}

/**
 * Начислить XP пользователю и обновить статистику.
 *
 * @param {string} userId - ID пользователя
 * @param {string} action - один из ключей XP_ACTIONS
 * @param {object} metadata - { retroId?, cardId?, voteCount? (для receive_vote) }
 * @returns {Promise<object>} { xpEarned, totalXp, newLevel, levelUp, stats, unlockedAchievements? }
 */
async function awardXp(userId, action, metadata = {}) {
  let amount = XP_ACTIONS[action];
  if (amount == null) amount = 0;
  if (action === 'achievement' && metadata.amount != null) amount = metadata.amount;
  if (amount <= 0) {
    return { xpEarned: 0, totalXp: 0, newLevel: 1, levelUp: false, stats: null };
  }

  const user = await User.findById(userId).select('stats').lean();
  if (!user) return null;

  const stats = user.stats || {};
  const previousXp = stats.xp ?? 0;
  const previousLevel = getLevelFromXp(previousXp);
  const newTotalXp = previousXp + amount;
  const newLevel = getLevelFromXp(newTotalXp);
  const levelUp = newLevel > previousLevel;

  await XpLog.create({
    userId,
    amount,
    action,
    retroId: metadata.retroId,
    metadata,
  });

  const update = {
    'stats.xp': newTotalXp,
    'stats.level': newLevel,
  };
  if (action === 'create_card') update['stats.cardsCreated'] = (stats.cardsCreated ?? 0) + 1;
  if (action === 'receive_vote') update['stats.votesReceived'] = (stats.votesReceived ?? 0) + (metadata.voteCount ?? 1);
  if (action === 'create_edge') update['stats.connectionsCreated'] = (stats.connectionsCreated ?? 0) + 1;
  if (action === 'complete_retro') update['stats.retrospectivesCount'] = (stats.retrospectivesCount ?? 0) + 1;

  await User.findByIdAndUpdate(userId, { $set: update });

  const updatedUser = await User.findById(userId).select('stats').lean();
  const updatedStats = updatedUser?.stats ?? { ...stats, xp: newTotalXp, level: newLevel };

  const result = {
    xpEarned: amount,
    totalXp: newTotalXp,
    newLevel,
    levelUp,
    stats: updatedStats,
  };

  const activeChallenges = await Challenge.find({
    status: 'active',
    participants: userId,
    startDate: { $lte: new Date() },
    endDate: { $gte: new Date() },
  }).select('goal progress reward');

  for (const ch of activeChallenges) {
    const metric = ch.goal?.metric;
    const target = ch.goal?.target;
    if (!metric) continue;
    const current = updatedStats[metric] ?? updatedStats.cardsCreated ?? updatedStats.xp ?? 0;
    const progressValue = typeof target === 'number' ? Math.min(current, target) : current;
    let progressMap = ch.progress;
    if (!(progressMap instanceof Map)) progressMap = new Map(progressMap ? Object.entries(progressMap) : []);
    progressMap.set(userId.toString(), progressValue);
    ch.progress = progressMap;
    ch.markModified('progress');
    await ch.save();
    result.challengeProgress = result.challengeProgress || [];
    result.challengeProgress.push({
      challengeId: ch._id,
      metric,
      current: progressValue,
      target,
      completed: typeof target === 'number' ? progressValue >= target : false,
    });
  }

  return result;
}

/**
 * Начислить XP за «голос-победитель» (карточка набрала больше всего голосов в ретро).
 * Вызывается при завершении ретро или отдельно.
 */
async function awardWinVote(userId, retroId) {
  return awardXp(userId, 'win_vote', { retroId });
}

module.exports = {
  awardXp,
  awardWinVote,
  getLevelFromXp,
  XP_ACTIONS,
  XP_PER_LEVEL,
};
