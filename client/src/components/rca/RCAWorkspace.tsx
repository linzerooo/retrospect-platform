import React, { useCallback, useEffect, useState } from 'react';
import { Button, Space, Typography, Alert, Row, Col } from 'antd';
import { PlusOutlined, LeftOutlined, RightOutlined } from '@ant-design/icons';
import { useAppDispatch, useAppSelector } from '../../hooks/redux';
import { selectUser } from '../../store/slices/authSlice';
import { fetchRcaProblems, selectRcaCategories, selectRcaProblems, selectRcaVoteSettings } from '../../store/slices/rcaSlice';
import * as rcaApi from '../../services/rcaApi';
import CauseEffectGraph from './CauseEffectGraph';
import CauseEditor from './CauseEditor';
import RcaVotingPanel from './RcaVotingPanel';
import IdeaList from './IdeaList';
import CategoryFilter from './CategoryFilter';
import CategoryManager from './CategoryManager';
import type { RcaCause } from '../../types';

const { Title, Paragraph, Text } = Typography;

export interface RCAWorkspaceProps {
  retroId: string;
}

const RCAWorkspace: React.FC<RCAWorkspaceProps> = ({ retroId }) => {
  const dispatch = useAppDispatch();
  const problems = useAppSelector(selectRcaProblems);
  const categories = useAppSelector(selectRcaCategories);
  const voteSettings = useAppSelector(selectRcaVoteSettings);
  const user = useAppSelector(selectUser);
  const userId = user?._id ?? '';

  const [selectedCauseId, setSelectedCauseId] = useState<string | null>(null);
  const [categoryFilterIds, setCategoryFilterIds] = useState<string[]>([]);
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState(false);

  useEffect(() => {
    dispatch(fetchRcaProblems(retroId));
  }, [retroId, dispatch]);

  const active = problems[0];

  useEffect(() => {
    setSelectedCauseId(null);
  }, [active?.card?._id]);

  const selectedCause: RcaCause | null =
    active && selectedCauseId ? active.causes.find((c) => c._id === selectedCauseId) ?? null : null;

  const visibleCauses =
    active?.causes.filter((c) => {
      if (categoryFilterIds.length === 0) return true;
      const ids = c.categoryIds || [];
      return ids.some((id) => categoryFilterIds.includes(id));
    }) ?? [];
  const problemRootId = active ? `problem-${active.card._id}` : '';
  const visibleCauseSet = new Set(visibleCauses.map((c) => c._id));
  const isVisibleEndpoint = (id: string) => id === problemRootId || visibleCauseSet.has(id);
  const visibleLinks = active?.links.filter((l) => isVisibleEndpoint(l.fromCauseId) && isVisibleEndpoint(l.toCauseId)) ?? [];
  const visibleIdeasByCause: Record<string, import('../../types').RcaIdea[]> = {};
  Object.entries(active?.ideasByCause || {}).forEach(([cid, ideas]) => {
    if (visibleCauseSet.has(cid)) visibleIdeasByCause[cid] = ideas;
  });

  useEffect(() => {
    if (selectedCauseId && !visibleCauseSet.has(selectedCauseId)) {
      setSelectedCauseId(null);
    }
  }, [selectedCauseId, visibleCauseSet]);

  const onAddCause = () => {
    if (!active) return;
    const text = window.prompt('Текст новой причины (можно углублять сколько угодно):');
    if (!text?.trim()) return;
    rcaApi.createCause(retroId, {
      problemCardId: active.card._id,
      text: text.trim(),
      position: { x: 100 + Math.random() * 160, y: 80 + Math.random() * 160 },
      categoryIds: categoryFilterIds,
    });
  };

  const onConnectLink = useCallback(
    async (from: string, to: string) => {
      await rcaApi.createCauseLink(retroId, from, to);
    },
    [retroId]
  );

  const onPositionCommit = useCallback(
    (causeId: string, x: number, y: number) => {
      rcaApi.updateCause(retroId, causeId, { position: { x, y } }).catch(() => {});
    },
    [retroId]
  );

  const maxV = voteSettings?.maxVotesPerUser ?? 5;
  const usedV = voteSettings?.userVotesUsed ?? 0;

  if (problems.length === 0) {
    return (
      <Alert
        type="info"
        showIcon
        message="Нет проблем для RCA"
        description="Выберите карточку на доске кнопкой «Запустить RCA от этой карточки», затем фасилитатор запустит фазу RCA."
      />
    );
  }

  return (
    <div style={{ marginBottom: 24 }}>
      <Title level={4}>Анализ корневых причин (RCA)</Title>
      <Alert
        style={{ marginBottom: 16 }}
        type="info"
        message="RCA по выбранной карточке"
        description={
          <>
            <Paragraph style={{ marginBottom: 4 }}>
              Корневая вершина графа - текст выбранной карточки ретроспективы. Добавляйте причины и связывайте их как
              «причина → следствие», чтобы последовательно углублять анализ.
            </Paragraph>
            <Text type="secondary">Узлы с несколькими исходящими связями подсвечиваются как потенциальные «хабы».</Text>
          </>
        }
      />
      <Space direction="vertical" style={{ width: '100%', marginBottom: 12 }}>
        <CategoryFilter categories={categories} selectedIds={categoryFilterIds} onChange={setCategoryFilterIds} />
        <CategoryManager retroId={retroId} categories={categories} />
      </Space>
      <div style={{ position: 'relative' }}>
        <div
          style={{
            position: 'absolute',
            right: 0,
            top: 8,
            zIndex: 5,
          }}
        >
          <Button
            size="small"
            icon={rightPanelCollapsed ? <LeftOutlined /> : <RightOutlined />}
            onClick={() => setRightPanelCollapsed((v) => !v)}
          >
            {rightPanelCollapsed ? 'Показать панель' : 'Свернуть панель'}
          </Button>
        </div>
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={15}>
          <Space style={{ marginBottom: 8 }}>
            <Button type="primary" icon={<PlusOutlined />} onClick={onAddCause}>
              Добавить причину
            </Button>
            <Text type="secondary">Перетаскивайте узлы. Соединяйте выход снизу со входом сверху.</Text>
          </Space>
          <CauseEffectGraph
            key={active.card._id}
            retroId={retroId}
            problemCardId={active.card._id}
            problemText={active.card.text}
            causes={visibleCauses}
            links={visibleLinks}
            categories={categories}
            selectedCauseId={selectedCauseId}
            onSelectCause={setSelectedCauseId}
            onConnectLink={onConnectLink}
            onPositionCommit={onPositionCommit}
          />
          </Col>
          {!rightPanelCollapsed && (
            <Col xs={24} lg={9}>
              <div style={{ padding: 12, background: '#fafafa', borderRadius: 8, marginBottom: 16 }}>
                <Title level={5}>Редактирование</Title>
                <CauseEditor
                  cause={selectedCause}
                  categories={categories}
                  onSave={async (updates) => {
                    if (!selectedCause) return;
                    await rcaApi.updateCause(retroId, selectedCause._id, updates);
                  }}
                  onDelete={async () => {
                    if (!selectedCause) return;
                    await rcaApi.deleteCause(retroId, selectedCause._id);
                    setSelectedCauseId(null);
                  }}
                />
              </div>
              <div style={{ padding: 12, background: '#fafafa', borderRadius: 8, marginBottom: 16 }}>
                <Title level={5}>Голосование за причины</Title>
                <RcaVotingPanel
                  cause={selectedCause}
                  currentUserId={userId}
                  maxVotes={maxV}
                  userVotesUsed={usedV}
                  onVote={async (value) => {
                    if (!selectedCause) return;
                    await rcaApi.setCauseVote(retroId, selectedCause._id, value);
                    dispatch(fetchRcaProblems(retroId));
                  }}
                />
              </div>
              <div style={{ padding: 12, background: '#fafafa', borderRadius: 8, marginBottom: 16 }}>
                <Title level={5}>Идея к выбранной причине</Title>
                <Button
                  size="small"
                  disabled={!selectedCause}
                  onClick={() => {
                    if (!selectedCause) return;
                    const t = window.prompt('Текст идеи улучшения');
                    if (t?.trim()) rcaApi.createRcaIdea(retroId, selectedCause._id, t.trim());
                  }}
                >
                  Добавить идею
                </Button>
              </div>
              <div style={{ padding: 12, background: '#fafafa', borderRadius: 8 }}>
                <Title level={5}>Все идеи</Title>
                <IdeaList
                  ideasByCause={visibleIdeasByCause}
                  causes={visibleCauses}
                  onStatusChange={async (ideaId, status) => {
                    await rcaApi.updateRcaIdea(retroId, ideaId, { status });
                  }}
                />
              </div>
            </Col>
          )}
        </Row>
      </div>
    </div>
  );
};

export default RCAWorkspace;
