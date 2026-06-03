import React, { useCallback, useEffect, useState } from 'react';
import { Button, Space, Typography, Alert, Row, Col, Card as AntCard, Tag, Modal, Input } from 'antd';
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
import type { RcaCause, RcaSuggestion } from '../../types';
import { addActionItem } from '../../store/slices/retroSlice';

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
  const [aiSuggestionsByCauseId, setAiSuggestionsByCauseId] = useState<Record<string, RcaSuggestion[]>>({});
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiActionLoadingKey, setAiActionLoadingKey] = useState<string | null>(null);

  const [addCauseModalOpen, setAddCauseModalOpen] = useState(false);
  const [addCauseText, setAddCauseText] = useState('');
  const [addIdeaModalOpen, setAddIdeaModalOpen] = useState(false);
  const [addIdeaText, setAddIdeaText] = useState('');

  useEffect(() => {
    dispatch(fetchRcaProblems(retroId));
  }, [retroId, dispatch]);

  const active = problems[0];

  useEffect(() => {
    setSelectedCauseId(null);
  }, [active?.card?._id]);

  const selectedCause: RcaCause | null =
    active && selectedCauseId ? active.causes.find((c) => c._id === selectedCauseId) ?? null : null;
  const selectedCauseSuggestions = selectedCause ? aiSuggestionsByCauseId[selectedCause._id] ?? null : null;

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
    setAddCauseText('');
    setAddCauseModalOpen(true);
  };

  const handleAddCauseConfirm = () => {
    if (!active || !addCauseText.trim()) return;
    rcaApi.createCause(retroId, {
      problemCardId: active.card._id,
      text: addCauseText.trim(),
      position: { x: 100 + Math.random() * 160, y: 80 + Math.random() * 160 },
      categoryIds: categoryFilterIds,
    });
    setAddCauseModalOpen(false);
    setAddCauseText('');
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

  useEffect(() => {
    if (!selectedCause) return;
    if (aiSuggestionsByCauseId[selectedCause._id]) return;
    rcaApi
      .getLatestCauseSuggestions(retroId, selectedCause._id)
      .then((res) => {
        if (res?.suggestions?.length) {
          setAiSuggestionsByCauseId((prev) => ({
            ...prev,
            [selectedCause._id]: res.suggestions,
          }));
        }
      })
      .catch(() => {});
  }, [selectedCause, retroId, aiSuggestionsByCauseId]);

  const buildChainToCause = useCallback(
    (focusCauseId: string): string[] => {
      if (!active) return [focusCauseId];
      const rootId = `problem-${active.card._id}`;
      const graph = new Map<string, Set<string>>();
      const add = (a: string, b: string) => {
        if (!graph.has(a)) graph.set(a, new Set());
        graph.get(a)?.add(b);
      };
      (active.links || []).forEach((l) => {
        add(l.fromCauseId, l.toCauseId);
        add(l.toCauseId, l.fromCauseId);
      });
      const q = [rootId];
      const prev = new Map<string, string | null>([[rootId, null]]);
      while (q.length) {
        const cur = q.shift() as string;
        if (cur === focusCauseId) break;
        const next = graph.get(cur);
        if (!next) continue;
        next.forEach((node) => {
          if (!prev.has(node)) {
            prev.set(node, cur);
            q.push(node);
          }
        });
      }
      if (!prev.has(focusCauseId)) return [rootId, focusCauseId];
      const path: string[] = [];
      let cur: string | null = focusCauseId;
      while (cur != null) {
        path.push(cur);
        cur = prev.get(cur) ?? null;
      }
      return path.reverse();
    },
    [active]
  );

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
                    setAddIdeaText('');
                    setAddIdeaModalOpen(true);
                  }}
                >
                  Добавить идею
                </Button>
              </div>
              <div style={{ padding: 12, background: '#fafafa', borderRadius: 8, marginBottom: 16 }}>
                <Title level={5}>AI-рекомендации</Title>
                {aiError && <Alert type="error" showIcon message={aiError} style={{ marginBottom: 8 }} />}
                <Button
                  size="small"
                  type="primary"
                  loading={aiLoading}
                  disabled={!selectedCause}
                  onClick={async () => {
                    if (!selectedCause) return;
                    setAiError(null);
                    setAiLoading(true);
                    try {
                      const chain = buildChainToCause(selectedCause._id);
                      const res = await rcaApi.getCauseSuggestions(retroId, chain);
                      setAiSuggestionsByCauseId((prev) => ({
                        ...prev,
                        [selectedCause._id]: res?.suggestions ?? [],
                      }));
                    } catch (e) {
                      setAiError(e instanceof Error ? e.message : 'Не удалось получить рекомендации');
                    } finally {
                      setAiLoading(false);
                    }
                  }}
                >
                  AI: предложить 3 решения
                </Button>
                {!selectedCause && (
                  <div style={{ marginTop: 8 }}>
                    <Text type="secondary">Выберите причину на графе</Text>
                  </div>
                )}
                {selectedCause && selectedCauseSuggestions && (
                  <Space direction="vertical" style={{ width: '100%', marginTop: 10 }}>
                    {selectedCauseSuggestions.map((s, idx) => (
                      <AntCard key={`${s.title}-${idx}`} size="small" style={{ borderRadius: 8 }}>
                        <Space direction="vertical" size={4} style={{ width: '100%' }}>
                          <Text strong>{s.title}</Text>
                          <Space size={6} wrap>
                            <Tag>{s.solutionType}</Tag>
                            <Tag color="blue">Impact: {s.expectedImpact}</Tag>
                          </Space>
                          <Text>{s.rationale}</Text>
                          <Text type="secondary">Первый шаг: {s.firstStep}</Text>
                          <Space>
                            <Button
                              size="small"
                              loading={aiActionLoadingKey === `idea-${idx}`}
                              onClick={async () => {
                                if (!selectedCause) return;
                                setAiActionLoadingKey(`idea-${idx}`);
                                try {
                                  const ideaText = `${s.title}. ${s.rationale} Первый шаг: ${s.firstStep}`;
                                  await rcaApi.createRcaIdea(retroId, selectedCause._id, ideaText);
                                } finally {
                                  setAiActionLoadingKey(null);
                                }
                              }}
                            >
                              Добавить в идеи
                            </Button>
                            <Button
                              size="small"
                              loading={aiActionLoadingKey === `action-${idx}`}
                              onClick={async () => {
                                if (!active) return;
                                setAiActionLoadingKey(`action-${idx}`);
                                try {
                                  const actionText = `[AI] ${s.title}: ${s.firstStep}`;
                                  await dispatch(
                                    addActionItem({
                                      retroId,
                                      text: actionText,
                                      linkedCardIds: [active.card._id],
                                    })
                                  );
                                } finally {
                                  setAiActionLoadingKey(null);
                                }
                              }}
                            >
                              Добавить в action item
                            </Button>
                          </Space>
                        </Space>
                      </AntCard>
                    ))}
                  </Space>
                )}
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
      <Modal
        title="Добавить причину"
        open={addCauseModalOpen}
        onOk={handleAddCauseConfirm}
        onCancel={() => setAddCauseModalOpen(false)}
        okText="Добавить"
        cancelText="Отмена"
        okButtonProps={{ disabled: !addCauseText.trim() }}
      >
        <Input.TextArea
          autoFocus
          rows={3}
          placeholder="Текст новой причины (можно углублять сколько угодно)"
          value={addCauseText}
          onChange={(e) => setAddCauseText(e.target.value)}
          onPressEnter={(e) => { if (!e.shiftKey) { e.preventDefault(); handleAddCauseConfirm(); } }}
        />
      </Modal>
      <Modal
        title="Добавить идею улучшения"
        open={addIdeaModalOpen}
        onOk={() => {
          if (!selectedCause || !addIdeaText.trim()) return;
          rcaApi.createRcaIdea(retroId, selectedCause._id, addIdeaText.trim());
          setAddIdeaModalOpen(false);
          setAddIdeaText('');
        }}
        onCancel={() => setAddIdeaModalOpen(false)}
        okText="Добавить"
        cancelText="Отмена"
        okButtonProps={{ disabled: !addIdeaText.trim() }}
      >
        <Input.TextArea
          autoFocus
          rows={3}
          placeholder="Текст идеи улучшения"
          value={addIdeaText}
          onChange={(e) => setAddIdeaText(e.target.value)}
          onPressEnter={(e) => { if (!e.shiftKey) { e.preventDefault(); if (selectedCause && addIdeaText.trim()) { rcaApi.createRcaIdea(retroId, selectedCause._id, addIdeaText.trim()); setAddIdeaModalOpen(false); setAddIdeaText(''); } } }}
        />
      </Modal>
    </div>
  );
};

export default RCAWorkspace;
