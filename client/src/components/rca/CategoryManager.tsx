import React, { useMemo, useState } from 'react';
import { Modal, Button, Space, Input, List, Popconfirm } from 'antd';
import type { RcaCategory } from '../../types';
import * as rcaApi from '../../services/rcaApi';

export interface CategoryManagerProps {
  retroId: string;
  categories: RcaCategory[];
}

const CategoryManager: React.FC<CategoryManagerProps> = ({ retroId, categories }) => {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState('#8C8C8C');
  const sorted = useMemo(() => [...categories].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0)), [categories]);

  return (
    <>
      <Button size="small" onClick={() => setOpen(true)}>
        Настроить категории
      </Button>
      <Modal title="Категории RCA" open={open} onCancel={() => setOpen(false)} footer={null} width={760}>
        <Space style={{ marginBottom: 12 }}>
          <Input
            placeholder="Название категории"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            style={{ width: 220 }}
          />
          <input
            type="color"
            value={newColor}
            onChange={(e) => setNewColor(e.target.value)}
            style={{ width: 44, height: 32, border: 'none', padding: 0, background: 'none' }}
          />
          <Button
            type="primary"
            onClick={async () => {
              if (!newName.trim()) return;
              setSaving('new');
              try {
                await rcaApi.createCategory(retroId, {
                  name: newName.trim(),
                  color: newColor,
                  orderIndex: sorted.length,
                  prompts: [],
                });
                setNewName('');
              } finally {
                setSaving(null);
              }
            }}
            loading={saving === 'new'}
          >
            Добавить
          </Button>
        </Space>
        <List
          bordered
          dataSource={sorted}
          renderItem={(c, idx) => (
            <List.Item>
              <Space align="start" style={{ width: '100%', justifyContent: 'space-between' }}>
                <Space align="start">
                  <span style={{ width: 14, height: 14, borderRadius: 3, background: c.color, display: 'inline-block', marginTop: 6 }} />
                  <div>
                    <Input
                      defaultValue={c.name}
                      style={{ width: 220, marginBottom: 8 }}
                      onBlur={async (e) => {
                        const name = e.target.value.trim();
                        if (!name || name === c.name) return;
                        setSaving(c.id);
                        try {
                          await rcaApi.updateCategory(retroId, c.id, { name });
                        } finally {
                          setSaving(null);
                        }
                      }}
                    />
                    <div>
                      <textarea
                        defaultValue={(c.prompts || []).join('\n')}
                        rows={3}
                        style={{ width: 360, borderColor: '#d9d9d9', borderRadius: 6, padding: 8 }}
                        onBlur={async (e) => {
                          const prompts = e.currentTarget.value
                            .split('\n')
                            .map((x) => x.trim())
                            .filter(Boolean);
                          setSaving(c.id);
                          try {
                            await rcaApi.updateCategory(retroId, c.id, { prompts });
                          } finally {
                            setSaving(null);
                          }
                        }}
                      />
                    </div>
                  </div>
                </Space>
                <Space>
                  <input
                    type="color"
                    value={c.color}
                    onChange={async (e) => {
                      setSaving(c.id);
                      try {
                        await rcaApi.updateCategory(retroId, c.id, { color: e.target.value });
                      } finally {
                        setSaving(null);
                      }
                    }}
                    style={{ width: 36, height: 28, border: 'none', padding: 0, background: 'none' }}
                  />
                  <Button
                    size="small"
                    disabled={idx === 0 || saving === c.id}
                    onClick={() => rcaApi.updateCategory(retroId, c.id, { orderIndex: Math.max(0, (c.orderIndex ?? idx) - 1) })}
                  >
                    Вверх
                  </Button>
                  <Button
                    size="small"
                    disabled={idx === sorted.length - 1 || saving === c.id}
                    onClick={() => rcaApi.updateCategory(retroId, c.id, { orderIndex: (c.orderIndex ?? idx) + 1 })}
                  >
                    Вниз
                  </Button>
                  <Popconfirm
                    title="Удалить категорию?"
                    onConfirm={async () => {
                      setSaving(c.id);
                      try {
                        await rcaApi.deleteCategory(retroId, c.id);
                      } finally {
                        setSaving(null);
                      }
                    }}
                  >
                    <Button danger size="small" loading={saving === c.id}>
                      Удалить
                    </Button>
                  </Popconfirm>
                </Space>
              </Space>
            </List.Item>
          )}
        />
      </Modal>
    </>
  );
};

export default CategoryManager;
