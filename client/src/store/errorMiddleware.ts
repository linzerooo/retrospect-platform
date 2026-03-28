import type { Middleware } from '@reduxjs/toolkit';
import { isRejected, isRejectedWithValue } from '@reduxjs/toolkit';
import { showNotification } from './slices/uiSlice';

/**
 * Единая обработка ошибок async thunk'ов:
 * - показывает toast через uiSlice.showNotification
 */
const errorMiddleware: Middleware = (store) => (next) => (action) => {
  const result = next(action);

  if (isRejected(action)) {
    const message =
      (isRejectedWithValue(action) && typeof action.payload === 'string' && action.payload) ||
      (action.error?.message ?? 'Request failed');

    // Не шумим на отменённых запросах
    if (action.error?.name !== 'AbortError') {
      store.dispatch(
        showNotification({
          type: 'error',
          message,
          description: action.type,
        })
      );
    }
  }

  return result;
};

export default errorMiddleware;

