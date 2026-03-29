import React, { useState, useEffect } from 'react';
import { Card as AntCard, Input, Button, Space, Typography, Tag } from 'antd';
import { LikeOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import type { RetroCard } from '../../types';

const { Text } = Typography;

const SHF_COLORS: Record<string, string> = {
  Keep: '#52c41a',
  Less: '#faad14',
  More: '#1890ff',
  Start: '#722ed1',
  Stop: '#eb2f96',
};

export interface CardProps {
  card: RetroCard;
  canVote?: boolean;
  hasVoted?: boolean;
  onVote?: () => void;
  onUpdate?: (text: string) => void;
  onDelete?: () => void;
  openInEditMode?: boolean;
  onEditEnd?: () => void;
  linkingMode?: boolean;
  selected?: boolean;
  onConnectionClick?: () => void;
  /** Переключить отбор карточки для RCA (этапы голосования / RCA) */
  onToggleRca?: () => void;
}

const Card: React.FC<CardProps> = ({
  card,
  canVote,
  hasVoted,
  onVote,
  onUpdate,
  onDelete,
  openInEditMode = false,
  onEditEnd,
  linkingMode,
  selected,
  onConnectionClick,
  onToggleRca,
}) => {
  const [editing, setEditing] = useState(openInEditMode);
  const [draftText, setDraftText] = useState(card.text);

  useEffect(() => {
    setDraftText(card.text);
  }, [card.text]);

  useEffect(() => {
    if (openInEditMode) setEditing(true);
  }, [openInEditMode]);

  const borderColor = card.shfCategory ? SHF_COLORS[card.shfCategory] ?? '#d9d9d9' : '#d9d9d9';
  const authorLabel = card.isAnonymous ? 'Анонимно' : (card.authorName || 'Участник');

  const handleSave = () => {
    if (onUpdate) onUpdate(draftText);
    setEditing(false);
    onEditEnd?.();
  };

  const handleCancel = () => {
    setDraftText(card.text);
    setEditing(false);
    onEditEnd?.();
  };

  return (
    <AntCard
      size="small"
      style={{
        marginTop: 8,
        position: 'sticky',
        top: 8,
        zIndex: 1,
        borderLeft: `4px solid ${borderColor}`,
        cursor: linkingMode ? 'pointer' : undefined,
        background: selected ? '#e6f7ff' : undefined,
      }}
      onClick={linkingMode ? onConnectionClick : undefined}
    >
      {editing && onUpdate ? (
        <Space direction="vertical" style={{ width: '100%' }}>
          <Input.TextArea
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            autoSize
            placeholder="Введите текст карточки..."
          />
          <Space>
            <Button size="small" onClick={handleSave}>
              Сохранить
            </Button>
            <Button size="small" onClick={handleCancel}>
              Отмена
            </Button>
          </Space>
        </Space>
      ) : (
        <>
          <Text>{card.text.trim() || '(пусто)'}</Text>
          <div style={{ marginTop: 4 }}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {card.isAnonymous && '🔒 '}
              {authorLabel}
            </Text>
          </div>
          {card.shfCategory && (
            <div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {card.shfCategory}
              </Text>
            </div>
          )}
          <div style={{ marginTop: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Space>
              {canVote && (
                <Button
                  type={hasVoted ? 'primary' : 'default'}
                  size="small"
                  icon={<LikeOutlined />}
                  onClick={(e) => {
                    e.stopPropagation();
                    onVote?.();
                  }}
                >
                  {card.votes}
                </Button>
              )}
              {!canVote && card.votes > 0 && (
                <Text type="secondary">
                  <LikeOutlined /> {card.votes}
                </Text>
              )}
            </Space>
            {onUpdate && (
              <Button type="text" size="small" icon={<EditOutlined />} onClick={() => setEditing(true)} />
            )}
            {onDelete && (
              <Button
                type="text"
                size="small"
                danger
                icon={<DeleteOutlined />}
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
              />
            )}
          </div>
          {onToggleRca && (
            <div style={{ marginTop: 8 }}>
              {card.selectedForRca && <Tag color="gold">Выбрана для RCA</Tag>}
              <Button
                size="small"
                type="link"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleRca();
                }}
              >
                {card.selectedForRca ? 'Убрать из RCA' : 'В RCA (макс. 2)'}
              </Button>
            </div>
          )}
        </>
      )}
    </AntCard>
  );
};

export default Card;
