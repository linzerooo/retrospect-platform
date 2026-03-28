import React, { useEffect, useState } from 'react';
import { Card, Table, Tabs, Typography } from 'antd';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import {
  selectLeaderboardGlobal,
  selectLeaderboardTeam,
  selectLeaderboardSprint,
  selectGamificationLoading,
  fetchLeaderboard,
} from '../store/slices/gamificationSlice';
import { selectCurrentTeam } from '../store/slices/teamsSlice';

const { Title } = Typography;

export default function LeaderboardPage() {
  const dispatch = useAppDispatch();
  const global = useAppSelector(selectLeaderboardGlobal);
  const team = useAppSelector(selectLeaderboardTeam);
  const sprint = useAppSelector(selectLeaderboardSprint);
  const loading = useAppSelector(selectGamificationLoading);
  const currentTeam = useAppSelector(selectCurrentTeam);
  const teamId = currentTeam?._id ?? null;

  type TabKey = 'global' | 'team' | 'sprint';
  const [activeTab, setActiveTab] = useState<TabKey>('global');

  useEffect(() => {
    dispatch(fetchLeaderboard({ type: 'global' }));
    dispatch(fetchLeaderboard({ type: 'sprint' }));
  }, [dispatch]);

  useEffect(() => {
    if (teamId) dispatch(fetchLeaderboard({ type: 'team', teamId }));
  }, [dispatch, teamId]);

  const onTabChange = (tab: TabKey) => {
    setActiveTab(tab);
    if (tab === 'team' && teamId) dispatch(fetchLeaderboard({ type: 'team', teamId }));
    if (tab === 'sprint') dispatch(fetchLeaderboard({ type: 'sprint' }));
    if (tab === 'global') dispatch(fetchLeaderboard({ type: 'global' }));
  };

  const columns = [
    { title: 'Место', dataIndex: 'rank', key: 'rank', width: 80 },
    { title: 'Имя', dataIndex: 'name', key: 'name' },
    { title: 'XP', dataIndex: 'xp', key: 'xp', width: 100 },
    { title: 'Уровень', dataIndex: 'level', key: 'level', width: 90 },
  ];

  const dataSource = (activeTab === 'global' ? global : activeTab === 'team' ? team ?? [] : sprint).map(
    (e) => ({ ...e, key: e.userId })
  );

  return (
    <div style={{ padding: 24 }}>
      <Title level={2}>Таблица лидеров</Title>
      <Card loading={loading}>
        <Tabs
          activeKey={activeTab}
          onChange={(k) => {
            const tab = k as TabKey;
            setActiveTab(tab);
            onTabChange(tab);
          }}
          items={[
            { key: 'global', label: 'Глобальная' },
            { key: 'team', label: 'Командная', disabled: !teamId },
            { key: 'sprint', label: 'Спринт (30 дней)' },
          ]}
        />
        <Table dataSource={dataSource} columns={columns} pagination={{ pageSize: 20 }} />
      </Card>
    </div>
  );
}
