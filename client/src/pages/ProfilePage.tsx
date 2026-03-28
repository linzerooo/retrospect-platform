import React, { useEffect, useRef, useState } from 'react';
import { Card, Descriptions, List, Typography, Avatar, Button, message } from 'antd';
import { Link } from 'react-router-dom';
import { useAppSelector, useAppDispatch } from '../hooks/redux';
import { selectUser, fetchMe, updateProfile } from '../store/slices/authSlice';
import { selectRetrosList, fetchRetros } from '../store/slices/retroSlice';
import { selectAchievements, selectUserStats, fetchAchievements, fetchUserStats } from '../store/slices/gamificationSlice';

const { Title, Text } = Typography;

const MAX_AVATAR_SIZE = 2 * 1024 * 1024; // 2 MB

function getInitials(name: string): string {
  if (!name || !name.trim()) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase().slice(0, 2);
  return name.slice(0, 2).toUpperCase();
}

export default function ProfilePage() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const userStats = useAppSelector(selectUserStats) ?? user?.stats;
  const achievements = useAppSelector(selectAchievements);
  const recentRetros = useAppSelector(selectRetrosList);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    dispatch(fetchMe());
    dispatch(fetchRetros());
    dispatch(fetchAchievements());
  }, [dispatch]);

  useEffect(() => {
    if (user?._id) dispatch(fetchUserStats(user._id));
  }, [dispatch, user?._id]);

  const onAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?._id) return;
    if (!file.type.startsWith('image/')) {
      message.warning('Выберите изображение (JPG, PNG, GIF, WebP)');
      return;
    }
    if (file.size > MAX_AVATAR_SIZE) {
      message.warning('Размер файла не более 2 МБ');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      setAvatarLoading(true);
      const res = await dispatch(updateProfile({ userId: user._id, avatar: dataUrl }));
      setAvatarLoading(false);
      if (updateProfile.fulfilled.match(res)) {
        message.success('Аватар обновлён');
        dispatch(fetchMe());
      } else {
        message.error(res.payload || 'Не удалось обновить аватар');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  if (!user) return <div>Загрузка...</div>;

  return (
    <div style={{ padding: 24 }}>
      <Title level={2}>Профиль</Title>
      <Card title="Информация">
        <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 16 }}>
          <Avatar size={80} src={user.avatar} style={{ flexShrink: 0 }}>
            {!user.avatar ? getInitials(user.name) : null}
          </Avatar>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={onAvatarChange}
            />
            <Button
              loading={avatarLoading}
              onClick={() => fileInputRef.current?.click()}
            >
              {user.avatar ? 'Изменить аватар' : 'Поставить аватар'}
            </Button>
          </div>
        </div>
        <Descriptions column={1}>
          <Descriptions.Item label="Имя">{user.name}</Descriptions.Item>
          <Descriptions.Item label="Email">{user.email}</Descriptions.Item>
        </Descriptions>
      </Card>
      {userStats && (
        <Card title="Статистика" style={{ marginTop: 24 }}>
          <Text strong>Уровень:</Text> {userStats.level} ·{' '}
          <Text strong>XP:</Text> {userStats.xp} ·{' '}
          <Text strong>Ретроспектив:</Text> {userStats.retrospectivesCount} ·{' '}
          <Text strong>Карточек создано:</Text> {userStats.cardsCreated} ·{' '}
          <Text strong>Голосов получено:</Text> {userStats.votesReceived}
        </Card>
      )}
      <Card title="Достижения" style={{ marginTop: 24 }}>
        <List
          dataSource={achievements}
          renderItem={(a) => (
            <List.Item>
              {a.icon && <span style={{ marginRight: 8 }}>{a.icon}</span>}
              {a.name} — {a.description}
            </List.Item>
          )}
        />
      </Card>
      <Card title="История ретроспектив" style={{ marginTop: 24 }}>
        <List
          dataSource={recentRetros.slice(0, 10)}
          renderItem={(r) => (
            <List.Item>
              <Link to={`/retros/${r._id}`}>{r.title}</Link>
              <Text type="secondary"> {r.status}</Text>
            </List.Item>
          )}
        />
      </Card>
      {user.settings && (
        <Card title="Настройки" style={{ marginTop: 24 }}>
          <Text>Тема: {user.settings.theme ?? 'light'}</Text>
          <br />
          <Text>Уведомления по email: {user.settings.emailNotifications ? 'да' : 'нет'}</Text>
        </Card>
      )}
    </div>
  );
}
