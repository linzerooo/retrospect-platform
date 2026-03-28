import React, { useState } from 'react';
import { Card, List, Select, Typography } from 'antd';
import type { ActionItem } from '../../types';

const { Text } = Typography;

export type ActionItemStatusFilter = 'all' | 'pending' | 'in-progress' | 'done' | 'cancelled';

export interface ActionItemsListProps {
  items: ActionItem[];
  onStatusChange?: (actionId: string, status: ActionItem['status']) => void;
  onDelete?: (actionId: string) => void;
}

const statusLabels: Record<ActionItem['status'], string> = {
  pending: 'К выполнению',
  'in-progress': 'В работе',
  done: 'Выполнено',
  cancelled: 'Отменено',
};

const ActionItemsList: React.FC<ActionItemsListProps> = ({
  items,
  onStatusChange,
  onDelete,
}) => {
  const [filter, setFilter] = useState<ActionItemStatusFilter>('all');

  const filtered =
    filter === 'all' ? items : items.filter((i) => i.status === filter);

  return (
    <Card
      title="Action items"
      size="small"
      extra={
        <Select
          size="small"
          style={{ width: 140 }}
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'Все' },
            ...(Object.entries(statusLabels) as [ActionItem['status'], string][]).map(([k, v]) => ({
              value: k,
              label: v,
            })),
          ]}
        />
      }
    >
      <List
        size="small"
        dataSource={filtered}
        renderItem={(item) => (
          <List.Item
            actions={[
              onStatusChange && (
                <Select
                  key="status"
                  size="small"
                  style={{ width: 120 }}
                  value={item.status}
                  onChange={(v) => onStatusChange(item._id, v)}
                  options={(Object.entries(statusLabels) as [ActionItem['status'], string][]).map(
                    ([k, v]) => ({ value: k, label: v })
                  )}
                />
              ),
            ].filter(Boolean)}
          >
            <List.Item.Meta
              title={item.text}
              description={
                item.dueDate ? (
                  <Text type="secondary">До: {new Date(item.dueDate).toLocaleDateString()}</Text>
                ) : null
              }
            />
          </List.Item>
        )}
      />
    </Card>
  );
};

export default ActionItemsList;
