const { Server } = require('socket.io');
const socketAuthMiddleware = require('./auth');
const { registerHandlers } = require('./handlers');

const setupSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CORS_ORIGIN
        ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim())
        : ['http://localhost:3000'],
      methods: ['GET', 'POST'],
    },
  });

  io.use((socket, next) => {
    socketAuthMiddleware(socket, next);
  });

  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id, 'userId:', socket.userId);
    registerHandlers(io, socket);
    socket.on('disconnect', (reason) => {
      console.log('Client disconnected:', socket.id, reason);
    });
    socket.on('error', (err) => {
      console.error('Socket error', socket.id, err);
    });
  });

  return io;
};

module.exports = setupSocket;
