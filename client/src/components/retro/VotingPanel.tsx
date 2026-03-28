import React from 'react';
import { Card, List, Button, Typography } from 'antd';
import { LikeOutlined } from '@ant-design/icons';
import type { RetroCard } from '../../types';

const { Text } = Typography;

export interface VotingPanelProps {
  topCards: RetroCard[];
  remainingVotes: number;
  maxVotes: number;
  onVote: (cardId: string) => void;
  votedCardIds: Set<string>;
}

const VotingPanel: React.FC<VotingPanelProps> = ({
  topCards,
  remainingVotes,
  maxVotes,
  onVote,
  votedCardIds,
}) => {
  return (
    <Card title="Голосование" size="small">
      <Text type="secondary">
        Осталось голосов: {remainingVotes} / {maxVotes}
      </Text>
      <List
        size="small"
        dataSource={topCards}
        style={{ marginTop: 8 }}
        renderItem={(card) => (
          <List.Item
            actions={[
              remainingVotes > 0 && (
                <Button
                  key="vote"
                  type={votedCardIds.has(card._id) ? 'primary' : 'default'}
                  size="small"
                  icon={<LikeOutlined />}
                  onClick={() => onVote(card._id)}
                >
                  {card.votes}
                </Button>
              ),
            ].filter(Boolean)}
          >
            <Text ellipsis style={{ maxWidth: 180 }}>
              {card.text}
            </Text>
          </List.Item>
        )}
      />
    </Card>
  );
};

export default VotingPanel;
