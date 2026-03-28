# Redux Store — RetroSpect

Структура срезов, состояние, действия и синхронизация с WebSocket.

---

## Конфигурация store (`store/index.ts`)

- **Reducer:** auth, teams, retro, analytics, gamification, ui, socket.
- После создания store вызывается `setApiTokenGetter(() => store.getState().auth.token)` — API-клиент подставляет токен в заголовок `Authorization` для защищённых запросов.

---

## authSlice

**Состояние:** `user`, `token`, `refreshToken`, `isAuthenticated`, `loading`, `error`.

**Начальное:** token/refreshToken из `localStorage`, `isAuthenticated: false`.

**Синхронные редьюсеры:** `logout` (очистка user/token и localStorage), `clearError`.

**Thunk:**  
- `login({ email, password })` — POST /auth/login, сохранение user + токенов в state и localStorage.  
- `register({ email, password, name })` — POST /auth/register, аналогично.  
- `refreshToken()` — POST /auth/refresh-token с текущим refreshToken.  
- `fetchMe()` — GET /auth/me, обновление user.  
- `updateProfile({ userId, name?, avatar?, settings? })` — PUT /users/:id.  
- `forgotPassword({ email })` — POST /auth/forgot-password.

**Селекторы:** `selectAuth`, `selectUser`, `selectToken`, `selectIsAuthenticated`, `selectAuthLoading`, `selectAuthError`.

---

## teamsSlice

**Состояние:** `teams`, `currentTeam`, `loading`, `error`.

**Синхронные:** `clearCurrentTeam`, `clearError`.

**Thunk:**  
- `fetchTeams()` — GET /teams.  
- `fetchTeamById(id)` — GET /teams/:id → currentTeam.  
- `createTeam({ name, description? })` — POST /teams, добавление в teams.  
- `updateTeam({ id, name?, description? })` — PUT /teams/:id.  
- `deleteTeam(id)` — DELETE /teams/:id.  
- `inviteMember(teamId)` — POST /teams/:id/invite → возврат inviteCode.  
- `joinTeam({ teamId, inviteCode })` — POST /teams/:id/join.

**Селекторы:** `selectTeams`, `selectCurrentTeam`, `selectTeamsLoading`, `selectTeamsError`.

---

## retroSlice

**Состояние:** `currentRetro` (id, title, status, teamId, template, columns, settings, completedAt), `cards`, `edges`, `actionItems`, `loading`, `error`.

**Синхронные (в т.ч. для WebSocket):**  
- `setRetroState(retro)` — подстановка полного состояния (при `retro:state`).  
- `setCards`, `addCardOptimistic`, `updateCardLocal`, `removeCardLocal`.  
- `addEdgeLocal`, `removeEdgeLocal`.  
- `setVoteUpdated({ cardId, votes })`.  
- `setStage(stage)`.  
- `setActionItems`, `addActionItemLocal`, `updateActionItemLocal`, `removeActionItemLocal`.  
- `setCompleted`, `clearRetro`, `clearError`.

**Thunk:**  
- `fetchRetro(id)` — GET /retros/:id, заполняет currentRetro, cards, edges, actionItems.  
- `addCard`, `updateCard`, `deleteCard` — запросы к API и обновление state из ответа.  
- `addEdge`, `deleteEdge`, `voteCard`, `changeStage`, `addActionItem`, `updateActionItem`, `completeRetro` — аналогично.

**Селекторы:** `selectCurrentRetro`, `selectRetroCards`, `selectRetroEdges`, `selectRetroActionItems`, `selectRetroLoading`, `selectRetroError`.

---

## analyticsSlice

**Состояние:** `rootCauses`, `graphData`, `trends`, `loading`, `error`.

**Синхронные:** `setRootCauses`, `setGraphData`, `clearAnalytics`, `clearError`.

**Thunk:**  
- `fetchRootCauses(retroId)` — GET /retros/:id/analysis/root-causes.  
- `fetchGraphData(retroId)` — GET /retros/:id/analysis/graph.  
- `fetchTrends({ teamId })` — GET /teams/:id/analytics, преобразование в массив trends.

**Селекторы:** `selectRootCauses`, `selectGraphData`, `selectTrends`, `selectAnalyticsLoading`, `selectAnalyticsError`.

