import React from 'react';
import { Card, List, Button, Typography } from 'antd';
import type { RootCause } from '../../types';

const { Text } = Typography;

export interface RootCausesPanelProps {
  rootCauses: RootCause[];
  cardTextById?: Record<string, string>;
  onCreateActionItem?: (cardId: string) => void;
}

const RootCausesPanel: React.FC<RootCausesPanelProps> = ({
  rootCauses,
  cardTextById = {},
  onCreateActionItem,
}) => {
  return (
    <Card
      title="Корневые причины"
      size="small"
      extra={
        onCreateActionItem && rootCauses.length > 0 ? (
          <Button size="small" onClick={() => onCreateActionItem(rootCauses[0].nodeId)}>
            Создать action item
          </Button>
        ) : null
      }
    >
      <List
        size="small"
        dataSource={rootCauses.slice(0, 5)}
        renderItem={(r) => (
          <List.Item
            actions={
              onCreateActionItem
                ? [
                    <Button key="action" type="link" size="small" onClick={() => onCreateActionItem(r.nodeId)}>
                      Action
                    </Button>,
                  ]
                : undefined
            }
          >
            <List.Item.Meta
              title={`#${r.rank} in-degree: ${r.inDegree}, голосов: ${r.votes}`}
              description={cardTextById[r.nodeId] ?? r.nodeId}
            />
          </List.Item>
        )}
      />
    </Card>
  );
};

export default RootCausesPanel;
