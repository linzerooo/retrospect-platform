import React from 'react';
import { Layout, Button, Space } from 'antd';
import {
  PlusOutlined,
  ForwardOutlined,
  ApartmentOutlined,
  BarChartOutlined,
  LeftOutlined,
  RightOutlined,
} from '@ant-design/icons';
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
}) => {
  const [collapsed, setCollapsed] = React.useState(false);

  return (
    <Sider
      width={280}
      collapsedWidth={48}
      collapsible
      collapsed={collapsed}
      trigger={null}
      style={{ background: '#fff', padding: collapsed ? 8 : 16 }}
    >
      <div style={{ display: 'flex', justifyContent: collapsed ? 'center' : 'flex-end', marginBottom: collapsed ? 0 : 8 }}>
        <Button
          type="text"
          size="small"
          icon={collapsed ? <LeftOutlined /> : <RightOutlined />}
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? 'Развернуть боковую панель' : 'Свернуть боковую панель'}
        />
      </div>

      {!collapsed && stage === 'ideation' && timerSeconds > 0 && (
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
            {onStageChange && (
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
                  icon={<ForwardOutlined />}
                  onClick={() => onStageChange('linking')}
                >
                  К связям
                </Button>
              </div>
            )}
          </div>
          {onExtendTimer && onStageChange && (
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
      {!collapsed && stage !== 'ideation' && timerSeconds > 0 && (
        <div style={{ marginBottom: 16 }}>
          <Timer
            remainingSeconds={timerSeconds}
            running={timerRunning}
            onEnd={onTimerEnd}
          />
        </div>
      )}
      {!collapsed && stage === 'linking' && onStageChange && (
        <div style={{ marginBottom: 16 }}>
          <Space direction="vertical" style={{ width: '100%' }}>
            <Button type="primary" block icon={<ApartmentOutlined />} onClick={() => onStageChange('rca_phase')}>
              Запустить RCA
            </Button>
          </Space>
        </div>
      )}
      {!collapsed && stage === 'rca_phase' && onStageChange && (
        <div style={{ marginBottom: 16 }}>
          <Space direction="vertical" style={{ width: '100%' }}>
            <Button type="primary" block icon={<BarChartOutlined />} onClick={() => onStageChange('analysis')}>
              Перейти к анализу
            </Button>
          </Space>
        </div>
      )}
      {!collapsed && (stage === 'analysis' || stage === 'completed') && rootCauses.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <RootCausesPanel
            rootCauses={rootCauses}
            cardTextById={cardTextById}
            onCreateActionItem={onCreateActionItem}
          />
        </div>
      )}
      {!collapsed && <div style={{ marginBottom: 16 }}>
        <ActionItemsList
          items={actionItems}
          onStatusChange={onActionStatusChange}
        />
      </div>}
    </Sider>
  );
};

export default Sidebar;
