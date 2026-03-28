# Структура React-компонентов (TypeScript) — RetroSpect

Клиентская часть на **TypeScript**. Ниже перечислены страницы и компоненты, их пропсы, состояние и взаимодействие.

---

## Общие типы (`src/types/index.ts`)

- **RetroStatus**, **RetroTemplate** — этапы и шаблоны ретроспективы.
- **RetroColumn**, **RetroCard**, **GraphEdge**, **GraphData**, **ActionItem**, **RootCause** — структуры доски и графа.
- **UserStats**, **Team**, **Retrospective**, **LeaderboardEntry**, **Challenge**, **Achievement** — сущности API.

---

# Страницы (Pages)

## AuthPage

**Файл:** `src/pages/AuthPage.tsx`

**Назначение:** Вход, регистрация и восстановление пароля. Переключение между формами.

**Пропсы:**

| Проп | Тип | Описание |
|------|-----|----------|
| `onLogin` | `(email, password) => Promise<void>` | Отправка запроса входа (API + сохранение JWT). |
| `onRegister` | `(email, password, name) => Promise<void>` | Регистрация. |
| `onForgotPassword` | `(email) => Promise<void>` | Запрос сброса пароля. |

**Состояние:** `mode: 'login' | 'register' | 'forgot'` — активная форма.

**Взаимодействие:** Рендерит `LoginForm`, `RegisterForm` или `ForgotPasswordForm`; формы вызывают колбэки и переключают режим через `setMode`.

---

### LoginForm

**Пропсы:** `onSubmit({ email, password })`, `onSwitchToRegister`, `onSwitchToForgot`.  
**Состояние:** `loading` при отправке.  
**Функции:** Валидация (Ant Design Form), вызов `onSubmit`, переключение на регистрацию/восстановление.

### RegisterForm

**Пропсы:** `onSubmit({ email, password, name })`, `onSwitchToLogin`.  
**Состояние:** `loading`.  
**Функции:** Валидация (пароль min 6), вызов `onSubmit`.

### ForgotPasswordForm

**Пропсы:** `onSubmit(email)`, `onSwitchToLogin`.  
**Состояние:** `loading`.  
**Функции:** Ввод email, вызов `onSubmit`.

---

## DashboardPage

**Файл:** `src/pages/DashboardPage.tsx`

**Назначение:** Главная после входа: команды, последние ретроспективы, активные челленджи, краткая статистика (уровень, XP).

**Пропсы:**

| Проп | Тип |
|------|-----|
| `teams` | `Team[]` |
| `recentRetros` | `Retrospective[]` |
| `activeChallenges` | `Challenge[]` |
| `stats` | `UserStats \| null` |

**Взаимодействие:** Ссылки на `/teams/:id`, `/retros/:id`, `/challenges/:id`. Данные подставляются из Redux/API при подключении контейнера.

---

## TeamPage

**Файл:** `src/pages/TeamPage.tsx`

**Назначение:** Страница команды: описание, участники, список ретроспектив, кнопки «Новая ретроспектива» и «Пригласить».

**Пропсы:**

| Проп | Тип |
|------|-----|
| `team` | `Team \| null` |
| `retros` | `Retrospective[]` |
| `loading` | `boolean` |
| `onInvite` | `(teamId) => void` |
| `onCreateRetro` | `(teamId) => void` |

**Взаимодействие:** `onInvite` — запрос к API генерации кода/ссылки; `onCreateRetro` — переход к созданию ретро или модальное окно; список ретро ведёт на `RetroPage`.

---

## RetroPage

**Файл:** `src/pages/RetroPage.tsx`

**Назначение:** Основная страница ретроспективы: этапы (Steps), доска, граф, боковая панель, таймер, создание связей.

**Пропсы (основные):**

| Проп | Тип |
|------|-----|
| `retro` | `Retrospective \| null` |
| `loading` | `boolean` |
| `rootCauses` | `RootCause[]` |
| `userVotesUsed`, `votedCardIds` | `number`, `Set<string>` |
| `connectionSourceId` | `string \| null` |
| `timerSeconds`, `timerRunning` | `number`, `boolean` |
| `onVote`, `onCardUpdate`, `onCardDelete`, `onAddCard` | колбэки |
| `onConnectionStart`, `onConnectionEnd`, `onConnectionCancel` | колбэки для связей |
| `onCreateActionItem`, `onActionStatusChange`, `onTimerEnd` | колбэки |

**Взаимодействие:** Композиция `ConnectionCreator`, `Board`, `GraphView`, `Sidebar`. Состояние связи (source/target) и таймера хранится выше (страница или Redux). Подключение к Socket.io для real-time обновлений — в контейнере/хуке.

---

## ProfilePage

**Файл:** `src/pages/ProfilePage.tsx`

**Назначение:** Профиль пользователя: информация, статистика (уровень, XP, бейджи), история ретроспектив, настройки.

