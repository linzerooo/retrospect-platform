import React, { useState } from 'react';
import { List, Select, Typography, Tag, Space } from 'antd';
import type { RcaIdea, RcaIdeaStatus } from '../../types';

const { Text } = Typography;

const STATUS_OPTS: { value: RcaIdeaStatus; label: string }[] = [
  { value: 'idea', label: 'Идея' },
  { value: 'will_implement', label: 'Сделаем' },
  { value: 'implemented', label: 'Сделано' },
  { value: 'rejected', label: 'Отклонено' },
];

export interface IdeaListProps {
  ideasByCause: Record<string, RcaIdea[]>;
  causes: Array<{ _id: string; text: string }>;
  onStatusChange: (ideaId: string, status: RcaIdeaStatus) => Promise<void>;
}

const IdeaList: React.FC<IdeaListProps> = ({ ideasByCause, causes, onStatusChange }) => {
  const [busy, setBusy] = useState<string | null>(null);
  const causeLabel = (id: string) => causes.find((c) => c._id === id)?.text ?? id;

  const flat = Object.entries(ideasByCause).flatMap(([causeId, ideas]) =>
    ideas.map((idea) => ({ ...idea, causeId }))
  );

  if (flat.length === 0) {
    return <Text type="secondary">Пока нет идей улучшений. Добавьте их у выбранной причины.</Text>;
  }

  return (
    <List
      size="small"
      dataSource={flat}
      renderItem={(item) => (
        <List.Item>
          <div style={{ width: '100%' }}>
            <Tag color="blue">{causeLabel(item.causeId).slice(0, 40)}</Tag>
            <div style={{ marginTop: 4 }}>{item.text}</div>
            <Space style={{ marginTop: 8 }}>
              <Select
                size="small"
                style={{ width: 160 }}
                value={item.status}
                options={STATUS_OPTS}
                loading={busy === item._id}
                onChange={async (v) => {
                  setBusy(item._id);
                  try {
                    await onStatusChange(item._id, v);
                  } finally {
                    setBusy(null);
                  }
                }}
              />
            </Space>
          </div>
        </List.Item>
      )}
    />
  );
};

export default IdeaList;
