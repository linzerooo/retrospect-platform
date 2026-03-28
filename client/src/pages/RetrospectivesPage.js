import React from 'react';
import { Typography, Button } from 'antd';
import { useNavigate } from 'react-router-dom';

const { Title } = Typography;

function RetrospectivesPage() {
  const navigate = useNavigate();

  return (
    <div>
      <Button type="link" onClick={() => navigate('/')} style={{ marginBottom: 16 }}>
        ← На главную
      </Button>
      <Title level={2}>Ретроспективы</Title>
      <p>Список ретроспектив и геймификация будут здесь.</p>
    </div>
  );
}

export default RetrospectivesPage;
