import React, { useEffect } from 'react';
import { Card, List, Typography, Tag } from 'antd';
import { Link } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import { fetchRetros, selectRetrosList, selectRetroLoading } from '../store/slices/retroSlice';

const { Title, Text } = Typography;

export default function RetrosPage() {
  const dispatch = useAppDispatch();
  const retros = useAppSelector(selectRetrosList);
  const loading = useAppSelector(selectRetroLoading);

  useEffect(() => {
    dispatch(fetchRetros());
  }, [dispatch]);

  return (
    <div>
      <Title level={2}>Ретроспективы</Title>
      <Card loading={loading}>
        <List
          dataSource={retros}
          renderItem={(r) => (
            <List.Item>
              <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                <div>
                  <Link to={`/retros/${r._id}`}>{r.title}</Link>
                  <div>
                    <Text type="secondary">Команда: {r.teamId}</Text>
                  </div>
                </div>
                <div>
                  <Tag>{r.status}</Tag>
                </div>
              </div>
            </List.Item>
          )}
        />
      </Card>
    </div>
  );
}

