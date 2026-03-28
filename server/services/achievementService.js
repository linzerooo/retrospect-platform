/**
 * Алгоритм 5: Проверка и разблокировка достижений.
 *
 * Вход: userId, actionType (create_card, receive_vote, complete_retro и т.д.).
 * Шаги: загрузить статистику пользователя -> загрузить достижения с condition.type под действие ->
 *        для каждого проверить threshold против stats -> если выполнено и ещё не получено — разблокировать,
 *        начислить xpReward, отправить уведомление (через callback или socket).
 * Выход: массив разблокированных достижений { achievement, xpReward }.
 */

const { User, Achievement } = require('../models');
const xpService = require('./xpService'); // для начисления XP за достижение

/** Соответствие типа действия условию достижения (condition.type). */
const ACTION_TO_CONDITION_SCOPE = {
  create_card: 'cards_created',
  receive_vote: 'votes_received',
  create_edge: 'connections_created',
  complete_retro: 'retrospectives_count',
  complete_action: 'actions_completed',
};

/**
 * Проверяет, выполнено ли условие достижения для данной статистики.
 * condition: { type: string, threshold: number | object, scope?: string }
 * stats: { cardsCreated, votesReceived, connectionsCreated, retrospectivesCount, xp, level, ... }
 */
function checkCondition(condition, stats) {
  if (!condition || !condition.type) return false;
  const metric = condition.type; // например cards_created, votes_received
  const threshold = condition.threshold;
  let current = 0;
  const statKey = metric.replace(/_/g, '').replace('count', 'Count').replace('created', 'Created');
  const keyMap = {
    cards_created: 'cardsCreated',
    votes_received: 'votesReceived',
    connections_created: 'connectionsCreated',
    retrospectives_count: 'retrospectivesCount',
    xp: 'xp',
    level: 'level',
  };
  const key = keyMap[metric] || statKey;
  current = stats[key] ?? stats[metric] ?? 0;
  if (typeof threshold === 'number') return current >= threshold;
  if (threshold != null && typeof threshold === 'object') {
    const min = threshold.min ?? 0;
    const max = threshold.max ?? Infinity;
    return current >= min && current <= max;
  }
  return false;
}

/**
 * Проверить достижения после значимого действия и разблокировать подходящие.
 *
 * @param {string} userId - ID пользователя
 * @param {string} actionType - тип действия (create_card, receive_vote, complete_retro и т.д.)
 * @param {object} options - { onUnlock?: (achievement, xpReward) => void } — колбэк для уведомления (например socket)
 * @returns {Promise<Array<{ achievement, xpReward }>>} разблокированные в этом вызове
 */
async function checkAndUnlockAchievements(userId, actionType, options = {}) {
  const user = await User.findById(userId).select('stats').lean();
  if (!user) return [];

  const stats = user.stats || {};
  const badgeIds = (stats.badges || []).map((b) => b && b.toString());
  const scope = ACTION_TO_CONDITION_SCOPE[actionType];
  const conditionTypes = scope ? [scope] : Object.values(ACTION_TO_CONDITION_SCOPE);

  const achievements = await Achievement.find({
    'condition.type': { $in: conditionTypes },
  }).lean();

  const unlocked = [];
  for (const ach of achievements) {
    if (badgeIds.includes(ach._id.toString())) continue;
    if (!checkCondition(ach.condition, stats)) continue;

    await User.findByIdAndUpdate(userId, {
      $addToSet: { 'stats.badges': ach._id },
    });
    const xpReward = ach.xpReward ?? 0;
    if (xpReward > 0) {
      await xpService.awardXp(userId, 'achievement', { amount: xpReward, achievementId: ach._id });
    }
    unlocked.push({
      achievement: ach,
      xpReward,
    });
    if (options.onUnlock) {
      try {
        options.onUnlock(ach, xpReward);
      } catch (e) {
        console.error('achievement onUnlock error', e);
      }
    }
  }
  return unlocked;
}

/**
 * Загрузить все достижения с флагом «разблокировано» для пользователя.
 */
async function getAchievementsWithUnlocked(userId) {
  const achievements = await Achievement.find({}).lean();
  const user = await User.findById(userId).select('stats.badges').lean();
  const badgeSet = new Set((user?.stats?.badges || []).map((b) => b && b.toString()));
  return achievements.map((a) => ({
    ...a,
    unlocked: badgeSet.has(a._id.toString()),
  }));
}

module.exports = {
  checkAndUnlockAchievements,
  checkCondition,
  getAchievementsWithUnlocked,
};
