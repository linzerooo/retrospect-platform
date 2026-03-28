import React, { useEffect, useState } from 'react';
import { Button, Card, Input, List, Space, Typography, message } from 'antd';
import { Link } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import { createTeam, fetchTeams, joinTeam, selectTeams, selectTeamsLoading } from '../store/slices/teamsSlice';

const { Title, Text } = Typography;

export default function TeamsPage() {
  const dispatch = useAppDispatch();
  const teams = useAppSelector(selectTeams);
  const loading = useAppSelector(selectTeamsLoading);
  const [name, setName] = useState('');
  const [inviteCode, setInviteCode] = useState('');

  useEffect(() => {
    dispatch(fetchTeams());
  }, [dispatch]);

  const onCreate = async () => {
    if (!name.trim()) return;
    await dispatch(createTeam({ name: name.trim() }));
    setName('');
  };

  const onJoin = async () => {
    if (!inviteCode.trim()) {
      message.warning('Введите код приглашения');
      return;
    }
    const res = await dispatch(joinTeam({ inviteCode: inviteCode.trim() }));
    if (joinTeam.fulfilled.match(res)) {
      message.success(`Вы присоединились к команде "${res.payload.name}"`);
      setInviteCode('');
      dispatch(fetchTeams());
    } else {
      message.error(res.payload || 'Не удалось присоединиться к команде');
    }
  };

  return (
    <div>
      <Title level={2}>Команды</Title>
      <Card style={{ marginBottom: 16 }}>
        <Space.Compact style={{ width: '100%' }}>
          <Input placeholder="Название команды" value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="primary" onClick={onCreate} disabled={!name.trim()}>
            Создать
          </Button>
        </Space.Compact>
      </Card>

      <Card style={{ marginBottom: 16 }} title="Вступить в команду по коду приглашения">
        <Space direction="vertical" style={{ width: '100%' }}>
          <Space.Compact style={{ width: '100%' }}>
            <Input
              placeholder="Код приглашения"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
            />
            <Button type="primary" onClick={onJoin} disabled={!inviteCode.trim()}>
              Вступить
            </Button>
          </Space.Compact>
          <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
            Введите код приглашения, который прислал владелец команды.
          </Typography.Paragraph>
        </Space>
      </Card>

      <Card loading={loading} title="Мои команды">
        <List
          dataSource={teams}
          renderItem={(t) => (
            <List.Item>
              <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                <div>
                  <Link to={`/teams/${t._id}`}>{t.name}</Link>
                  {t.description && (
                    <div>
                      <Text type="secondary">{t.description}</Text>
                    </div>
                  )}
                </div>
                <div>
                  <Text type="secondary">{(t.memberIds?.length ?? 0) + 1} участников</Text>
                </div>
              </div>
            </List.Item>
          )}
        />
      </Card>
    </div>
  );
}

