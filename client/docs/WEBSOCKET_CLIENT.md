# WebSocket на клиенте — подключение, события, Redux

Клиент подключается к серверу по Socket.io с JWT, подписывается на комнату ретроспективы, отправляет события через middleware и обновляет Redux по входящим событиям.

---

## Структура файлов

| Файл | Назначение |
|------|------------|
| `src/services/socket.ts` | Сервис: создание соединения с JWT, join/leave комнаты, эмит событий, переподключение, очередь pending (tempId для карточек/связей). |
| `src/store/socketMiddleware.ts` | Middleware: по действиям `socket/*` вызывает методы сервиса (connect, leave, emit card/edge/vote/stage/complete). При первом `socket/connect` регистрирует слушатели. |
| `src/store/socketListeners.ts` | Подписка на события сокета: каждый тип события диспатчит нужное Redux-действие (retro, analytics, ui). |

---

## Инициализация соединения с JWT

- В `socket.ts`: `connect(token)` создаёт `io(SOCKET_URL, { auth: { token } })`, включает `reconnection: true`, сохраняет сокет в модульной переменной.
- Токен берётся из Redux при диспатче `socket/connect` (middleware вызывает `store.getState().auth.token`).
- Слушатели регистрируются один раз при первом `socket/connect` через `registerSocketListeners(socket, store)`.

---

## Подключение к ретроспективе

1. Пользователь заходит на страницу ретроспективы (например, `/retros/:id`).
2. Страница/хук диспатчит:
   ```ts
   dispatch({ type: 'socket/connect', payload: { retroId: id } });
   ```
3. Middleware:
   - получает `token` из `getState().auth.token`;
   - вызывает `socketService.connect(token)`;
   - при первом подключении вызывает `registerSocketListeners(socket, store)`;
   - при наличии `payload.retroId` вызывает `socketService.joinRetro(retroId)`.
4. Клиент шлёт на сервер `join-retro` с `{ retroId }`.
5. Сервер добавляет сокет в комнату `retro:${retroId}` и отправляет **`retro:state`** с полным состоянием.
6. В `socketListeners` на `retro:state` вызывается `normalizeRetroState(payload)` и диспатч `setRetroState(normalized)` — Redux (retroSlice) заполняет `currentRetro`, `cards`, `edges`, `actionItems`.

При переподключении (после обрыва) Socket.io сам переподключается. В `socketListeners` на `connect` мы диспатчим `setConnected(true)` и при наличии `getCurrentRetroId()` снова вызываем `joinRetro(retroId)`, чтобы получить актуальный `retro:state`.

---

## Добавление карточки

1. Пользователь создаёт карточку в UI.
2. Клиент генерирует `tempId = 'temp-' + Date.now()` и диспатчит:
   - `addCardOptimistic({ _id: tempId, text, columnId, ... })` — мгновенное отображение;
   - `{ type: 'socket/emitCardAdd', payload: { retroId, text, columnId, tempId } }`.
3. Middleware вызывает `socketService.emitCardAdd(...)`; в сервисе сохраняется `setPendingCardTempId(tempId)`, затем `socket.emit('card:add', { retroId, text, columnId, ... })`.
4. Сервер сохраняет карточку и шлёт в комнату **`card:added`** с полным объектом карточки (с `_id`).
5. В `socketListeners` на `card:added`:
   - если есть `getPendingCardTempId()` — диспатч `replaceCardByTempId({ tempId, card })` (подмена временной карточки на серверную), затем `clearPendingCardTempId()`;
   - иначе — `addCardFromSocket(card)` (карточка от другого участника).

Таким образом конфликт «два раза одна карточка» не возникает: у каждой карточки один серверный `_id`, оптимистичная подменяется по `tempId`.

---

## Добавление связи (ключевое)

1. Пользователь связывает две карточки (source → target).
2. Клиент может сделать оптимистичное обновление (например, `addEdgeLocal` с временным `id: tempEdgeId`) и диспатчит:
   - `{ type: 'socket/emitEdgeAdd', payload: { retroId, source, target, tempId: tempEdgeId } }`.
3. Middleware вызывает `emitEdgeAdd`; в сервисе сохраняется `setPendingEdgeTempId(tempId)`, затем `socket.emit('edge:add', { retroId, source, target })`.
4. Сервер добавляет edge и шлёт **`edge:added`** с объектом связи `{ id, source, target }`.
5. В `socketListeners` на `edge:added`:
   - если есть `getPendingEdgeTempId()` — диспатч `replaceEdgeByTempId({ tempId, edge })`, затем `clearPendingEdgeTempId()`;
   - иначе — `addEdgeLocal(edge)`.
