const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';

/**
 * Socket.io middleware: verify JWT from handshake (auth.token or query.token)
 * and set socket.userId. Disconnect on invalid/missing token.
 */
function socketAuthMiddleware(socket, next) {
  const token =
    socket.handshake?.auth?.token ||
    socket.handshake?.query?.token ||
    (socket.handshake?.headers?.authorization && socket.handshake.headers.authorization.replace('Bearer ', ''));

  if (!token) {
    return next(new Error('Authentication required'));
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    socket.userId = decoded.id;
    return next();
  } catch (err) {
    return next(new Error('Invalid or expired token'));
  }
}

module.exports = socketAuthMiddleware;