**Пропсы:** `user` (с полями stats, settings), `achievements`, `recentRetros`, опционально `onSaveSettings`.

---

## LeaderboardPage

**Файл:** `src/pages/LeaderboardPage.tsx`

**Назначение:** Таблица лидеров с переключением: глобальная / командная / спринтовая.

**Пропсы:** `global`, `team`, `sprint` — массивы `LeaderboardEntry[]`; `teamId` для доступа к командной вкладке; `onTabChange` для подгрузки данных при смене вкладки.

**Состояние:** `activeTab: 'global' | 'team' | 'sprint'`.

---

## ChallengesPage

**Файл:** `src/pages/ChallengesPage.tsx`

**Назначение:** Активные и завершённые челленджи, прогресс по каждому, кнопка «Участвовать».

**Пропсы:** `activeChallenges`, `completedChallenges`, `progressByChallenge`, `onJoin(challengeId)`.

---

# Компоненты (Components)

## Board

**Файл:** `src/components/board/Board.tsx`

**Назначение:** Доска с колонками и карточками. Отображает колонки по шаблону, размещает карточки по `columnId`. Поддержка голосования и режима связывания (выбор двух карточек для связи).

**Пропсы:**

| Проп | Тип | Описание |
|------|-----|----------|
| `columns` | `RetroColumn[]` | Колонки (id, title, order). |
| `cards` | `RetroCard[]` | Все карточки. |
| `stage` | `string` | Текущий этап (created, ideation, linking, voting, …). |
| `maxVotesPerUser`, `userVotesUsed` | `number` | Лимит голосов и сколько уже использовано. |
| `onVote(cardId)` | функция | Голос за карточку. |
| `onCardUpdate`, `onCardDelete` | функции | Редактирование/удаление карточки. |
| `onAddCard(columnId, text)` | функция | Добавление карточки в колонку. |
| `linkingMode` | `boolean` | Режим создания связей. |
| `onConnectionStart(cardId)`, `onConnectionEnd(cardId)` | функции | Выбор источника и цели связи. |
| `selectedForConnection` | `string \| null` | ID выбранной карточки-источника. |

**Взаимодействие:** Рендерит по колонкам список `Card`; в режиме ideation/created и при наличии `onAddCard` — плейсхолдер-карточка с полем ввода и кнопкой «Добавить». Drag-and-drop между колонками можно добавить через react-dnd или аналог, вызывая обновление `columnId` через `onCardUpdate` или отдельный колбэк.

---

## Card

**Файл:** `src/components/board/Card.tsx`

**Назначение:** Одна карточка: текст, SHF-категория (цветовая полоска), голоса, кнопка голосования. В режиме связывания — кликабельна для выбора в пару. Режим плейсхолдера — ввод текста новой карточки.

**Пропсы:**

| Проп | Тип |
|------|-----|
| `card` | `RetroCard` |
| `canVote`, `hasVoted` | `boolean` |
| `onVote`, `onUpdate(text)`, `onDelete` | функции |
| `isPlaceholder`, `onAdd(text)` | для плейсхолдера |
| `linkingMode`, `selected`, `onConnectionClick` | для этапа Linking |

**Состояние:** `editing` (режим редактирования текста), `draftText`, `newCardText` (для плейсхолдера).

**Функции:** Отображение текста и категории (цвет из `SHF_COLORS`), кнопка «лайк» при `canVote`, редактирование по кнопке при `onUpdate`, удаление при `onDelete`. В режиме связей — клик вызывает `onConnectionClick`.

---

## GraphView

**Файл:** `src/components/graph/GraphView.tsx`

**Назначение:** Визуализация графа (D3.js): force-directed, узлы = карточки, рёбра = связи. Цвет узла = SHF-категория, размер = голоса, корневые причины подсвечены (например красным). Zoom и pan, фильтр по категориям.

**Пропсы:**

| Проп | Тип |
|------|-----|
| `graph` | `GraphData` (nodes, edges) |
| `cards` | `RetroCard[]` (для текста и метрик узла) |
| `rootCauses` | `RootCause[]` |
| `highlightedNodeId` | `string \| null` |
| `categoryFilter` | `string[]` |
| `onNodeClick(nodeId)` | функция |
| `width`, `height` | `number` |

**Состояние:** Внутреннее состояние D3 (simulation, zoom) в `useEffect` при монтировании/обновлении `graph`.

**Взаимодействие:** При подключении `d3` — инициализация `d3.forceSimulation`, `d3.forceLink`, отрисовка SVG, применение zoom. Корневые причины — по `rootCauses` подсветка узлов. Клик по узлу — `onNodeClick`.

---

## ConnectionCreator

**Файл:** `src/components/retro/ConnectionCreator.tsx`

**Назначение:** Подсказка на этапе Linking: «Выберите карточку-причину», затем «Выберите карточку-следствие». Кнопка «Отмена» сбрасывает выбор источника.

**Пропсы:** `active`, `sourceCardId`, `sourceCardText`, `onConfirm(targetCardId)`, `onCancel`.

