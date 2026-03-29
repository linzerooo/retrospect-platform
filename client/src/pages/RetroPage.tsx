import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Layout, Steps, Typography, Button, Space } from 'antd';
import { CopyOutlined, PlayCircleOutlined } from '@ant-design/icons';
import Board from '../components/board/Board';
import GraphView from '../components/graph/GraphView';
import Sidebar from '../components/retro/Sidebar';
import ConnectionCreator from '../components/retro/ConnectionCreator';
import RCAWorkspace from '../components/rca/RCAWorkspace';
import type { Retrospective, RootCause } from '../types';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import {
  selectCurrentRetro,
  selectRetroCards,
  selectRetroEdges,
  selectRetroActionItems,
  selectRetroLoading,
  selectIdeationTimerMinutes,
  selectCardToOpenInEditMode,
  fetchRetro,
  clearRetro,
  addCardOptimistic,
  setIdeationTimerMinutes,
  setCardToOpenInEditMode,
  updateCardRcaSelection,
} from '../store/slices/retroSlice';
import { clearRca } from '../store/slices/rcaSlice';
import { showNotification } from '../store/slices/uiSlice';
import { selectRootCauses, fetchRootCauses } from '../store/slices/analyticsSlice';
import { selectUser, selectToken } from '../store/slices/authSlice';
import {
  SOCKET_CONNECT,
  SOCKET_LEAVE_RETRO,
  SOCKET_EMIT_CARD_ADD,
  SOCKET_EMIT_CARD_UPDATE,
  SOCKET_EMIT_CARD_DELETE,
  SOCKET_EMIT_EDGE_ADD,
  SOCKET_EMIT_CARD_VOTE,
  SOCKET_EMIT_STAGE_CHANGE,
  SOCKET_EMIT_COMPLETE,
} from '../store/socketMiddleware';
import { addActionItem, updateActionItem } from '../store/slices/retroSlice';
import { clearRoomUsers } from '../store/slices/activeUsersSlice';
import * as rcaApi from '../services/rcaApi';

const { Content } = Layout;
const { Title, Text } = Typography;

const STAGE_STEPS = [
  { key: 'created', title: 'Создана' },
  { key: 'ideation', title: 'Идеи' },
  { key: 'voting', title: 'Голосование' },
  { key: 'rca_phase', title: 'RCA' },
  { key: 'analysis', title: 'Анализ' },
  { key: 'completed', title: 'Завершена' },
];

