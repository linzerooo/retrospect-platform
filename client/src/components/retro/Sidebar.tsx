import React from 'react';
import Timer from './Timer';

export interface SidebarProps {
  timerSeconds?: number;
  timerRunning?: boolean;
  onTimerEnd?: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({
  timerSeconds = 0,
  timerRunning = false,
  onTimerEnd,
}) => {
  return (
    <Timer
      compact
      label="Таймер"
      remainingSeconds={timerSeconds}
      running={timerRunning}
      onEnd={onTimerEnd}
    />
  );
};

export default Sidebar;
