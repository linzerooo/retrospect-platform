import React, { useState } from 'react';
import { Card, message } from 'antd';
import { useNavigate, useLocation } from 'react-router-dom';
import LoginForm from './auth/LoginForm';
import RegisterForm from './auth/RegisterForm';
import ForgotPasswordForm from './auth/ForgotPasswordForm';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import { login, register, forgotPassword } from '../store/slices/authSlice';
import { selectAuthError } from '../store/slices/authSlice';

type AuthMode = 'login' | 'register' | 'forgot';

export default function AuthPage() {
  const [mode, setMode] = useState<AuthMode>('login');
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const error = useAppSelector(selectAuthError);

  const from = (location.state as { from?: { pathname: string } })?.from?.pathname ?? '/dashboard';

  const handleLogin = async (email: string, password: string) => {
    const res = await dispatch(login({ email, password }));
    if (login.fulfilled.match(res)) {
      message.success('Вход выполнен');
      navigate(from, { replace: true });
    }
  };

  const handleRegister = async (email: string, password: string, name: string) => {
    const res = await dispatch(register({ email, password, name }));
    if (register.fulfilled.match(res)) {
      message.success('Регистрация успешна');
      navigate(from, { replace: true });
    }
  };

  const handleForgotPassword = async (email: string) => {
    await dispatch(forgotPassword({ email }));
    message.info('Если email найден, вы получите письмо с инструкциями');
  };

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '80vh' }}>
      <Card
        title={mode === 'login' ? 'Вход' : mode === 'register' ? 'Регистрация' : 'Восстановление пароля'}
        style={{ width: 400 }}
      >
        {error && <div style={{ color: 'var(--ant-color-error)', marginBottom: 8 }}>{error}</div>}
        {mode === 'login' && (
          <LoginForm
            onSubmit={async (v) => await handleLogin(v.email, v.password)}
            onSwitchToRegister={() => setMode('register')}
            onSwitchToForgot={() => setMode('forgot')}
          />
        )}
        {mode === 'register' && (
          <RegisterForm
            onSubmit={async (v) => await handleRegister(v.email, v.password, v.name)}
            onSwitchToLogin={() => setMode('login')}
          />
        )}
        {mode === 'forgot' && (
          <ForgotPasswordForm
            onSubmit={handleForgotPassword}
            onSwitchToLogin={() => setMode('login')}
          />
        )}
      </Card>
    </div>
  );
}
