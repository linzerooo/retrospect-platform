import React from 'react';
import { Layout, Button, Space } from 'antd';
import { PlusOutlined, ForwardOutlined } from '@ant-design/icons';
import VotingPanel from './VotingPanel';
import RootCausesPanel from './RootCausesPanel';
import ActionItemsList from './ActionItemsList';
import Timer from './Timer';
import type { RetroCard, RootCause, ActionItem } from '../../types';

const { Sider } = Layout;

export interface SidebarProps {
  stage: string;
  topCards: RetroCard[];
  remainingVotes: number;
  maxVotes: number;
  onVote: (cardId: string) => void;
  votedCardIds: Set<string>;
  rootCauses: RootCause[];
  cardTextById: Record<string, string>;
  onCreateActionItem?: (cardId: string) => void;
  actionItems: ActionItem[];
  onActionStatusChange?: (actionId: string, status: ActionItem['status']) => void;
  timerSeconds?: number;
  timerRunning?: boolean;
  onTimerEnd?: () => void;
  onExtendTimer?: () => void;
  onStageChange?: (stage: string) => void;
  isFacilitator?: boolean;
}

const Sidebar: React.FC<SidebarProps> = ({
  stage,
  topCards,
  remainingVotes,
  maxVotes,
  onVote,
  votedCardIds,
  rootCauses,
  cardTextById,
  onCreateActionItem,
  actionItems,
  onActionStatusChange,
  timerSeconds = 0,
  timerRunning = false,
  onTimerEnd,
  onExtendTimer,
  onStageChange,
  isFacilitator = false,
}) => {
  return (
    <Sider width={280} style={{ background: '#fff', padding: 16 }}>
      {stage === 'ideation' && timerSeconds > 0 && (
        <div style={{ marginBottom: 16 }}>
          <Timer
            label="Этап идей"
            remainingSeconds={timerSeconds}
            running={timerRunning}
            onEnd={onTimerEnd}
          />
          {isFacilitator && onExtendTimer && onStageChange && (
            <Space direction="vertical" style={{ width: '100%', marginTop: 8 }}>
              <Button size="small" block onClick={onExtendTimer} icon={<PlusOutlined />}>
                Продлить (+5 мин)
              </Button>
              <Button type="primary" size="small" block onClick={() => onStageChange('linking')} icon={<ForwardOutlined />}>
                Перейти к связям
              </Button>
            </Space>
          )}
        </div>
      )}
      {stage !== 'ideation' && timerSeconds > 0 && (
        <div style={{ marginBottom: 16 }}>
          <Timer
            remainingSeconds={timerSeconds}
            running={timerRunning}
            onEnd={onTimerEnd}
          />
        </div>
      )}
      {stage === 'voting' && (
        <div style={{ marginBottom: 16 }}>
          <VotingPanel
            topCards={topCards}
            remainingVotes={remainingVotes}
            maxVotes={maxVotes}
            onVote={onVote}
            votedCardIds={votedCardIds}
          />
        </div>
      )}
      {(stage === 'analysis' || stage === 'completed') && rootCauses.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <RootCausesPanel
            rootCauses={rootCauses}
            cardTextById={cardTextById}
            onCreateActionItem={onCreateActionItem}
          />
        </div>
      )}
      <div style={{ marginBottom: 16 }}>
        <ActionItemsList
          items={actionItems}
          onStatusChange={onActionStatusChange}
        />
      </div>
    </Sider>
  );
};

export default Sidebar;
