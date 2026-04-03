import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Card, Col, Empty, Input, List, Progress, Row, Select, Space, Statistic, Tag, Typography, message } from 'antd';
import { CheckCircleOutlined, DownloadOutlined, FileTextOutlined, RocketOutlined, TeamOutlined } from '@ant-design/icons';
import type { ActionItem, RootCause, RcaIdeaStatus } from '../../types';
import type { RetroParticipant } from '../../store/slices/retroSlice';
import { useAppDispatch, useAppSelector } from '../../hooks/redux';
import { fetchRcaProblems, selectRcaProblems } from '../../store/slices/rcaSlice';
import * as rcaApi from '../../services/rcaApi';

const { Title, Text } = Typography;

export interface CompletedWorkspaceProps {
  retroId: string;
  rootCauses: RootCause[];
  actionItems: ActionItem[];
  participants: RetroParticipant[];
  onAddActionItem: (payload: { text: string; linkedCardIds?: string[]; assignedTo?: string }) => Promise<void>;
  onUpdateActionItem: (
    actionId: string,
    patch: { status?: ActionItem['status']; text?: string; assignedTo?: string; dueDate?: string }
  ) => Promise<void>;
}

const IDEA_STATUS_OPTIONS: Array<{ value: RcaIdeaStatus; label: string }> = [
  { value: 'idea', label: 'Идея' },
  { value: 'will_implement', label: 'Сделаем' },
  { value: 'implemented', label: 'Сделано' },
  { value: 'rejected', label: 'Отклонено' },
];

const ACTION_STATUS_OPTIONS: Array<{ value: ActionItem['status']; label: string }> = [
  { value: 'pending', label: 'К выполнению' },
  { value: 'in-progress', label: 'В работе' },
  { value: 'done', label: 'Выполнено' },
  { value: 'cancelled', label: 'Отменено' },
];

const IDEA_STATUS_COLORS: Record<RcaIdeaStatus, string> = {
  idea: 'default',
  will_implement: 'processing',
  implemented: 'success',
  rejected: 'error',
};

const ACTION_STATUS_COLORS: Record<ActionItem['status'], string> = {
  pending: 'default',
  'in-progress': 'processing',
  done: 'success',
  cancelled: 'error',
};

