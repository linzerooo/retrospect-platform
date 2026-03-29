import React from 'react';
import { Layout, Button, Space } from 'antd';
import {
  PlusOutlined,
  ForwardOutlined,
  ApartmentOutlined,
  BarChartOutlined,
  LikeOutlined,
} from '@ant-design/icons';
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
  isFacilitator = true,
}) => {
  console.log('isFacilitator', isFacilitator);
  return (
    <Sider width={280} style={{ background: '#fff', padding: 16 }}>
      {stage === 'ideation' && timerSeconds > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'stretch',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ flex: '1 1 160px', minWidth: 0 }}>
              <Timer
                label="Этап идей"
                remainingSeconds={timerSeconds}
                running={timerRunning}
                onEnd={onTimerEnd}
              />
            </div>
            {isFacilitator && onStageChange && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  minWidth: 148,
                  flex: '0 0 auto',
                }}
              >
                <Button
                  type="primary"
                  block
                  icon={<LikeOutlined />}
                  onClick={() => onStageChange('voting')}
                >
                  К голосованию
                </Button>
              </div>
            )}
          </div>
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
      {stage === 'linking' && isFacilitator && onStageChange && (
        <div style={{ marginBottom: 16 }}>
          <Space direction="vertical" style={{ width: '100%' }}>
            <Button type="primary" block icon={<ForwardOutlined />} onClick={() => onStageChange('voting')}>
              Перейти к голосованию
            </Button>
          </Space>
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
          {isFacilitator && onStageChange && (
            <Space direction="vertical" style={{ width: '100%', marginTop: 12 }}>
              <Button type="primary" block icon={<ApartmentOutlined />} onClick={() => onStageChange('rca_phase')}>
                Фаза RCA (причины)
              </Button>
            </Space>
          )}
        </div>
      )}
      {stage === 'rca_phase' && isFacilitator && onStageChange && (
        <div style={{ marginBottom: 16 }}>
          <Space direction="vertical" style={{ width: '100%' }}>
            <Button type="primary" block icon={<BarChartOutlined />} onClick={() => onStageChange('analysis')}>
              Перейти к анализу
            </Button>
          </Space>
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