export default function RetroPage() {
  const { id } = useParams<{ id: string }>();
  const dispatch = useAppDispatch();
  const currentRetro = useAppSelector(selectCurrentRetro);
  const cards = useAppSelector(selectRetroCards);
  const edges = useAppSelector(selectRetroEdges);
  const actionItems = useAppSelector(selectRetroActionItems);
  const loading = useAppSelector(selectRetroLoading);
  const rootCauses = useAppSelector(selectRootCauses);
  const user = useAppSelector(selectUser);
  const token = useAppSelector(selectToken);

  const [connectionSourceId, setConnectionSourceId] = useState<string | null>(null);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [oneMinuteWarningShown, setOneMinuteWarningShown] = useState(false);
  const ideationTimerMinutes = useAppSelector(selectIdeationTimerMinutes);
  const cardToOpenInEditMode = useAppSelector(selectCardToOpenInEditMode);
  const isFacilitator = true;
  

  useEffect(() => {
    if (currentRetro?.status === 'ideation' && ideationTimerMinutes != null) {
      setTimerSeconds(ideationTimerMinutes * 60);
      setTimerRunning(true);
      dispatch(setIdeationTimerMinutes(null));
    }
  }, [currentRetro?.status, ideationTimerMinutes, dispatch]);

  useEffect(() => {
    if (currentRetro?.status === 'ideation' && timerSeconds > 0 && timerSeconds <= 60 && !oneMinuteWarningShown) {
      setOneMinuteWarningShown(true);
      dispatch(showNotification({ type: 'warning', message: 'До конца этапа идей осталась 1 минута' }));
    }
  }, [currentRetro?.status, timerSeconds, oneMinuteWarningShown, dispatch]);

  useEffect(() => {
    if (!id) return;
    dispatch(fetchRetro(id));
    dispatch(fetchRootCauses(id));
    if (token) {
      dispatch({ type: SOCKET_CONNECT, payload: { retroId: id } });
    }
    return () => {
      dispatch({ type: SOCKET_LEAVE_RETRO, payload: { retroId: id } });
      dispatch(clearRetro());
      dispatch(clearRca());
      dispatch(clearRoomUsers());
    };
  }, [id, token, dispatch]);

  const userId = user?._id ?? '';
  const votedCardIds = new Set(cards.filter((c) => (c.voters ?? []).includes(userId)).map((c) => c._id));
  const userVotesUsed = votedCardIds.size;

  const retro: Retrospective | null = currentRetro
    ? {
        _id: currentRetro.id,
        title: currentRetro.title,
        status: currentRetro.status,
        teamId: currentRetro.teamId,
        template: currentRetro.template as Retrospective['template'],
        columns: currentRetro.columns,
        cards,
        graph: { nodes: cards.map((c) => ({ id: c._id })), edges },
        actionItems,
        settings: currentRetro.settings,
        completedAt: currentRetro.completedAt,
        createdAt: currentRetro.createdAt ?? '',
        createdBy: currentRetro.createdBy,
      }
    : null;

  if (!id) return null;
  if (!retro && !loading) return <div>Ретроспектива не найдена</div>;
  if (!retro) return null;

  const isCreatedStage = retro.status === 'created';

  const currentStepIndex = STAGE_STEPS.findIndex((s) => s.key === retro?.status) ?? 0;
  const maxVotes = retro ? retro.settings?.maxVotesPerUser ?? 5 : 5;
  const topCards = retro ? [...retro.cards].sort((a, b) => (b.votes ?? 0) - (a.votes ?? 0)).slice(0, 10) : [];
  const cardTextById: Record<string, string> = {};
  (retro?.cards ?? []).forEach((c) => {
    cardTextById[c._id] = c.text;
  });

  const onVote = (cardId: string) => {
    if (retro?.status === 'created') return;
    dispatch({ type: SOCKET_EMIT_CARD_VOTE, payload: { retroId: id, cardId, action: 'like' as const } });
  };

  const onCardUpdate = (cardId: string, text: string) => {
    dispatch({ type: SOCKET_EMIT_CARD_UPDATE, payload: { retroId: id, cardId, text } });
  };

  const onCardDelete = (cardId: string) => {
    dispatch({ type: SOCKET_EMIT_CARD_DELETE, payload: { retroId: id, cardId } });
  };

  const onAddCard = (columnId: string, text: string, isAnonymous?: boolean) => {
    if (retro?.status !== 'ideation' && retro?.status !== 'created') return;
    const tempId = `temp-${Date.now()}`;
    dispatch(
      addCardOptimistic({
        _id: tempId,
        text,
        columnId,
        votes: 0,
        voters: [],
        createdAt: new Date().toISOString(),
      })
    );
    dispatch({
      type: SOCKET_EMIT_CARD_ADD,
      payload: { retroId: id, text, columnId, tempId, isAnonymous: !!isAnonymous },
    });
  };

  const onConnectionStart = (cardId: string) => setConnectionSourceId(cardId);
  const onConnectionCancel = () => setConnectionSourceId(null);
  const onConnectionEnd = (targetCardId: string) => {
    if (!connectionSourceId) return;
    const tempId = `edge-${Date.now()}`;
    dispatch({
      type: SOCKET_EMIT_EDGE_ADD,
      payload: { retroId: id, source: connectionSourceId, target: targetCardId, tempId },
    });
    setConnectionSourceId(null);
  };

  const onCreateActionItem = async (cardId: string) => {
    if (!id) return;
    const text = window.prompt('Текст задачи');
    if (!text?.trim()) return;
    await dispatch(addActionItem({ retroId: id, text: text.trim(), linkedCardIds: [cardId] }));
  };

  const onActionStatusChange = (actionId: string, status: import('../types').ActionItem['status']) => {
    if (!id) return;
    dispatch(updateActionItem({ retroId: id, actionId, status }));
  };

  const onStageChange = (stage: string) => {
    dispatch({ type: SOCKET_EMIT_STAGE_CHANGE, payload: { retroId: id, stage } });
  };

  const onToggleRcaCard = async (cardId: string) => {
    if (!id) return;
    try {
      const res = await rcaApi.toggleCardRcaSelection(id, cardId);
      if (res) dispatch(updateCardRcaSelection({ cardId: res.cardId, selectedForRca: res.selectedForRca }));
    } catch {
      /* handled by middleware */
    }
  };

  const onComplete = () => {
    dispatch({ type: SOCKET_EMIT_COMPLETE, payload: { retroId: id } });
  };

  const onTimerEnd = () => setTimerRunning(false);

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Content style={{ padding: 16 }}>
        {retro && (
          <>
            <Title level={2}>{retro.title}</Title>
            {retro.description && <Text type="secondary">{retro.description}</Text>}
            <Steps current={currentStepIndex} size="small" style={{ margin: '8px 0 16px' }}>
              {STAGE_STEPS.map((s) => (
                <Steps.Step key={s.key} title={s.title} />
              ))}
            </Steps>

            {isCreatedStage ? (
              <>
                {!isFacilitator ? (
                  <div style={{ marginBottom: 24, padding: 16, background: '#f6ffed', border: '1px solid #b7eb8f', borderRadius: 8 }}>
                    <Text>
                      Ретроспектива создана. Отправьте ссылку участникам и нажмите кнопку ниже, когда все будут готовы.
                    </Text>
                    <Space size="middle" style={{ marginTop: 12 }}>
                      <Button
                        icon={<CopyOutlined />}
                        onClick={() => {
                          if (!id) return;
                          const link = `${window.location.origin}/retros/${id}`;
                          navigator.clipboard?.writeText(link).catch(() => {});
                          alert('Ссылка скопирована: ' + link);
                        }}
                      >
                        Скопировать ссылку
                      </Button>
                      <Button
                        type="primary"
                        size="large"
                        icon={<PlayCircleOutlined />}
                        onClick={() => onStageChange('ideation')}
                      >
                        Начать этап генерации идей
                      </Button>
                    </Space>
                  </div>
                ) : (
                  <div style={{ marginBottom: 24 }}>
                    <Text>
                      Ретроспектива еще не началась. Ожидайте, когда фасилитатор запустит этап генерации идей.
                    </Text>
                  </div>
                )}

                <Board
                  columns={retro.columns}
                  cards={retro.cards}
                  stage={retro.status}
                  maxVotesPerUser={maxVotes}
                  userVotesUsed={userVotesUsed}
                  currentUserId={userId}
                  isFacilitator={!!isFacilitator}
                  cardToOpenInEditMode={cardToOpenInEditMode}
                  onVote={onVote}
                  onCardUpdate={onCardUpdate}
                  onCardDelete={onCardDelete}
                  onAddCard={onAddCard}
                  onCardEditEnd={() => dispatch(setCardToOpenInEditMode(null))}
                  linkingMode={false}
                  onConnectionStart={onConnectionStart}
                  onConnectionEnd={onConnectionEnd}
                  selectedForConnection={connectionSourceId}
                />
              </>
            ) : (
              <>
                <ConnectionCreator
                  active={retro.status === 'linking'}
                  sourceCardId={connectionSourceId}
                  sourceCardText={connectionSourceId ? cardTextById[connectionSourceId] : undefined}
                  onConfirm={onConnectionEnd}
                  onCancel={onConnectionCancel}
                />
                {retro.status === 'rca_phase' && id && <RCAWorkspace retroId={id} />}
                <Board
                  columns={retro.columns}
                  cards={retro.cards}
                  stage={retro.status}
                  maxVotesPerUser={maxVotes}
                  userVotesUsed={userVotesUsed}
                  currentUserId={userId}
                  isFacilitator={!!isFacilitator}
                  cardToOpenInEditMode={cardToOpenInEditMode}
                  onVote={onVote}
                  onCardUpdate={onCardUpdate}
                  onCardDelete={onCardDelete}
                  onAddCard={onAddCard}
                  onCardEditEnd={() => dispatch(setCardToOpenInEditMode(null))}
                  linkingMode={retro.status === 'linking'}
                  onConnectionStart={onConnectionStart}
                  onConnectionEnd={onConnectionEnd}
                  selectedForConnection={connectionSourceId}
                  onToggleRcaCard={(retro.status === 'voting' || retro.status === 'rca_phase') ? onToggleRcaCard : undefined}
                />
                {(retro.status === 'analysis' || retro.status === 'completed') && (
                  <div style={{ marginTop: 24 }}>
                    <Text strong>Граф связей</Text>
                    <GraphView graph={retro.graph} cards={retro.cards} rootCauses={rootCauses as RootCause[]} />
                  </div>
                )}
              </>
            )}
          </>
        )}
      </Content>
      {retro && (
        <Sidebar
          stage={retro.status}
          topCards={topCards}
          remainingVotes={maxVotes - userVotesUsed}
          maxVotes={maxVotes}
          onVote={onVote}
          votedCardIds={votedCardIds}
          rootCauses={rootCauses}
          cardTextById={cardTextById}
          onCreateActionItem={onCreateActionItem}
          actionItems={retro.actionItems}
          onActionStatusChange={onActionStatusChange}
          timerSeconds={timerSeconds}
          timerRunning={timerRunning}
          onTimerEnd={onTimerEnd}
          onExtendTimer={() => setTimerSeconds((s) => s + 5 * 60)}
          onStageChange={onStageChange}
          isFacilitator={!!isFacilitator}
        />
      )}
    </Layout>
  );
}
