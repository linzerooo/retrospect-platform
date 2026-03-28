# Алгоритмы аналитики и геймификации (бэкенд)

Подробное описание входных данных, шагов, формул и выходных данных для каждого алгоритма.

---

## Алгоритм 1: Поиск корневых причин

**Назначение:** выделить карточки (узлы графа), которые чаще всего являются «причинами» или наиболее влиятельными по связям и голосам.

### Входные данные

| Параметр | Тип | Описание |
|----------|-----|----------|
| `nodes` | `Array<{ id: string }>` | Узлы графа (карточки), каждый с полем `id` (ObjectId карточки). |
| `edges` | `Array<{ source, target }>` или `{ sourceId, targetId }` | Ориентированные рёбра: от источника к цели. |
| `cardsWithVotes` | `Object` или `Map<string, number>` | Соответствие `cardId → количество голосов`. |
| `options` | `Object` | `topK` (по умолчанию 10), `impactInDegreeWeight` (2), `impactVotesWeight` (1.5). |

### Шаги

1. **Инициализация in-degree и out-degree:** для каждого узла `inDegree[id] = 0`, `outDegree[id] = 0`.
2. **Проход по рёбрам:** для каждого ребра `(source, target)` увеличить `inDegree[target]` на 1 и `outDegree[source]` на 1.
3. **Расчёт impactScore для каждого узла:**
   \[
   \textit{impactScore} = \textit{inDegree} \times W_{\textit{in}} + \textit{votes} \times W_{\textit{votes}}
   \]
   где \(W_{\textit{in}} = 2\), \(W_{\textit{votes}} = 1.5\) (настраиваемые).
4. **Сортировка:** по убыванию `inDegree`, при равенстве — по убыванию `votes`.
5. **Результат:** взять первые `topK` узлов и вернуть для каждого: `nodeId`, `inDegree`, `outDegree`, `votes`, `impactScore`, `rank`.

### Выходные данные

Массив объектов:

```json
[
  { "nodeId": "...", "inDegree": 3, "outDegree": 1, "votes": 5, "impactScore": 13.5, "rank": 1 },
  ...
]
```

**Реализация:** `server/services/analyticsService.js` → `getRootCauses()`.

---

## Алгоритм 2: Обнаружение циклов в графе

**Назначение:** найти все циклы в ориентированном графе связей между карточками (для визуализации и предупреждений).

### Входные данные

| Параметр | Тип | Описание |
|----------|-----|----------|
| `nodes` | `Array<{ id }>` | Узлы графа. |
| `edges` | `Array<{ source, target }>` | Ориентированные рёбра. |

### Шаги

1. Построить список смежности: для каждого узла — массив исходящих соседей.
2. Для каждого непосещённого узла запустить DFS.
3. В DFS поддерживать **стек текущего пути** и множество узлов, находящихся в стеке.
4. При переходе в узел `v`: если `v` уже в стеке — найден цикл. Цикл = отрезок стека от вхождения `v` до текущего узла + `v`.
5. По завершении DFS узла удалять его из стека.
6. Собрать все найденные циклы (массив узлов в порядке обхода цикла).

### Выходные данные

Массив циклов, каждый цикл — массив id узлов:

```json
[
  ["cardId1", "cardId2", "cardId3", "cardId1"],
  ...
]
```

**Реализация:** `server/services/analyticsService.js` → `findCycles()`.

---

## Алгоритм 3: Расчёт длины цепочек (глубина от корней)

**Назначение:** для каждого узла вычислить длину самого длинного пути от «корневого» узла (in-degree = 0) и среднюю длину пути по графу.

### Входные данные

| Параметр | Тип | Описание |
|----------|-----|----------|
| `nodes` | `Array<{ id }>` | Узлы графа. |
| `edges` | `Array<{ source, target }>` | Ориентированные рёбра (источник → цель). |

### Шаги

