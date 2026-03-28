import React, { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Spin } from 'antd';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import { selectIsAuthenticated, selectToken } from '../store/slices/authSlice';
import { fetchMe } from '../store/slices/authSlice';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

/**
 * Защищённый маршрут: при отсутствии авторизации редирект на /auth.
 * При наличии токена в localStorage восстанавливает сессию через fetchMe.
 */
export default function ProtectedRoute({ children }: ProtectedRouteProps) {
  const location = useLocation();
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const token = useAppSelector(selectToken);
  const [restoring, setRestoring] = React.useState(!!token && !isAuthenticated);

  useEffect(() => {
    if (!token) {
      setRestoring(false);
      return;
    }
    if (isAuthenticated) {
      setRestoring(false);
      return;
    }
    dispatch(fetchMe())
      .unwrap()
      .finally(() => setRestoring(false));
  }, [token, isAuthenticated, dispatch]);

  if (restoring) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  return <>{children}</>;
}
