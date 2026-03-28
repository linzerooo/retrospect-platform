import React from 'react';
import { Layout, Menu, Button, Space, Typography, Tag } from 'antd';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import { logout, selectUser } from '../store/slices/authSlice';
import { selectSocketConnected, selectSocketPendingQueue } from '../store/slices/socketSlice';
import NotificationHost from './NotificationHost';
import RetroHeader from './retro/RetroHeader';

const { Header, Content } = Layout;
const { Text } = Typography;

const isRetroPage = (path: string) => /^\/retros\/[^/]+$/.test(path);

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const connected = useAppSelector(selectSocketConnected);
  const pending = useAppSelector(selectSocketPendingQueue).length;

  const selectedKey =
    location.pathname.startsWith('/teams')
      ? 'teams'
      : location.pathname.startsWith('/retros')
        ? 'retros'
        : location.pathname.startsWith('/profile')
          ? 'profile'
          : location.pathname.startsWith('/leaderboard')
            ? 'leaderboard'
            : location.pathname.startsWith('/challenges')
              ? 'challenges'
              : 'dashboard';

  const showRetroHeader = isRetroPage(location.pathname);

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <NotificationHost />
      {showRetroHeader ? (
        <RetroHeader />
      ) : (
      <Header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Space size="middle">
          <Text style={{ color: '#fff', fontWeight: 600 }}>RetroSpect</Text>
          <Menu
            theme="dark"
            mode="horizontal"
            selectedKeys={[selectedKey]}
            items={[
              { key: 'dashboard', label: 'Дашборд', onClick: () => navigate('/dashboard') },
              { key: 'teams', label: 'Команды', onClick: () => navigate('/teams') },
              { key: 'retros', label: 'Ретро', onClick: () => navigate('/retros') },
              { key: 'challenges', label: 'Челленджи', onClick: () => navigate('/challenges') },
              { key: 'leaderboard', label: 'Лидеры', onClick: () => navigate('/leaderboard') },
              { key: 'profile', label: 'Профиль', onClick: () => navigate('/profile') },
            ]}
          />
        </Space>

        <Space>
          <Tag color={connected ? 'green' : 'red'}>
            {connected ? 'WS: online' : 'WS: offline'}
            {pending ? ` (+${pending})` : ''}
          </Tag>
          {user?.name && <Text style={{ color: '#fff' }}>{user.name}</Text>}
          <Button
            onClick={() => {
              dispatch(logout());
              navigate('/auth', { replace: true });
            }}
          >
            Выйти
          </Button>
        </Space>
      </Header>
      )}
      <Content style={{ padding: 24 }}>{children}</Content>
    </Layout>
  );
}

