import React, { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Button, List, Typography, Space, message, Modal, Form, Input, Select, Switch, InputNumber } from 'antd';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import {
  selectCurrentTeam,
  selectTeamRetros,
  selectTeamsLoading,
  fetchTeamById,
  fetchTeamRetros,
  inviteMember,
  clearCurrentTeam,
} from '../store/slices/teamsSlice';
import { createRetro } from '../store/slices/retroSlice';

const { Title, Text } = Typography;
const { Option } = Select;

export default function TeamPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const team = useAppSelector(selectCurrentTeam);
  const retros = useAppSelector(selectTeamRetros);
  const loading = useAppSelector(selectTeamsLoading);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    if (!id) return;
    dispatch(fetchTeamById(id));
    dispatch(fetchTeamRetros(id));
    return () => {
      dispatch(clearCurrentTeam());
    };
  }, [id, dispatch]);

  const handleInvite = async (teamId: string) => {
    const res = await dispatch(inviteMember(teamId));
    if (inviteMember.fulfilled.match(res)) {
      message.success(`Код приглашения: ${res.payload.inviteCode}`);
    } else {
      message.error('Не удалось создать приглашение');
    }
  };

  const handleCreateRetro = async (teamId: string) => {
    setCreateOpen(true);
    form.setFieldsValue({
      title: '',
      description: '',
      template: 'starfish',
      maxVotesPerUser: 5,
      anonymousVoting: false,
      gamificationEnabled: true,
      timers: {
        ideation: 10,
        linking: 10,
        voting: 5,
        analysis: 10,
      },
    });
  };

  const handleCreateSubmit = async () => {
    if (!team?._id) return;
    try {
      const values = await form.validateFields();
      const timers = values.timers ?? {};
      const settings = {
        timers,
        anonymousVoting: values.anonymousVoting,
        maxVotesPerUser: values.maxVotesPerUser,
        gamificationEnabled: values.gamificationEnabled,
      };
      const res = await dispatch(
        createRetro({
          title: values.title.trim(),
          description: values.description?.trim(),
          teamId: team._id,
          template: values.template,
          settings,
        })
      );
      if (createRetro.fulfilled.match(res)) {
        message.success('Ретроспектива создана');
        const link = `${window.location.origin}/retros/${res.payload._id}`;
        navigator.clipboard?.writeText(link).catch(() => {});
        Modal.success({
          title: 'Ретроспектива создана',
          content: (
            <div>
              <p>Ссылка для приглашения участников:</p>
              <pre style={{ userSelect: 'all', whiteSpace: 'pre-wrap' }}>{link}</pre>
              <p>Отправьте эту ссылку участникам. Они увидят доску, когда вы запустите этап идей.</p>
            </div>
          ),
        });
        setCreateOpen(false);
        navigate(`/retros/${res.payload._id}`);
      } else {
        message.error('Не удалось создать ретроспективу');
      }
    } catch {
      // валидация не пройдена — ничего не делаем
    }
  };

  if (!id) return null;
  if (!team && !loading) return <div>Команда не найдена</div>;

  return (
    <div style={{ padding: 24 }}>
      {team && (
        <>
          <Card loading={loading}>
            <Title level={2}>{team.name}</Title>
            {team.description && <Text>{team.description}</Text>}
            <div style={{ marginTop: 16 }}>
              <Space>
                <Button type="primary" onClick={() => handleCreateRetro(team._id)}>
                  Новая ретроспектива
                </Button>
                <Button onClick={() => handleInvite(team._id)}>Пригласить (код)</Button>
              </Space>
            </div>
          </Card>
          <Card title="Участники" style={{ marginTop: 24 }}>
            <List
              dataSource={[team.ownerId, ...(team.memberIds ?? [])].filter((x, i, a) => a.indexOf(x) === i)}
              renderItem={(userId) => (
                <List.Item key={userId}>
                  <Text>{userId}</Text>
                </List.Item>
              )}
            />
          </Card>
          <Card
            title="Ретроспективы команды"
            extra={
              <Button type="primary" onClick={() => handleCreateRetro(team._id)}>
                Создать
              </Button>
            }
            style={{ marginTop: 24 }}
          >
            <List
              dataSource={retros}
              renderItem={(r) => (
                <List.Item>
                  <a onClick={() => navigate(`/retros/${r._id}`)}>{r.title}</a>
                  <Text type="secondary"> {r.status}</Text>
                </List.Item>
              )}
            />
          </Card>
          <Modal
            open={createOpen}
            title="Новая ретроспектива"
            onOk={handleCreateSubmit}
            onCancel={() => setCreateOpen(false)}
            okText="Создать"
          >
            <Form layout="vertical" form={form}>
              <Form.Item
                name="title"
                label="Название"
                rules={[{ required: true, message: 'Введите название ретроспективы' }]}
              >
                <Input />
              </Form.Item>
              <Form.Item name="description" label="Описание">
                <Input.TextArea rows={3} />
              </Form.Item>
              <Form.Item name="template" label="Шаблон" rules={[{ required: true }]}>
                <Select>
                  <Option value="starfish">Поиск корневых причин (Starfish)</Option>
                  <Option value="4l">4L</Option>
                  <Option value="start-stop-continue">Start / Stop / Continue</Option>
                  <Option value="sailboat">Sailboat</Option>
                  <Option value="custom">Своя структура</Option>
                </Select>
              </Form.Item>
              <Form.Item label="Таймеры этапов (минуты)">
                <Space direction="vertical" style={{ width: '100%' }}>
                  <Space style={{ justifyContent: 'space-between', width: '100%' }}>
                    <span>Идеи</span>
                    <Form.Item name={['timers', 'ideation']} noStyle>
                      <InputNumber min={1} max={120} />
                    </Form.Item>
                  </Space>
                  <Space style={{ justifyContent: 'space-between', width: '100%' }}>
                    <span>Связи</span>
                    <Form.Item name={['timers', 'linking']} noStyle>
                      <InputNumber min={1} max={120} />
                    </Form.Item>
                  </Space>
                  <Space style={{ justifyContent: 'space-between', width: '100%' }}>
                    <span>Голосование</span>
                    <Form.Item name={['timers', 'voting']} noStyle>
                      <InputNumber min={1} max={120} />
                    </Form.Item>
                  </Space>
                  <Space style={{ justifyContent: 'space-between', width: '100%' }}>
                    <span>Анализ</span>
                    <Form.Item name={['timers', 'analysis']} noStyle>
                      <InputNumber min={1} max={120} />
                    </Form.Item>
                  </Space>
                </Space>
              </Form.Item>
              <Form.Item name="maxVotesPerUser" label="Максимум голосов на участника">
                <InputNumber min={1} max={50} />
              </Form.Item>
              <Form.Item name="anonymousVoting" label="Анонимные карточки" valuePropName="checked">
                <Switch />
              </Form.Item>
              <Form.Item name="gamificationEnabled" label="Включить геймификацию" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Form>
          </Modal>
        </>
      )}
    </div>
  );
}
