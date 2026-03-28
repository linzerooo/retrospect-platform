import React, { useEffect } from 'react';
import { Card, List, Progress, Typography, Tabs } from 'antd';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import {
  selectChallenges,
  fetchChallenges,
  joinChallenge,
} from '../store/slices/gamificationSlice';
import type { Challenge } from '../types';

const { Title, Text } = Typography;

export default function ChallengesPage() {
  const dispatch = useAppDispatch();
  const challenges = useAppSelector(selectChallenges);

  useEffect(() => {
    dispatch(fetchChallenges());
  }, [dispatch]);

  const activeChallenges = challenges.filter((c) => c.status === 'active');
  const completedChallenges = challenges.filter((c) => c.status === 'completed');
  const progressByChallenge: Record<string, { current: number; target: number }> = {};
  challenges.forEach((c) => {
    if (c.progress && typeof c.goal?.target === 'number') {
      const current = typeof (c.progress as Record<string, number>)[c.goal.metric] === 'number'
        ? (c.progress as Record<string, number>)[c.goal.metric]
        : 0;
      progressByChallenge[c._id] = { current, target: c.goal.target as number };
    }
  });

  const handleJoin = async (challengeId: string) => {
    await dispatch(joinChallenge(challengeId));
  };

  const renderChallenge = (c: Challenge) => {
    const prog = progressByChallenge[c._id];
    const target = typeof c.goal?.target === 'number' ? c.goal.target : 0;
    const percent = prog && target ? Math.min(100, (prog.current / target) * 100) : 0;
    return (
      <List.Item
        key={c._id}
        actions={[
          c.status === 'active' && (
            <a key="join" onClick={() => handleJoin(c._id)}>
              Участвовать
            </a>
          ),
        ].filter(Boolean)}
      >
        <List.Item.Meta
          title={c.title}
          description={
            <>
              {c.description && <div>{c.description}</div>}
              <Text type="secondary">
                {new Date(c.startDate).toLocaleDateString()} — {new Date(c.endDate).toLocaleDateString()}
              </Text>
              {prog && (
                <div style={{ marginTop: 8 }}>
                  <Progress percent={Math.round(percent)} size="small" />
                </div>
              )}
            </>
          }
        />
      </List.Item>
    );
  };

  return (
    <div style={{ padding: 24 }}>
      <Title level={2}>Челленджи</Title>
      <Tabs
        items={[
          {
            key: 'active',
            label: 'Активные',
            children: (
              <Card>
                <List dataSource={activeChallenges} renderItem={renderChallenge} />
              </Card>
            ),
          },
          {
            key: 'completed',
            label: 'Завершённые',
            children: (
              <Card>
                <List dataSource={completedChallenges} renderItem={renderChallenge} />
              </Card>
            ),
          },
        ]}
      />
    </div>
  );
}
