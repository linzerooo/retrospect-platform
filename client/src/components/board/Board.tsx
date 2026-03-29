import React from 'react';
import { Row, Col, Button } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import Card from './Card';
import type { RetroColumn, RetroCard } from '../../types';

export interface BoardProps {
  columns: RetroColumn[];
  cards: RetroCard[];
  stage: string;
  maxVotesPerUser: number;
  userVotesUsed: number;
  currentUserId: string;
  isFacilitator: boolean;
  anonymousVoting?: boolean;
  cardToOpenInEditMode: string | null;
  onVote: (cardId: string) => void;
  onCardUpdate?: (cardId: string, text: string) => void;
  onCardDelete?: (cardId: string) => void;
  onAddCard?: (columnId: string, text: string, isAnonymous?: boolean) => void;
  onCardEditEnd?: () => void;
  linkingMode?: boolean;
  onConnectionStart?: (cardId: string) => void;
  onConnectionEnd?: (cardId: string) => void;
  selectedForConnection?: string | null;
  onToggleRcaCard?: (cardId: string) => void;
}

const Board: React.FC<BoardProps> = ({
  columns,
  cards,
  stage,
  maxVotesPerUser,
  userVotesUsed,
  currentUserId,
  isFacilitator,
  cardToOpenInEditMode,
  onVote,
  onCardUpdate,
  onCardDelete,
  onAddCard,
  onCardEditEnd,
  linkingMode,
  onConnectionStart,
  onConnectionEnd,
  selectedForConnection,
  onToggleRcaCard,
}) => {
  const sortedColumns = [...columns].sort((a, b) => a.order - b.order);
  const isIdeation = stage === 'ideation';

  return (
    <Row gutter={[16, 16]}>
      {sortedColumns.map((col) => {
        const columnCards = cards.filter((c) => c.columnId === col.id);
        return (
          <Col key={col.id} xs={24} sm={12} md={8} lg={6}>
            <div
              style={{
                border: '1px solid #d9d9d9',
                borderRadius: 8,
                padding: 12,
                minHeight: 200,
                background: '#fafafa',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontWeight: 600 }}>{col.title}</span>
                <span style={{ fontSize: 12, color: '#888' }}>{columnCards.length}</span>
              </div>
              {columnCards.map((c) => {
                const canDelete = isFacilitator || (!c.isAnonymous && c.authorId === currentUserId);
                return (
                  <Card
                    key={c._id}
                    card={c}
                    canVote={stage === 'voting' && userVotesUsed < maxVotesPerUser}
                    hasVoted={c.voters?.length > 0}
                    onVote={() => onVote(c._id)}
                    onUpdate={onCardUpdate ? (text) => onCardUpdate(c._id, text) : undefined}
                    onDelete={canDelete && onCardDelete ? () => onCardDelete(c._id) : undefined}
                    openInEditMode={cardToOpenInEditMode === c._id}
                    onEditEnd={onCardEditEnd}
                    linkingMode={linkingMode}
                    selected={selectedForConnection === c._id}
                    onConnectionClick={
                      linkingMode
                        ? selectedForConnection
                          ? () => onConnectionEnd?.(c._id)
                          : () => onConnectionStart?.(c._id)
                        : undefined
                    }
                    onToggleRca={onToggleRcaCard ? () => onToggleRcaCard(c._id) : undefined}
                  />
                );
              })}
              {onAddCard && isIdeation && (
                <div style={{ marginTop: 8 }}>
                  <Button
                    type="dashed"
                    block
                    icon={<PlusOutlined />}
                    onClick={() => onAddCard(col.id, '.', false)}
                  >
                    Добавить карточку
                  </Button>
                </div>
                )}
              </div>
          </Col>
        );
      })}
    </Row>
  );
};

export default Board;