1. **Корни:** узлы с `inDegree = 0` (в них не входит ни одно ребро). Для них глубина = 0.
2. **Рекурсивная формула для остальных:**
   \[
   \textit{depth}(u) = 1 + \max\big\{ \textit{depth}(p) : p \text{ — родитель } u \big\}
   \]
   Родители — узлы, из которых есть ребро в `u` (входящие соседи).
3. При рекурсии ведётся множество «узлов в обработке». Если узел встречается в этом множестве (цикл), ему присваивается глубина 0, чтобы избежать бесконечной рекурсии.
4. Обход с мемоизацией: каждый узел обрабатывается один раз.
5. **Средняя длина пути:** \(\textit{averagePathLength} = \frac{1}{|V|} \sum_{u \in V} \textit{depth}(u)\).
6. **Максимальная глубина:** \(\textit{maxDepth} = \max_u \textit{depth}(u)\).

### Выходные данные

```json
{
  "depths": { "cardId1": 0, "cardId2": 1, "cardId3": 2 },
  "averagePathLength": 1.2,
  "maxDepth": 2
}
```

**Реализация:** `server/services/analyticsService.js` → `getChainLengths()`.

---

## Алгоритм 4: Начисление XP

**Назначение:** при действии пользователя начислить опыт, обновить статистику, учесть челленджи и уровень.

### Входные данные

| Параметр | Тип | Описание |
|----------|-----|----------|
| `userId` | `string` (ObjectId) | ID пользователя. |
| `action` | `string` | Тип действия (ключ из словаря XP). |
| `metadata` | `Object` | Доп. данные: `retroId`, `cardId`, `voteCount` (для receive_vote), `amount` (для achievement). |

### Словарь базовых XP (настраиваемый)

| Действие | Базовые XP |
|----------|------------|
| `create_card` | 10 |
| `receive_vote` | 5 (за каждый голос; можно передать `metadata.voteCount`) |
| `create_edge` | 3 |
| `win_vote` | 50 (карточка-победитель по голосам) |
| `complete_retro` | 100 |
| `complete_action` | 50 |
| `achievement` | 0 (фактическое значение берётся из `metadata.amount`) |

### Шаги

1. Определить количество XP: для `achievement` — `metadata.amount`, иначе значение из словаря по `action`.
2. Записать начисление в **XpLog** (userId, amount, action, retroId, createdAt) для спринтовой таблицы лидеров.
3. Обновить **User.stats:**  
   - `stats.xp += amount`  
   - При необходимости: `stats.cardsCreated`, `stats.votesReceived`, `stats.connectionsCreated`, `stats.retrospectivesCount`.
4. **Уровень:** \(\textit{level} = 1 + \lfloor \textit{totalXp} / 100 \rfloor\) (константа 100 на уровень настраиваемая).
5. Обновить `stats.level`.
6. Для пользователя в **активных челленджах** обновить прогресс по метрике цели (например `cardsCreated`, `xp`) и сохранить в `Challenge.progress`.
7. Вернуть: `{ xpEarned, totalXp, newLevel, levelUp, stats, challengeProgress? }`.

### Выходные данные

```json
{
  "xpEarned": 10,
  "totalXp": 110,
  "newLevel": 2,
  "levelUp": true,
  "stats": { "xp": 110, "level": 2, "cardsCreated": 5, ... },
  "challengeProgress": [{ "challengeId": "...", "metric": "cardsCreated", "current": 5, "target": 10, "completed": false }]
}
```

**Реализация:** `server/services/xpService.js` → `awardXp()`. Модель лога: `server/models/XpLog.js`.

---

## Алгоритм 5: Проверка достижений

**Назначение:** при значимом действии проверить условия достижений и при выполнении разблокировать их, начислить XP и отправить уведомление.

### Входные данные

| Параметр | Тип | Описание |
|----------|-----|----------|
| `userId` | `string` | ID пользователя. |
| `actionType` | `string` | Тип действия: `create_card`, `receive_vote`, `create_edge`, `complete_retro`, `complete_action`. |
| `options.onUnlock` | `(achievement, xpReward) => void` | Колбэк для уведомления (например, отправка события Socket.io `badge:unlocked`). |

