import React from 'react';
import { Space, Button, Typography, Progress } from 'antd';
import { LikeOutlined, DislikeOutlined } from '@ant-design/icons';
import type { RcaCause } from '../../types';

const { Text } = Typography;

export interface RcaVotingPanelProps {
  cause: RcaCause | null;
  currentUserId: string;
  maxVotes: number;
  userVotesUsed: number;
  onVote: (value: 1 | -1) => Promise<void>;
}

const RcaVotingPanel: React.FC<RcaVotingPanelProps> = ({
  cause,
  currentUserId,
  maxVotes,
  userVotesUsed,
  onVote,
}) => {
  if (!cause) return <Text type="secondary">Выберите причину для голосования</Text>;

  const summary = cause.voteSummary ?? { up: 0, down: 0, byUser: {} };
  const my = summary.byUser?.[currentUserId];
  /** Можно проголосовать или сменить свой голос */
  const canInteract = my !== undefined || userVotesUsed < maxVotes;

  return (
    <div>
      <Text strong>Голоса за причину</Text>
      <div style={{ marginTop: 8 }}>
        <Space size="large">
          <span>
            <LikeOutlined style={{ color: '#52c41a' }} /> {summary.up}
          </span>
          <span>
            <DislikeOutlined style={{ color: '#ff4d4f' }} /> {summary.down}
          </span>
        </Space>
      </div>
      <div style={{ marginTop: 12 }}>
        <Text type="secondary" style={{ fontSize: 12 }}>
          Ваши голоса по причинам: {userVotesUsed} / {maxVotes}
        </Text>
        <Progress percent={Math.round((userVotesUsed / maxVotes) * 100)} size="small" showInfo={false} />
      </div>
      <Space style={{ marginTop: 12 }}>
        <Button
          type={my === 1 ? 'primary' : 'default'}
          icon={<LikeOutlined />}
          disabled={!canInteract}
          onClick={() => onVote(1)}
        >
          Like
        </Button>
        <Button
          danger={my === -1}
          icon={<DislikeOutlined />}
          disabled={!canInteract}
          onClick={() => onVote(-1)}
        >
          Dislike
        </Button>
      </Space>
    </div>
  );
};

export default RcaVotingPanel;