**Взаимодействие:** Не выбирает карточки сам — только текст и отмена. Выбор второй карточки делается в `Board`/`Card` и приводит к вызову `onConfirm(targetCardId)` (родитель затем шлёт событие `edge:add` по сокету/API).

---

## VotingPanel

**Файл:** `src/components/retro/VotingPanel.tsx`

**Назначение:** Блок голосования: топ карточек, кнопки голосования, оставшиеся голоса.

**Пропсы:** `topCards`, `remainingVotes`, `maxVotes`, `onVote(cardId)`, `votedCardIds: Set<string>`.

**Взаимодействие:** Список карточек (например топ-10 по голосам), у каждой кнопка «лайк»; при клике — `onVote(cardId)`. Родитель ограничивает число голосов и шлёт событие `card:vote` на сервер.

---

## RootCausesPanel

**Файл:** `src/components/retro/RootCausesPanel.tsx`

**Назначение:** Топ-5 корневых причин (in-degree, голоса). Кнопка «Создать action item» по выбранной причине.

**Пропсы:** `rootCauses`, `cardTextById` (id → текст карточки), `onCreateActionItem(cardId)`.

**Взаимодействие:** При нажатии «Создать action item» или «Action» вызывается `onCreateActionItem(nodeId)` — родитель открывает форму/модалку и шлёт `POST /api/retros/:id/actions`.

---

## ActionItemsList

**Файл:** `src/components/retro/ActionItemsList.tsx`

**Назначение:** Список action items с фильтром по статусу и сменой статуса.

**Пропсы:** `items: ActionItem[]`, `onStatusChange(actionId, status)`, опционально `onDelete(actionId)`.

**Состояние:** `filter: 'all' | 'pending' | 'in-progress' | 'done' | 'cancelled'`.

**Взаимодействие:** Select для фильтра; у каждого элемента — Select статуса, при изменении вызывается `onStatusChange` (родитель шлёт `PUT /api/retros/:id/actions/:actionId` или сокет).

---

## Timer

**Файл:** `src/components/retro/Timer.tsx`

**Назначение:** Обратный отсчёт, уведомление об окончании.

**Пропсы:** `remainingSeconds`, `label`, `running`, `onEnd`.

**Состояние:** Локальный счётчик `seconds`, обновляется раз в секунду при `running`; по достижении 0 вызывается `onEnd`.

**Взаимодействие:** Родитель задаёт начальное время (из настроек ретро или с сервера по событию `retro:timer`) и флаг `running`; по `onEnd` можно показать уведомление или перейти к следующему этапу.

---

## Sidebar

**Файл:** `src/components/retro/Sidebar.tsx`

**Назначение:** Боковая панель ретроспективы: таймер, панель голосования (на этапе voting), панель корневых причин (analysis/completed), список action items.

**Пропсы:** Объединяет пропсы для `Timer`, `VotingPanel`, `RootCausesPanel`, `ActionItemsList` (stage, topCards, rootCauses, actionItems, колбэки и т.д.).

**Взаимодействие:** В зависимости от `stage` рендерит нужные блоки; данные и колбэки передаются в дочерние компоненты.

---

## Chat (опционально)

**Файл:** `src/components/chat/Chat.tsx`

**Назначение:** Простой чат для обсуждения во время ретро.

**Пропсы:** `messages: ChatMessage[]`, `onSend(text)`, `disabled`.

**Состояние:** `text` — текущий ввод.

**Взаимодействие:** Список сообщений, поле ввода и кнопка/Enter; отправка через `onSend`. Сообщения могут приходить по Socket.io (отдельное событие, не описанное в WEBSOCKET_SPEC).

---

# Маршруты (App.tsx)

| Путь | Страница |
|------|----------|
| `/auth` | AuthPage |
| `/dashboard` | DashboardPage |
| `/teams/:id` | TeamPage |
| `/retros/:id` | RetroPage |
| `/profile` | ProfilePage |
| `/leaderboard` | LeaderboardPage |
| `/challenges` | ChallengesPage |
| `/` | Редирект на `/dashboard` |

Защита маршрутов (редирект на `/auth` при отсутствии JWT) и подстановка данных из store/API выполняются в контейнерах или обёртках с `useSelector`/`useEffect` и передачей пропсов в перечисленные страницы.

---

# Зависимости

- **TypeScript:** `tsconfig.json` в корне клиента.
- **UI:** Ant Design (Layout, Card, Form, List, Table, Steps, Button, Input и т.д.).
- **Иконки:** `@ant-design/icons` (LikeOutlined, EditOutlined, DeleteOutlined в Card).
- **Граф:** при реализации визуализации — `d3` и `@types/d3`.
- **Drag-and-drop для карточек:** при необходимости — `react-dnd` и `react-dnd-html5-backend` или аналог.

Типы и интерфейсы компонентов заданы в `.tsx` и в `src/types/index.ts`.
