import React from 'react';
import { Typography, Button } from 'antd';
import { useNavigate } from 'react-router-dom';

const { Title, Paragraph } = Typography;

function HomePage() {
  const navigate = useNavigate();

  return (
    <div style={{ textAlign: 'center', padding: '48px 24px' }}>
      <Title level={1}>RetroSpect</Title>
      <Paragraph style={{ fontSize: 18, marginBottom: 24 }}>
        Платформа проведения ретроспектив с геймификацией и графовым анализом
      </Paragraph>
      <Button type="primary" size="large" onClick={() => navigate('/retrospectives')}>
        К ретроспективам
      </Button>
    </div>
  );
}

export default HomePage;
