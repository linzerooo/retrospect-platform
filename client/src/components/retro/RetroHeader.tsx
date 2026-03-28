import React, { useEffect } from 'react';
import { Layout, Avatar, Dropdown, Typography, Button, Space } from 'antd';
import type { MenuProps } from 'antd';
import { Link } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../hooks/redux';
import { logout, selectUser } from '../../store/slices/authSlice';
import { selectRetroParticipants } from '../../store/slices/retroSlice';
import { selectUserStats, fetchUserStats } from '../../store/slices/gamificationSlice';
import { useNavigate } from 'react-router-dom';
import ActiveUsers from './ActiveUsers';

const { Header } = Layout;
const { Text } = Typography;

function getInitials(name: string): string {
  if (!name || !name.trim()) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase().slice(0, 2);
  }
  return name.slice(0, 2).toUpperCase();
}

export default function RetroHeader() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector(selectUser);
  const userStats = useAppSelector(selectUserStats);
  const participants = useAppSelector(selectRetroParticipants);

  useEffect(() => {
    if (user?._id && userStats == null) dispatch(fetchUserStats(user._id));
  }, [dispatch, user?._id, userStats]);

  const currentXp = userStats?.xp ?? user?.stats?.xp ?? 0;

  const menuItems: MenuProps['items'] = participants.map((p) => ({
    key: p._id,
    label: (
      <Space>
        <Avatar size="small" src={p.avatar} style={{ flexShrink: 0 }}>
          {!p.avatar ? getInitials(p.name) : null}
        </Avatar>
        <span>{p.name}</span>
        <Text type="secondary">XP: {p.xp}</Text>
      </Space>
    ),
  }));

  return (
    <Header
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: '#001529',
        padding: '0 24px',
      }}
    >
      <Space size="middle">
        <Link to="/retros" style={{ color: '#fff', fontWeight: 600 }}>
          RetroSpect
        </Link>
        <Text style={{ color: 'rgba(255,255,255,0.85)' }}>
          Опыт: <strong>{currentXp}</strong> XP
        </Text>
      </Space>

      <Space size="middle">
        <ActiveUsers />
        <Dropdown
          menu={{ items: menuItems.length ? menuItems : [{ key: 'empty', label: 'Нет участников' }] }}
          trigger={['click']}
          placement="bottomRight"
        >
          <Button type="text" style={{ color: '#fff' }}>
            Участники ({participants.length})
          </Button>
        </Dropdown>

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
  );
}