const SECTION_THEME = {
  ideas: {
    bg: '#f7fbff',
    border: '#dbeafe',
    headerBg: '#eef6ff',
    title: '#1d4ed8',
  },
  action: {
    bg: '#faf7ff',
    border: '#e9d5ff',
    headerBg: '#f5efff',
    title: '#6d28d9',
  },
  summary: {
    bg: '#f6fff8',
    border: '#d9f7df',
    headerBg: '#eefcf1',
    title: '#166534',
  },
  export: {
    bg: '#fffaf5',
    border: '#fde7cf',
    headerBg: '#fff3e4',
    title: '#9a3412',
  },
};

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const CompletedWorkspace: React.FC<CompletedWorkspaceProps> = ({
  retroId,
  rootCauses,
  actionItems,
  participants,
  onAddActionItem,
  onUpdateActionItem,
}) => {
  const dispatch = useAppDispatch();
  const problems = useAppSelector(selectRcaProblems);
  const [busyIdeaId, setBusyIdeaId] = useState<string | null>(null);
  const [draftTexts, setDraftTexts] = useState<Record<string, string>>({});
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  useEffect(() => {
    dispatch(fetchRcaProblems(retroId));
  }, [retroId, dispatch]);

  const active = problems[0];
  const flatIdeas = useMemo(() => {
    if (!active) return [];
    return Object.entries(active.ideasByCause).flatMap(([causeId, ideas]) =>
      ideas.map((idea) => ({ ...idea, causeId }))
    );
  }, [active]);
  const causeById = useMemo(() => {
    const m = new Map<string, string>();
    active?.causes.forEach((c) => m.set(c._id, c.text));
    return m;
  }, [active]);

  const topCauses = useMemo(() => {
    if (!active) return [];
    return [...active.causes]
      .sort((a, b) => (b.voteSummary?.up ?? 0) - (a.voteSummary?.up ?? 0) || (b.outDegree ?? 0) - (a.outDegree ?? 0))
      .slice(0, 3);
  }, [active]);

  const summary = useMemo(
    () => ({
      rootProblem: active?.card?.text ?? 'Не выбрана RCA-проблема',
      topCauseTitles: topCauses.map((c) => c.text),
      ideasCount: flatIdeas.length,
      actionItemsCount: actionItems.length,
      rootCausesCount: rootCauses.length,
    }),
    [active, topCauses, flatIdeas.length, actionItems.length, rootCauses.length]
  );

  const participantOptions = participants.map((p) => ({ value: p._id, label: p.name }));
  const participantNameById = new Map(participants.map((p) => [p._id, p.name]));
  const doneActions = actionItems.filter((a) => a.status === 'done').length;
  const progressPct = actionItems.length ? Math.round((doneActions / actionItems.length) * 100) : 0;

  const exportJson = () => {
    const payload = {
      summary,
      ideas: flatIdeas,
      actionItems,
      exportedAt: new Date().toISOString(),
    };
    downloadFile(`retro-${retroId}-completed.json`, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
  };

  const exportCsv = () => {
    const header = 'id,text,status,assignedTo,dueDate,linkedCardIds';
    const rows = actionItems.map((a) =>
      [
        a._id,
        `"${(a.text || '').replace(/"/g, '""')}"`,
        a.status,
        `"${participantNameById.get(a.assignedTo || '') || ''}"`,
        a.dueDate ? new Date(a.dueDate).toISOString() : '',
        `"${(a.linkedCardIds || []).join(',')}"`,
      ].join(',')
    );
    downloadFile(`retro-${retroId}-action-plan.csv`, [header, ...rows].join('\n'), 'text/csv;charset=utf-8');
  };

  const exportMd = () => {
    const md = [
      `# Итоги ретроспективы`,
      ``,
      `## RCA Summary`,
      `- Корневая проблема: ${summary.rootProblem}`,
      `- Идей: ${summary.ideasCount}`,
      `- Action items: ${summary.actionItemsCount}`,
      `- Root causes (analytics): ${summary.rootCausesCount}`,
      ``,
      `### Топ причин`,
      ...summary.topCauseTitles.map((t) => `- ${t}`),
      ``,
      `## Action Plan`,
      ...actionItems.map(
        (a) =>
          `- [${a.status}] ${a.text} (ответственный: ${participantNameById.get(a.assignedTo || '') || 'не назначен'})`
      ),
      ``,
      `## Ideas Triage`,
      ...flatIdeas.map((i) => `- [${i.status}] ${i.text}`),
    ].join('\n');
    downloadFile(`retro-${retroId}-completed.md`, md, 'text/markdown;charset=utf-8');
  };

  return (
    <div style={{ marginTop: 24 }}>
      <Card
        style={{ marginBottom: 16, borderRadius: 12 }}
        bodyStyle={{ padding: 20 }}
      >
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} lg={14}>
            <Space direction="vertical" size={4}>
              <Title level={4} style={{ margin: 0 }}>
                Этап завершения ретроспективы
              </Title>
              <Text type="secondary">
                Сведите идеи в конкретный план, назначьте ответственных и выгрузите итоговый отчёт.
              </Text>
            </Space>
          </Col>
          <Col xs={24} lg={10}>
            <Row gutter={[12, 12]}>
              <Col span={12}>
                <Statistic title="Идей в triage" value={summary.ideasCount} prefix={<FileTextOutlined />} />
              </Col>
              <Col span={12}>
                <Statistic title="Action Items" value={summary.actionItemsCount} prefix={<RocketOutlined />} />
              </Col>
            </Row>
          </Col>
        </Row>
      </Card>
      {!active && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="RCA данные не найдены"
          description="Вы можете завершить action plan и экспорт, но идеи RCA недоступны."
        />
      )}
      <Row gutter={[16, 16]}>
        <Col xs={24} xl={12}>
          <Card
            title={<span style={{ color: SECTION_THEME.ideas.title, fontWeight: 700 }}>1) Ideas Triage</span>}
            size="small"
            style={{ borderRadius: 12, borderColor: SECTION_THEME.ideas.border, background: SECTION_THEME.ideas.bg }}
            headStyle={{ background: SECTION_THEME.ideas.headerBg, borderBottomColor: SECTION_THEME.ideas.border }}
            bodyStyle={{ background: SECTION_THEME.ideas.bg }}
            extra={<Tag color="blue">{flatIdeas.length}</Tag>}
          >
            <Text type="secondary" style={{ display: 'block', marginBottom: 10 }}>
              Уточните формулировки и решите, какие идеи переходят в Action Plan.
            </Text>
            {flatIdeas.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Пока нет RCA-идей для отбора"
              />
            ) : (
              <List
                dataSource={flatIdeas}
                renderItem={(idea) => (
                  <List.Item>
                    <Space direction="vertical" style={{ width: '100%' }}>
                      <Space wrap>
                        <Tag color="blue">{(causeById.get(idea.causeId) || idea.causeId).slice(0, 40)}</Tag>
                        <Tag color={IDEA_STATUS_COLORS[idea.status]}>{idea.status}</Tag>
                        <Select
                          size="small"
                          value={idea.status}
                          options={IDEA_STATUS_OPTIONS}
                          loading={busyIdeaId === idea._id}
                          onChange={async (status) => {
                            setBusyIdeaId(idea._id);
                            try {
                              await rcaApi.updateRcaIdea(retroId, idea._id, { status });
                              dispatch(fetchRcaProblems(retroId));
                            } finally {
                              setBusyIdeaId(null);
                            }
                          }}
                        />
                      </Space>
                      <Input.TextArea
                        autoSize={{ minRows: 2, maxRows: 4 }}
                        value={draftTexts[idea._id] ?? idea.text}
                        onChange={(e) => setDraftTexts((prev) => ({ ...prev, [idea._id]: e.target.value }))}
                      />
                      <Space>
                        <Button
                          size="small"
                          loading={busyIdeaId === idea._id}
                          onClick={async () => {
                            const next = (draftTexts[idea._id] ?? idea.text).trim();
                            if (!next || next === idea.text) return;
                            setBusyIdeaId(idea._id);
                            try {
                              await rcaApi.updateRcaIdea(retroId, idea._id, { text: next });
                              dispatch(fetchRcaProblems(retroId));
                            } finally {
                              setBusyIdeaId(null);
                            }
                          }}
                        >
                          Сохранить текст
                        </Button>
                        <Button
                          size="small"
                          type="primary"
                          loading={busyIdeaId === idea._id}
                          onClick={async () => {
                            setBusyIdeaId(idea._id);
                            try {
                              await onAddActionItem({
                                text: (draftTexts[idea._id] ?? idea.text).trim(),
                                linkedCardIds: active ? [active.card._id] : [],
                              });
                              message.success('Идея добавлена в Action Plan');
                            } finally {
                              setBusyIdeaId(null);
                            }
                          }}
                        >
                          В Action Plan
                        </Button>
                      </Space>
                    </Space>
                  </List.Item>
                )}
              />
            )}
          </Card>
        </Col>

        <Col xs={24} xl={12}>
          <Card
            title={<span style={{ color: SECTION_THEME.action.title, fontWeight: 700 }}>2) Action Plan</span>}
            size="small"
            style={{ borderRadius: 12, borderColor: SECTION_THEME.action.border, background: SECTION_THEME.action.bg }}
            headStyle={{ background: SECTION_THEME.action.headerBg, borderBottomColor: SECTION_THEME.action.border }}
            bodyStyle={{ background: SECTION_THEME.action.bg }}
            extra={<Tag color="purple">{actionItems.length}</Tag>}
          >
            <Space direction="vertical" style={{ width: '100%', marginBottom: 12 }}>
              <Text type="secondary">
                Назначьте ответственных и зафиксируйте текущий статус выполнения.
              </Text>
              <Progress percent={progressPct} size="small" status={progressPct === 100 ? 'success' : 'active'} />
            </Space>
            {actionItems.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Пока нет action items"
              />
            ) : (
              <List
                dataSource={actionItems}
                renderItem={(item) => (
                  <List.Item>
                    <Space direction="vertical" style={{ width: '100%' }}>
                      <Space wrap>
                        <Text strong>{item.text}</Text>
                        <Tag color={ACTION_STATUS_COLORS[item.status]}>{item.status}</Tag>
                      </Space>
                      <Space wrap>
                        <Select
                          size="small"
                          value={item.status}
                          options={ACTION_STATUS_OPTIONS}
                          loading={busyActionId === item._id}
                          onChange={async (status) => {
                            setBusyActionId(item._id);
                            try {
                              await onUpdateActionItem(item._id, { status });
                            } finally {
                              setBusyActionId(null);
                            }
                          }}
                        />
                        <Select
                          size="small"
                          style={{ minWidth: 220 }}
                          allowClear
                          placeholder="Ответственный"
                          value={item.assignedTo}
                          options={participantOptions}
                          loading={busyActionId === item._id}
                          onChange={async (assignedTo) => {
                            setBusyActionId(item._id);
                            try {
                              await onUpdateActionItem(item._id, { assignedTo });
                            } finally {
                              setBusyActionId(null);
                            }
                          }}
                        />
                      </Space>
                    </Space>
                  </List.Item>
                )}
              />
            )}
          </Card>
        </Col>

        <Col xs={24} xl={12}>
          <Card
            title={<span style={{ color: SECTION_THEME.summary.title, fontWeight: 700 }}>3) RCA Summary</span>}
            size="small"
            style={{ borderRadius: 12, borderColor: SECTION_THEME.summary.border, background: SECTION_THEME.summary.bg }}
            headStyle={{ background: SECTION_THEME.summary.headerBg, borderBottomColor: SECTION_THEME.summary.border }}
            bodyStyle={{ background: SECTION_THEME.summary.bg }}
          >
            <Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
              Короткая сводка ключевых выводов RCA для финального обсуждения.
            </Text>
            <Row gutter={[12, 12]}>
              <Col span={12}>
                <Statistic title="Идей" value={summary.ideasCount} prefix={<FileTextOutlined />} />
              </Col>
              <Col span={12}>
                <Statistic title="Action Items" value={summary.actionItemsCount} prefix={<RocketOutlined />} />
              </Col>
              <Col span={12}>
                <Statistic title="Root Causes" value={summary.rootCausesCount} prefix={<CheckCircleOutlined />} />
              </Col>
              <Col span={12}>
                <Statistic title="Ответственные" value={participants.length} prefix={<TeamOutlined />} />
              </Col>
              <Col span={24}>
                <Text strong>Корневая проблема:</Text>
                <div>{summary.rootProblem}</div>
              </Col>
              <Col span={24}>
                <Text strong>Топ причин:</Text>
                <ul style={{ marginBottom: 0 }}>
                  {summary.topCauseTitles.length ? (
                    summary.topCauseTitles.map((t) => <li key={t}>{t}</li>)
                  ) : (
                    <li>Недостаточно данных</li>
                  )}
                </ul>
              </Col>
            </Row>
          </Card>
        </Col>

        <Col xs={24} xl={12}>
          <Card
            title={<span style={{ color: SECTION_THEME.export.title, fontWeight: 700 }}>4) Export & Share</span>}
            size="small"
            style={{ borderRadius: 12, borderColor: SECTION_THEME.export.border, background: SECTION_THEME.export.bg }}
            headStyle={{ background: SECTION_THEME.export.headerBg, borderBottomColor: SECTION_THEME.export.border }}
            bodyStyle={{ background: SECTION_THEME.export.bg }}
          >
            <Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
              Скачайте отчёт в удобном формате для менеджера, тимлида или команды.
            </Text>
            <Space direction="vertical" style={{ width: '100%' }}>
              <Button icon={<DownloadOutlined />} onClick={exportCsv} block size="large">
                Экспорт Action Plan (CSV)
              </Button>
              <Button icon={<DownloadOutlined />} onClick={exportJson} block size="large">
                Экспорт итога (JSON)
              </Button>
              <Button icon={<DownloadOutlined />} onClick={exportMd} block size="large" type="primary">
                Экспорт отчёта (Markdown)
              </Button>
            </Space>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default CompletedWorkspace;

