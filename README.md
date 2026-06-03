# RetroSpect

Веб-платформа проведения ретроспектив с графовым анализом и системой ai рекомендаций.

## Структура проекта

```
retrospect-platform/
├── client/                 # React-клиент
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   ├── components/     # Переиспользуемые UI-компоненты
│   │   ├── pages/          # Страницы (HomePage, RetrospectivesPage и др.)
│   │   ├── store/          # Redux Toolkit (slices, store)
│   │   ├── services/       # API-клиент (api.js), сокеты
│   │   ├── hooks/          # Кастомные хуки (useSocket и др.)
│   │   ├── utils/          # Константы, хелперы
│   │   ├── assets/         # Статика (изображения, стили)
│   │   ├── App.js          # Корневой компонент и React Router
│   │   └── index.js        # Точка входа, Provider, ConfigProvider
│   ├── .env.example
│   └── package.json
│
├── server/                 # Node.js/Express API
│   ├── config/             # Конфигурация (подключение к БД)
│   │   └── db.js           # MongoDB через Mongoose
│   ├── models/             # Схемы Mongoose
│   ├── routes/             # Маршруты API (/api/...)
│   ├── controllers/        # Обработка запросов
│   ├── middleware/         # auth.js (JWT) и др.
│   ├── socket/             # Socket.io (реалтайм)
│   ├── docs/               # Спецификации (WEBSOCKET_SPEC.md)
│   ├── services/           # Бизнес-логика, графовый анализ
│   ├── server.js           # Express, CORS, подключение БД, Socket.io
│   ├── .env.example
│   └── package.json
│
└── README.md
```

## Технологии

| Часть   | Стек |
|--------|------|
| Клиент | React, Redux Toolkit, Ant Design, React Router, Socket.io-client, Emotion |
| Сервер | Node.js, Express, MongoDB (Mongoose), Socket.io, JWT, bcrypt, CORS, dotenv |

## Запуск

### Требования

- Node.js 18+
- MongoDB (локально или URI в `.env`)

### 1. Переменные окружения

**Сервер** (`server/`):

```bash
cp .env.example .env
# Отредактируйте .env: PORT, MONGODB_URI, JWT_SECRET, CORS_ORIGIN
```

**Клиент** (`client/`):

```bash
cp .env.example .env
# При необходимости задайте REACT_APP_API_URL и REACT_APP_WS_URL
```

### 2. Установка зависимостей

```bash
cd server && npm install
cd ../client && npm install
```

### 3. Режим разработки

Терминал 1 — сервер:

```bash
cd server && npm run dev
```

Сервер будет на `http://localhost:5000` (или значение `PORT` из `.env`).

**Документация REST API (Swagger):** после запуска сервера откройте в браузере [http://localhost:5000/api-docs](http://localhost:5000/api-docs) — полная спецификация всех эндпоинтов, схем запросов/ответов и возможность «Try it out».

**Спецификация WebSocket (Socket.io):** [server/docs/WEBSOCKET_SPEC.md](server/docs/WEBSOCKET_SPEC.md) — события real-time (комнаты ретроспектив, карточки, связи, голосование, таймеры, геймификация).

Терминал 2 — клиент:

```bash
cd client && npm run dev
```

Клиент откроется на `http://localhost:3000`.

## Ключевые конфигурационные файлы

### `server/package.json`

- **scripts**: `start` — запуск продакшн, `dev` — с `--watch` для перезапуска при изменениях.
- **dependencies**: express, mongoose, dotenv, cors, bcrypt, jsonwebtoken, socket.io.

### `server/server.js`

- Подключение к MongoDB через `config/db.js`.
- CORS: разрешённые источники из `CORS_ORIGIN` (через запятую), по умолчанию `http://localhost:3000`.
- Монтирование API: `app.use('/api', routes)`.
- Инициализация Socket.io через `socket/index.js`, экземпляр доступен как `app.get('io')`.

### `server/.env.example`

- `PORT`, `NODE_ENV`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGIN`.
- Для AI-подсказок RCA также поддерживаются:
  - `AI_API_KEY` — ключ провайдера LLM (обязательно для AI endpoint)
  - `AI_PROVIDER` — `chad` для Chad API (опционально; авто-определяется по ключу/URL)
  - `AI_MODEL` — модель (по умолчанию `deepseki`)
  - `AI_TIMEOUT_MS` — таймаут запроса к AI в миллисекундах (по умолчанию `90000`)
  - `AI_BASE_URL` — базовый URL OpenAI-compatible API (опционально)
    - для Chad удобно: `https://ask.chadgpt.ru/api/public` (модель берётся из `AI_MODEL`)

### `client/package.json`

- **scripts**: `start` / `dev` — dev-сервер React, `build` — сборка.
- **dependencies**: react, react-dom, react-scripts, @reduxjs/toolkit, react-redux, react-router-dom, antd, @emotion/react, @emotion/styled, socket.io-client.

### `client/src/App.js`

- `BrowserRouter`, маршруты: `/` (главная), `/retrospectives`, редирект неизвестных путей на `/`.

### `client/.env.example`

- `REACT_APP_API_URL`, `REACT_APP_WS_URL` для API и WebSocket.

## Дальнейшие шаги

1. Добавить модели пользователей и ретроспектив в `server/models/`.
2. Реализовать авторизацию (регистрация/логин, JWT) в `server/routes/` и `server/controllers/`.
3. Подключить слайсы Redux на клиенте в `client/src/store/`.
4. Расширить Socket.io-события в `server/socket/` и использовать их в `client` через `useSocket` или сервис.
5. Реализовать графовый анализ и геймификацию в `server/services/`.

## AI-подсказки для RCA

Добавлен endpoint:

- `POST /api/retros/:id/rca/suggestions`

Пример запроса:

```json
{
  "focusCauseChain": ["problem-<problemCardId>", "<causeId-1>", "<focusCauseId>"]
}
```

Пример ответа:

```json
{
  "focusCauseChain": ["problem-abc", "cause-1", "cause-2"],
  "suggestions": [
    {
      "title": "Усилить DoD для PR",
      "solutionType": "process_change",
      "rationale": "Уменьшает долю дефектов на поздней стадии",
      "expectedImpact": "medium",
      "risks": ["Дополнительная нагрузка на ревью"],
      "firstStep": "Согласовать 5 обязательных пунктов DoD и применить на следующем спринте",
      "whyNotChosen": ["Требует времени на адаптацию", "Нужна дисциплина команды"]
    }
  ]
}
```
