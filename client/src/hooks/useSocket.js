import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

const WS_URL = process.env.REACT_APP_WS_URL || process.env.REACT_APP_API_URL || 'http://localhost:5000';

export function useSocket() {
  const socketRef = useRef(null);

  useEffect(() => {
    socketRef.current = io(WS_URL);
    return () => {
      socketRef.current?.disconnect();
    };
  }, []);

  return socketRef.current;
}