---

## gamificationSlice

**Состояние:** `userStats`, `achievements`, `challenges`, `leaderboard: { global, team, sprint }`, `loading`, `error`.

**Синхронные:** `setUserStats`, `clearError`.

**Thunk:**  
- `fetchUserStats(userId)` — GET /users/:id/stats.  
- `fetchAchievements()` — GET /achievements.  
- `fetchChallenges()` — GET /challenges/active.  
- `fetchLeaderboard({ type, teamId? })` — GET /leaderboard/global | /leaderboard/team/:id | /leaderboard/sprint.  
- `joinChallenge(challengeId)` — POST /challenges/:id/join.

**Селекторы:** `selectUserStats`, `selectAchievements`, `selectChallenges`, `selectLeaderboardGlobal`, `selectLeaderboardTeam`, `selectLeaderboardSprint`, `selectGamificationLoading`, `selectGamificationError`.

---

## uiSlice

**Состояние:** `theme`, `sidebarOpen`, `notifications[]`, `currentModal`.

**Редьюсеры:** `toggleTheme`, `setTheme`, `toggleSidebar`, `setSidebarOpen`, `showNotification`, `closeNotification`, `openModal`, `closeModal`.

**Селекторы:** `selectTheme`, `selectSidebarOpen`, `selectNotifications`, `selectCurrentModal`.

---

## socketSlice

**Состояние:** `connected`, `retryCount`, `lastEvent`, `lastEventAt`.

**Редьюсеры:** `setConnected`, `setRetryCount`, `incrementRetryCount`, `setLastEvent`.

**Селекторы:** `selectSocketConnected`, `selectSocketRetryCount`, `selectLastEvent`.

---

# Синхронизация с WebSocket

При получении событий от Socket.io диспатчить следующие действия.

| Событие сервера | Действия (dispatch) |
|-----------------|---------------------|
| **retro:state** | `retroSlice.actions.setRetroState(payload)` — полная подстановка currentRetro, cards, edges, actionItems. |
| **card:added** | `retroSlice.actions.addCardFromSocket(payload.card)`. |
| **card:updated** | `retroSlice.actions.updateCardLocal({ cardId, text })`. |
| **card:deleted** | `retroSlice.actions.removeCardLocal(cardId)`. |
| **vote:updated** | `retroSlice.actions.setVoteUpdated({ cardId, votes })`. |
| **edge:added** | `retroSlice.actions.addEdgeLocal(edge)`. |
| **edge:deleted** | `retroSlice.actions.removeEdgeLocal(edgeId)`. |
| **graph:updated** | Обновить edges (и при необходимости nodes) в state: можно `setRetroState` с текущим retro + новым graph или редьюсер `setEdges(payload.edges)`. В текущем retroSlice нет отдельного setEdges — либо добавить редьюсер `setEdges`, либо собрать объект и вызвать `setRetroState`. |
| **root-causes:updated** | `analyticsSlice.actions.setRootCauses(payload.rootCauses)`. |
| **retro:stage-changed** | `retroSlice.actions.setStage(payload.stage)`. |
| **retro:timer** | Сохранять в локальный state компонента Timer или в uiSlice (например `setTimerRemaining(payload.remainingSeconds)`). |
| **retro:completed** | `retroSlice.actions.setCompleted()`. |
| **xp:earned** | `gamificationSlice.actions.setUserStats({ ...currentStats, xp: payload.totalXp, level: payload.newLevel })` или `fetchUserStats(userId)`. |
| **badge:unlocked** | Обновить user.stats.badges или вызвать `authSlice.fetchMe()` / `gamificationSlice.fetchUserStats`. |
| **challenge:progress** | При необходимости обновить challenges или прогресс в ui. |
| **error** | `uiSlice.actions.showNotification({ type: 'error', message: payload.message })`. |

Рекомендация: в одном месте (например хук `useSocket` или отдельный модуль) подписаться на сокет и по событию вызывать `store.dispatch(...)` с перечисленными действиями. Для `card:added` удобно добавить в retroSlice редьюсер `addCardFromSocket` с payload `RetroCard` и делать `state.cards.push(action.payload)`.
