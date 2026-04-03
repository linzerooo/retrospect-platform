import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Layout, Steps, Typography, Button, Space } from 'antd';
import { CopyOutlined, PlayCircleOutlined } from '@ant-design/icons';
import Board from '../components/board/Board';
import Sidebar from '../components/retro/Sidebar';
import ConnectionCreator from '../components/retro/ConnectionCreator';
import RCAWorkspace from '../components/rca/RCAWorkspace';
import CompletedWorkspace from '../components/completed/CompletedWorkspace';
import type { Retrospective, RootCause } from '../types';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import {
  selectCurrentRetro,
  selectRetroCards,
  selectRetroEdges,
  selectRetroActionItems,
  selectRetroParticipants,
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
  { key: 'linking', title: 'Связи' },
  { key: 'rca_phase', title: 'RCA' },
  { key: 'completed', title: 'Завершена' },
];

export default function RetroPage() {
  const { id } = useParams<{ id: string }>();
  const dispatch = useAppDispatch();
  const currentRetro = useAppSelector(selectCurrentRetro);
  const cards = useAppSelector(selectRetroCards);
  const edges = useAppSelector(selectRetroEdges);
  const actionItems = useAppSelector(selectRetroActionItems);
  const participants = useAppSelector(selectRetroParticipants);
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

  const currentStepIndex = Math.max(0, STAGE_STEPS.findIndex((s) => s.key === retro?.status));
  const maxVotes = retro ? retro.settings?.maxVotesPerUser ?? 5 : 5;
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

  const onActionUpdate = async (
    actionId: string,
    patch: { status?: import('../types').ActionItem['status']; text?: string; assignedTo?: string; dueDate?: string }
  ) => {
    if (!id) return;
    await dispatch(updateActionItem({ retroId: id, actionId, ...patch }));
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
            <div
              style={{
                marginTop: 12,
                marginBottom: 16,
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ flex: '1 1 640px' }}>
                <Steps
                  current={currentStepIndex}
                  size="small"
                  onChange={(nextIdx) => {
                    if (nextIdx === currentStepIndex) return;
                    const nextStage = STAGE_STEPS[nextIdx]?.key;
                    if (!nextStage) return;
                    onStageChange(nextStage);
                  }}
                >
                  {STAGE_STEPS.map((s) => (
                    <Steps.Step key={s.key} title={s.title} />
                  ))}
                </Steps>
              </div>
              <Sidebar
                timerSeconds={timerSeconds}
                timerRunning={timerRunning}
                onTimerEnd={onTimerEnd}
              />
            </div>

            {isCreatedStage ? (
              <>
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
                {retro.status !== 'completed' && (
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
                    onToggleRcaCard={(retro.status === 'linking' || retro.status === 'rca_phase') ? onToggleRcaCard : undefined}
                  />
                )}
                {retro.status === 'completed' && id && (
                  <CompletedWorkspace
                    retroId={id}
                    rootCauses={rootCauses as RootCause[]}
                    actionItems={retro.actionItems}
                    participants={participants}
                    onAddActionItem={async ({ text, linkedCardIds, assignedTo }) => {
                      await dispatch(addActionItem({ retroId: id, text, linkedCardIds, assignedTo }));
                    }}
                    onUpdateActionItem={onActionUpdate}
                  />
                )}
              </>
            )}
          </>
        )}
      </Content>
    </Layout>
  );
}
