import React from 'react';
import { Space, Button, Tag } from 'antd';
import type { RcaCategory } from '../../types';

export interface CategoryFilterProps {
  categories: RcaCategory[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}

const CategoryFilter: React.FC<CategoryFilterProps> = ({ categories, selectedIds, onChange }) => {
  const toggle = (id: string) => {
    if (selectedIds.includes(id)) onChange(selectedIds.filter((x) => x !== id));
    else onChange([...selectedIds, id]);
  };

  const clear = () => onChange([]);

  return (
    <Space wrap>
      <Tag color="default">Фильтр категорий</Tag>
      {categories.map((c) => (
        <Button
          key={c.id}
          size="small"
          type={selectedIds.includes(c.id) ? 'primary' : 'default'}
          onClick={() => toggle(c.id)}
          style={{
            borderColor: c.color,
            color: selectedIds.includes(c.id) ? '#fff' : c.color,
            background: selectedIds.includes(c.id) ? c.color : '#fff',
          }}
        >
          {c.name}
        </Button>
      ))}
      {selectedIds.length > 0 && (
        <Button size="small" onClick={clear}>
          Сбросить
        </Button>
      )}
    </Space>
  );
};

export default CategoryFilter;
