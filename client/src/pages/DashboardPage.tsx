import React, { useEffect } from 'react';
import { Row, Col, Card, List, Typography } from 'antd';
import { Link } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import { selectTeams } from '../store/slices/teamsSlice';
import { selectRetrosList, fetchRetros } from '../store/slices/retroSlice';
import { selectChallenges, fetchChallenges } from '../store/slices/gamificationSlice';
import { selectUser } from '../store/slices/authSlice';
import { fetchTeams } from '../store/slices/teamsSlice';
import { fetchUserStats } from '../store/slices/gamificationSlice';

const { Title, Text } = Typography;

export default function DashboardPage() {
  const dispatch = useAppDispatch();
  const teams = useAppSelector(selectTeams);
  const recentRetros = useAppSelector(selectRetrosList);
  const challenges = useAppSelector(selectChallenges);
  const user = useAppSelector(selectUser);

  const stats = user?.stats ?? null;
  const activeChallenges = challenges.filter((c) => c.status === 'active');

  useEffect(() => {
    dispatch(fetchTeams());
    dispatch(fetchRetros());
    dispatch(fetchChallenges());
  }, [dispatch]);

  useEffect(() => {
    if (user?._id) dispatch(fetchUserStats(user._id));
  }, [dispatch, user?._id]);

  return (
    <div style={{ padding: 24 }}>
      <Title level={2}>Дашборд</Title>
      {stats && (
        <Card size="small" style={{ marginBottom: 24 }}>
          <Text strong>Уровень {stats.level}</Text> · <Text>XP: {stats.xp}</Text>
        </Card>
      )}
      <Row gutter={[24, 24]}>
        <Col xs={24} md={12}>
          <Card title="Мои команды" extra={<Link to="/teams">Все</Link>}>
            <List
              dataSource={teams.slice(0, 5)}
              renderItem={(t) => (
                <List.Item>
                  <Link to={`/teams/${t._id}`}>{t.name}</Link>
                </List.Item>
              )}
            />
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card title="Последние ретроспективы" extra={<Link to="/retros">Все</Link>}>
            <List
              dataSource={recentRetros.slice(0, 5)}
              renderItem={(r) => (
                <List.Item>
                  <Link to={`/retros/${r._id}`}>{r.title}</Link>
                  <Text type="secondary"> {r.status}</Text>
                </List.Item>
              )}
            />
          </Card>
        </Col>
        <Col xs={24}>
          <Card title="Активные челленджи">
            <List
              dataSource={activeChallenges}
              renderItem={(c) => (
                <List.Item>
                  <Link to={`/challenges`}>{c.title}</Link>
                  <Text type="secondary"> до {new Date(c.endDate).toLocaleDateString()}</Text>
                </List.Item>
              )}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
