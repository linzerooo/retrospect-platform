require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const http = require('http');
const yaml = require('js-yaml');
const swaggerUi = require('swagger-ui-express');
const connectDB = require('./config/db');
const routes = require('./routes');
const setupSocket = require('./socket');

const app = express();
const server = http.createServer(app);

// CORS — разрешаем запросы с localhost клиента
const corsOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim())
  : ['http://localhost:3000'];

app.use(
  cors({
    origin: corsOrigins,
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// OpenAPI (Swagger) документация
const openapiPath = path.join(__dirname, 'openapi.yaml');
const openapiSpec = yaml.load(fs.readFileSync(openapiPath, 'utf8'));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapiSpec, { explorer: true }));

// API routes
app.use('/api', routes);

// Socket.io
const io = setupSocket(server);
app.set('io', io);

// Connect to MongoDB and start server
const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => {
    server.listen(PORT, () => {
      console.log(`RetroSpect server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
