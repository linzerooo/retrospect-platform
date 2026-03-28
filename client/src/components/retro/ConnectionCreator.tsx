import React from 'react';
import { Alert } from 'antd';

export interface ConnectionCreatorProps {
  active: boolean;
  sourceCardId: string | null;
  sourceCardText?: string;
  onConfirm: (targetCardId: string) => void;
  onCancel: () => void;
}

/**
 * Инструмент создания связей. Активируется на этапе Linking.
 * После выбора карточки-причины (source) пользователь выбирает карточку-следствие (target);
 * onConfirm(targetCardId) вызывается из Board/Card при клике на вторую карточку.
 */
const ConnectionCreator: React.FC<ConnectionCreatorProps> = ({
  active,
  sourceCardId,
  sourceCardText,
  onConfirm,
  onCancel,
}) => {
  if (!active) return null;

  return (
    <Alert
      type="info"
      message={
        sourceCardId
          ? `Выберите карточку-следствие для: "${sourceCardText ?? sourceCardId}"`
          : 'Выберите карточку-причину (источник связи)'
      }
      action={
        sourceCardId ? (
          <a onClick={onCancel}>Отмена</a>
        ) : null
      }
      style={{ marginBottom: 16 }}
    />
  );
};

export default ConnectionCreator;