6. Сервер может дополнительно прислать **`root-causes:updated`**. В слушателе диспатчится `setRootCauses(payload.rootCauses)` — обновляется аналитика (топ корневых причин).
7. При **`graph:updated`** диспатчится `setEdges(payload.graph.edges)` (retroSlice) и при необходимости `setGraphData` (analyticsSlice).

---

## Остальные сценарии (кратко)

- **Редактирование карточки:** UI диспатчит `socket/emitCardUpdate` → сервер шлёт `card:updated` → `updateCardLocal({ cardId, text })`.
- **Удаление карточки:** `socket/emitCardDelete` → `card:deleted` → `removeCardLocal(cardId)` (в retroSlice также удаляются edges, связанные с этой карточкой).
- **Голосование:** `socket/emitCardVote` → `vote:updated` → `setVoteUpdated({ cardId, votes })`.
- **Смена этапа:** `socket/emitStageChange` → `retro:stage-changed` → `setStage(stage)`.
- **Завершение ретро:** `socket/emitComplete` → `retro:completed` → `setCompleted()`.

---

## Обработка состояний

- **Индикатор подключения:** в `socketListeners` на `connect` / `disconnect` диспатчится `setConnected(true/false)` (socketSlice). UI читает `selectSocketConnected(state)`.
- **Очередь при разрыве:** повторная отправка отдельных действий (card:add, edge:add) не реализована: после переподключения клиент снова шлёт `join-retro` и получает полный `retro:state`, чего достаточно для согласованности.
- **Повторная отправка после восстановления:** автоматически выполняется только `join-retro` в обработчике `connect`, если есть `currentRetroId`.

---

## Обработка конфликтов и ошибок

- **Два пользователя одновременно удалили карточку:** при получении `card:deleted` вызывается `removeCardLocal(cardId)`. Если карточка уже удалена локально (например, по действию текущего пользователя), повторный `removeCardLocal` просто не найдёт её в массиве — лишних дублей не будет.
- **Ошибки от сервера:** событие **`error`** с `{ code, message }` обрабатывается в `socketListeners`: диспатч `showNotification({ type: 'error', message })`. Оптимистичное обновление при этом не откатывается автоматически; при необходимости можно расширить контракт (например, `event` и откат по типу действия).

---

## Таблица: действие UI → middleware → сокет → событие → Redux

| Действие | Middleware action | Emit (C→S) | Событие (S→C) | Redux |
|----------|-------------------|------------|---------------|--------|
| Открыть ретро | `socket/connect` с `retroId` | `join-retro` | `retro:state` | `setRetroState` |
| Выйти с ретро | `socket/leaveRetro` | `leave-retro` | — | — |
| Добавить карточку | `socket/emitCardAdd` (+ optimistic) | `card:add` | `card:added` | `replaceCardByTempId` / `addCardFromSocket` |
| Редактировать карточку | `socket/emitCardUpdate` | `card:update` | `card:updated` | `updateCardLocal` |
| Удалить карточку | `socket/emitCardDelete` | `card:delete` | `card:deleted` | `removeCardLocal` |
| Добавить связь | `socket/emitEdgeAdd` (+ optimistic) | `edge:add` | `edge:added` | `replaceEdgeByTempId` / `addEdgeLocal` |
| Удалить связь | `socket/emitEdgeDelete` | `edge:delete` | `edge:deleted` | `removeEdgeLocal` |
| Граф обновлён | — | — | `graph:updated` | `setEdges`, `setGraphData` |
| Корневые причины | — | — | `root-causes:updated` | `setRootCauses` |
| Голос | `socket/emitCardVote` | `card:vote` | `vote:updated` | `setVoteUpdated` |
| Смена этапа | `socket/emitStageChange` | `retro:stage-change` | `retro:stage-changed` | `setStage` |
| Завершить ретро | `socket/emitComplete` | `retro:complete` | `retro:completed` | `setCompleted` |
| Ошибка | — | — | `error` | `showNotification` |

Использование на странице ретроспективы: при монтировании диспатчить `socket/connect` с `retroId`, при размонтировании — `socket/leaveRetro` и при выходе из приложения можно вызвать `socket/disconnect`.
