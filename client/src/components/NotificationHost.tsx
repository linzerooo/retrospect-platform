import { useEffect, useRef } from 'react';
import { notification } from 'antd';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import { closeNotification, selectNotifications } from '../store/slices/uiSlice';

/**
 * Рендерит уведомления из uiSlice через antd notification.
 */
export default function NotificationHost() {
  const dispatch = useAppDispatch();
  const notifications = useAppSelector(selectNotifications);
  const shown = useRef<Set<string>>(new Set());

  useEffect(() => {
    notifications.forEach((n) => {
      if (shown.current.has(n.id)) return;
      shown.current.add(n.id);

      notification[n.type]({
        message: n.message,
        description: n.description,
        onClose: () => dispatch(closeNotification(n.id)),
      });

      // сразу убираем из store, чтобы не повторять при re-render
      dispatch(closeNotification(n.id));
    });
  }, [notifications, dispatch]);

  return null;
}

