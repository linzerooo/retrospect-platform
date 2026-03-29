import React, { useCallback, useEffect, useState } from 'react';
import { Tabs, Button, Space, Typography, Alert, Row, Col } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useAppDispatch, useAppSelector } from '../../hooks/redux';
import { selectUser } from '../../store/slices/authSlice';
import { fetchRcaProblems, selectRcaProblems, selectRcaVoteSettings } from '../../store/slices/rcaSlice';
import * as rcaApi from '../../services/rcaApi';
import CauseEffectGraph from './CauseEffectGraph';
import CauseEditor from './CauseEditor';
import RcaVotingPanel from './RcaVotingPanel';
import IdeaList from './IdeaList';
import type { RcaCause } from '../../types';

const { Title, Paragraph, Text } = Typography;

export interface RCAWorkspaceProps {
  retroId: string;
}

const RCAWorkspace: React.FC<RCAWorkspaceProps> = ({ retroId }) => {
  const dispatch = useAppDispatch();
  const problems = useAppSelector(selectRcaProblems);
  const voteSettings = useAppSelector(selectRcaVoteSettings);
  const user = useAppSelector(selectUser);
  const userId = user?._id ?? '';

  const [tab, setTab] = useState('0');
  const [selectedCauseId, setSelectedCauseId] = useState<string | null>(null);

  useEffect(() => {
    dispatch(fetchRcaProblems(retroId));
  }, [retroId, dispatch]);

  useEffect(() => {
    setSelectedCauseId(null);
  }, [tab]);

  const activeIdx = Math.min(Number(tab) || 0, Math.max(0, problems.length - 1));
  const active = problems[activeIdx];

  const selectedCause: RcaCause | null =
    active && selectedCauseId ? active.causes.find((c) => c._id === selectedCauseId) ?? null : null;

  const onAddCause = () => {
    if (!active) return;
    const text = window.prompt('Текст новой причины (можно углублять сколько угодно):');
    if (!text?.trim()) return;
    rcaApi.createCause(retroId, {
      problemCardId: active.card._id,
      text: text.trim(),
      position: { x: 100 + Math.random() * 160, y: 80 + Math.random() * 160 },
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
        description="На этапе голосования отметьте до двух карточек кнопкой «В RCA», затем фасилитатор переведёт ретро в фазу RCA."
      />
    );
  }

  return (
    <div style={{ marginBottom: 24 }}>
      <Title level={4}>Анализ корневых причин (RCA)</Title>
      <Alert
        style={{ marginBottom: 16 }}
        type="info"
        message="Этапы по Lehtinen et al."
        description={
          <>
            <Paragraph style={{ marginBottom: 4 }}>
              1) Индивидуально добавляйте причины и связи «от причины к следствию» (направление стрелки — на что влияет
              причина). 2) Коллективно обсуждайте и уточняйте граф. 3) Голосуйте за наиболее важные причины (лимит
              голосов на человека). 4) Привязывайте идеи улучшений к конкретным причинам.
            </Paragraph>
            <Text type="secondary">Узлы с несколькими исходящими связями подсвечиваются как потенциальные «хабы».</Text>
          </>
        }
      />

      <Tabs
        activeKey={String(activeIdx)}
        onChange={(k) => setTab(k)}
        items={problems.map((p, i) => ({
          key: String(i),
          label: `Проблема ${i + 1}: ${p.card.text.slice(0, 42)}${p.card.text.length > 42 ? '…' : ''}`,
          children: (
            <Row gutter={[16, 16]}>
              <Col xs={24} lg={15}>
                <Space style={{ marginBottom: 8 }}>
                  <Button type="primary" icon={<PlusOutlined />} onClick={onAddCause}>
                    Добавить причину
                  </Button>
                  <Text type="secondary">Перетаскивайте узлы. Соединяйте выход снизу со входом сверху.</Text>
                </Space>
                <CauseEffectGraph
                  key={p.card._id}
                  retroId={retroId}
                  problemCardId={p.card._id}
                  causes={p.causes}
                  links={p.links}
                  selectedCauseId={selectedCauseId}
                  onSelectCause={setSelectedCauseId}
                  onConnectLink={onConnectLink}
                  onPositionCommit={onPositionCommit}
                />
              </Col>
              <Col xs={24} lg={9}>
                <div style={{ padding: 12, background: '#fafafa', borderRadius: 8, marginBottom: 16 }}>
                  <Title level={5}>Редактирование</Title>
                  <CauseEditor
                    cause={selectedCause}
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
                  <Title level={5}>Голосование</Title>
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
                    ideasByCause={p.ideasByCause}
                    causes={p.causes}
                    onStatusChange={async (ideaId, status) => {
                      await rcaApi.updateRcaIdea(retroId, ideaId, { status });
                    }}
                  />
                </div>
              </Col>
            </Row>
          ),
        }))}
      />
    </div>
  );
};

export default RCAWorkspace;
