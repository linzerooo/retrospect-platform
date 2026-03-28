import React, { useState, useEffect } from 'react';
import { Card, Typography } from 'antd';

const { Text } = Typography;

export interface TimerProps {
  remainingSeconds: number;
  label?: string;
  onEnd?: () => void;
  running: boolean;
}

const Timer: React.FC<TimerProps> = ({ remainingSeconds: initial, label, onEnd, running }) => {
  const [seconds, setSeconds] = useState(initial);

  useEffect(() => {
    setSeconds(initial);
  }, [initial]);

  useEffect(() => {
    if (!running || seconds <= 0) return;
    const t = setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) {
          clearInterval(t);
          onEnd?.();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [running, onEnd]);

  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  const str = `${m}:${s.toString().padStart(2, '0')}`;

  return (
    <Card size="small" title={label ?? 'Таймер'}>
      <Text style={{ fontSize: 24 }}>{str}</Text>
      {seconds <= 0 && <Text type="secondary"> Время вышло</Text>}
    </Card>
  );
};

export default Timer;
