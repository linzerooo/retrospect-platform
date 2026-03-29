import React, { useEffect, useState } from 'react';
import { Form, Input, Select, Button, Space, Typography } from 'antd';
import type { RcaCause } from '../../types';

const { Text } = Typography;

const PROCESS_AREAS = [
  { value: 'communication', label: 'Коммуникации' },
  { value: 'process', label: 'Процесс' },
  { value: 'tools', label: 'Инструменты' },
  { value: 'people', label: 'Люди' },
  { value: 'environment', label: 'Среда' },
  { value: 'requirements', label: 'Требования' },
  { value: 'other', label: 'Другое' },
];

const CAUSE_TYPES = [
  { value: 'direct', label: 'Прямая' },
  { value: 'contributing', label: 'Способствующая' },
  { value: 'root_like', label: 'Корневая (кандидат)' },
  { value: 'other', label: 'Другое' },
];

export interface CauseEditorProps {
  cause: RcaCause | null;
  onSave: (updates: Partial<Pick<RcaCause, 'text' | 'processArea' | 'causeType'>>) => Promise<void>;
  onDelete: () => Promise<void>;
}

const CauseEditor: React.FC<CauseEditorProps> = ({ cause, onSave, onDelete }) => {
  const [text, setText] = useState('');
  const [processArea, setProcessArea] = useState<string>('other');
  const [causeType, setCauseType] = useState<string>('other');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (cause) {
      setText(cause.text);
      setProcessArea(cause.processArea || 'other');
      setCauseType(cause.causeType || 'other');
    }
  }, [cause]);

  if (!cause) {
    return <Text type="secondary">Выберите причину на графе</Text>;
  }

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({ text, processArea, causeType });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Form layout="vertical" size="small">
      <Form.Item label="Текст причины">
        <Input.TextArea rows={3} value={text} onChange={(e) => setText(e.target.value)} />
      </Form.Item>
      <Form.Item label="Процессная область">
        <Select options={PROCESS_AREAS} value={processArea} onChange={setProcessArea} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item label="Тип причины">
        <Select options={CAUSE_TYPES} value={causeType} onChange={setCauseType} style={{ width: '100%' }} />
      </Form.Item>
      <Space>
        <Button type="primary" onClick={handleSave} loading={saving}>
          Сохранить
        </Button>
        <Button danger onClick={() => onDelete()}>
          Удалить причину
        </Button>
      </Space>
    </Form>
  );
};

export default CauseEditor;
