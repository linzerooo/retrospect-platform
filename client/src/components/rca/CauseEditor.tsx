import React, { useEffect, useState } from 'react';
import { Form, Input, Select, Button, Space, Typography, Collapse } from 'antd';
import type { RcaCause, RcaCategory } from '../../types';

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
  categories: RcaCategory[];
  onSave: (updates: Partial<Pick<RcaCause, 'text' | 'processArea' | 'causeType' | 'categoryIds'>>) => Promise<void>;
  onDelete: () => Promise<void>;
}

const CauseEditor: React.FC<CauseEditorProps> = ({ cause, categories, onSave, onDelete }) => {
  const [text, setText] = useState('');
  const [processArea, setProcessArea] = useState<string>('other');
  const [causeType, setCauseType] = useState<string>('other');
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [activeKeys, setActiveKeys] = useState<string[]>(['editor']);

  useEffect(() => {
    if (cause) {
      setText(cause.text);
      setProcessArea(cause.processArea || 'other');
      setCauseType(cause.causeType || 'other');
      setCategoryIds(cause.categoryIds || []);
      setActiveKeys(['editor']);
    }
  }, [cause]);

  if (!cause) {
    return <Text type="secondary">Выберите причину на графе</Text>;
  }

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({ text, processArea, causeType, categoryIds });
    } finally {
      setSaving(false);
    }
  };

  const selectedPrompts = categories
    .filter((c) => categoryIds.includes(c.id))
    .flatMap((c) => c.prompts || []);

  return (
    <Collapse
      activeKey={activeKeys}
      onChange={(keys) => setActiveKeys(Array.isArray(keys) ? keys.map(String) : [String(keys)])}
      items={[
        {
          key: 'editor',
          label: `Редактор причины: ${cause.text.slice(0, 38)}${cause.text.length > 38 ? '…' : ''}`,
          children: (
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
              <Form.Item label="Категории">
                <Select
                  mode="multiple"
                  value={categoryIds}
                  onChange={(ids) => setCategoryIds(ids)}
                  options={categories.map((c) => ({ value: c.id, label: c.name }))}
                  style={{ width: '100%' }}
                  placeholder="Выберите одну или несколько категорий"
                />
              </Form.Item>
              {selectedPrompts.length > 0 && (
                <Form.Item label="Наводящие вопросы">
                  <Space direction="vertical" style={{ width: '100%' }}>
                    {selectedPrompts.map((p, idx) => (
                      <Button
                        key={`${p}-${idx}`}
                        size="small"
                        onClick={() => setText((prev) => (prev ? `${prev}\n${p}` : p))}
                        style={{ textAlign: 'left' }}
                      >
                        {p}
                      </Button>
                    ))}
                  </Space>
                </Form.Item>
              )}
              <Space>
                <Button type="primary" onClick={handleSave} loading={saving}>
                  Сохранить
                </Button>
                <Button danger onClick={() => onDelete()}>
                  Удалить причину
                </Button>
              </Space>
            </Form>
          ),
        },
      ]}
    />
  );
};

export default CauseEditor;