### Шаги

1. Загрузить текущую статистику пользователя (`User.stats`) и список уже полученных достижений (`stats.badges`).
2. Загрузить достижения, у которых `condition.type` соответствует действию (например, для `create_card` — условия по `cards_created`).
3. Для каждого такого достижения:
   - Проверить условие: сравнить текущее значение метрики в `stats` с `condition.threshold` (число или объект `{ min, max }`).
   - Если условие выполнено и достижение ещё не в `stats.badges`:
     - Добавить достижение в `stats.badges` (`$addToSet`).
     - Начислить XP за достижение через `xpService.awardXp(userId, 'achievement', { amount: achievement.xpReward })`.
     - Вызвать `onUnlock(achievement, xpReward)` для уведомления (тост, Socket.io).
4. Вернуть массив разблокированных в этом вызове: `[{ achievement, xpReward }, ...]`.

### Условия (condition)

- `condition.type` — метрика: `cards_created`, `votes_received`, `connections_created`, `retrospectives_count`, `xp`, `level`.
- `condition.threshold` — число (достижение выполнено, когда текущее значение ≥ threshold) или объект `{ min, max }`.

### Выходные данные

Массив разблокированных достижений в этом вызове:

```json
[
  { "achievement": { "_id": "...", "name": "First card", "xpReward": 25 }, "xpReward": 25 }
]
```

**Реализация:** `server/services/achievementService.js` → `checkAndUnlockAchievements()`.

---

## Алгоритм 6: Таблица лидеров

**Назначение:** построить глобальную, командную и спринтовую таблицы лидеров по XP.

### Входные данные

- **Глобальная:** без параметров (опционально `limit`, по умолчанию 100).
- **Командная:** `teamId` (опционально `limit`).
- **Спринтовая:** без параметров (опционально `days` = 30, `limit` = 100).

### Шаги

**Глобальная таблица**

1. Сортировка пользователей по `stats.xp` по убыванию.
2. Ограничение выборки топ-N записей.
3. Для каждой записи: `rank`, `userId`, `name`, `avatar`, `xp`, `level`.

**Командная таблица**

1. Найти команду по `teamId`, получить `ownerId` и `memberIds`.
2. Загрузить пользователей — только эти id.
3. Сортировать по `stats.xp` по убыванию.
4. Вернуть те же поля + `teamId`; ранг внутри команды.

**Спринтовая таблица (последние 30 дней)**

1. За период `[now - 30 days, now]` агрегировать коллекцию **XpLog**: группировка по `userId`, сумма `amount`.
2. Сортировать по сумме по убыванию, ограничить топ-N.
3. Подставить `name`, `avatar` из User; поле `xp` в ответе — это сумма за спринт (`sprintXp`).

### Выходные данные

Массив записей одного формата:

```json
[
  { "rank": 1, "userId": "...", "name": "Alice", "avatar": "...", "xp": 500, "level": 5 },
  ...
]
```

Для спринта дополнительно поле `sprintXp` (равно `xp` за период).

**Реализация:** `server/services/leaderboardService.js` → `getGlobalLeaderboard()`, `getTeamLeaderboard()`, `getSprintLeaderboard()`.

---

## Связь с API и Socket.io

- **Аналитика:** эндпоинты `GET /api/retros/:id/analysis/root-causes`, `GET /api/retros/:id/analysis/stats`, `GET /api/retros/:id/analysis/graph` используют `analyticsService` (корневые причины и средняя длина пути считаются на лету).
- **XP и достижения:** вызывать `xpService.awardXp()` и `achievementService.checkAndUnlockAchievements()` при создании карточки, голосе, создании связи, завершении ретро и т.д. (из контроллеров или Socket.io-обработчиков). Уведомления по геймификации можно отправлять через `io.to(room).emit('xp:earned', ...)` и `badge:unlocked`.
- **Лидерборды:** `GET /api/leaderboard/global`, `GET /api/leaderboard/team/:teamId`, `GET /api/leaderboard/sprint` используют `leaderboardService`.
