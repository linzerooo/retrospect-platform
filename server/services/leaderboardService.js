/**
 * Алгоритм 6: Обновление (расчёт) таблицы лидеров.
 *
 * Глобальная: сортировка пользователей по stats.xp (убывание).
 * Командная: для команды — только участники (owner + memberIds), сортировка по XP.
 * Спринтовая: XP только за последние 30 дней (сумма по XpLog за период).
 *
 * Вход: для global — без параметров; для team — teamId; для sprint — без параметров (фиксированные 30 дней).
 * Выход: массив { rank, userId, name, avatar, xp, level } (и при необходимости teamId/sprintXp).
 */

const { User, Team } = require('../models');
const XpLog = require('../models/XpLog');

/**
 * Глобальная таблица лидеров.
 * Шаг 1: Сортировка пользователей по stats.xp по убыванию.
 * Шаг 2: Ограничение топ-N (по умолчанию 100).
 */
async function getGlobalLeaderboard(options = {}) {
  const limit = options.limit ?? 100;
  const users = await User.find({})
    .select('name avatar stats')
    .sort({ 'stats.xp': -1 })
    .limit(limit)
    .lean();

  return users.map((u, i) => ({
    rank: i + 1,
    userId: u._id.toString(),
    name: u.name,
    avatar: u.avatar || '',
    xp: u.stats?.xp ?? 0,
    level: u.stats?.level ?? 1,
  }));
}

/**
 * Командная таблица лидеров.
 * Шаг 1: Найти команду и список участников (ownerId + memberIds).
 * Шаг 2: Сортировка участников по stats.xp по убыванию.
 * Шаг 3: Вернуть ранги в рамках команды.
 */
async function getTeamLeaderboard(teamId, options = {}) {
  const limit = options.limit ?? 100;
  const team = await Team.findById(teamId).select('ownerId memberIds').lean();
  if (!team) return null;

  const memberIds = [
    team.ownerId,
    ...(team.memberIds || []),
  ].filter(Boolean);
  const uniqueIds = [...new Set(memberIds.map((id) => id.toString()))];

  const users = await User.find({ _id: { $in: uniqueIds } })
    .select('name avatar stats')
    .lean();

  users.sort((a, b) => ((b.stats?.xp ?? 0) - (a.stats?.xp ?? 0)));
  const sliced = users.slice(0, limit);

  return sliced.map((u, i) => ({
    rank: i + 1,
    userId: u._id.toString(),
    name: u.name,
    avatar: u.avatar || '',
    xp: u.stats?.xp ?? 0,
    level: u.stats?.level ?? 1,
    teamId: teamId.toString(),
  }));
}

/**
 * Спринтовая таблица (последние 30 дней).
 * Шаг 1: Агрегация XpLog за последние 30 дней по userId, сумма amount.
 * Шаг 2: Сортировка по сумме по убыванию.
 * Шаг 3: Подставить name, avatar из User; level можно пересчитать по sprintXp или взять текущий.
 */
async function getSprintLeaderboard(options = {}) {
  const limit = options.limit ?? 100;
  const days = options.days ?? 30;
  const since = new Date();
  since.setDate(since.getDate() - days);

  const aggregated = await XpLog.aggregate([
    { $match: { createdAt: { $gte: since } } },
    { $group: { _id: '$userId', sprintXp: { $sum: '$amount' } } },
    { $sort: { sprintXp: -1 } },
    { $limit: limit },
  ]);

  const userIds = aggregated.map((a) => a._id);
  const users = await User.find({ _id: { $in: userIds } })
    .select('name avatar stats')
    .lean();
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  return aggregated.map((a, i) => {
    const u = userMap.get(a._id.toString());
    return {
      rank: i + 1,
      userId: a._id.toString(),
      name: u?.name ?? '',
      avatar: u?.avatar ?? '',
      xp: a.sprintXp,
      sprintXp: a.sprintXp,
      level: u?.stats?.level ?? 1,
    };
  });
}

module.exports = {
  getGlobalLeaderboard,
  getTeamLeaderboard,
  getSprintLeaderboard,
};
