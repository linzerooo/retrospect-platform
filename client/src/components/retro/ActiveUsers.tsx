/**
 * Блок активных участников в хедере ретроспективы.
 * - Первые 3 аватара, остальные в счётчике
 * - 👥 + общее количество онлайн
 * - Тултип со списком имён (фасилитатор с 👑)
 * - Свой аватар с обводкой
 */

import React from 'react';
import { Avatar, Tooltip, Space } from 'antd';
import { useAppSelector } from '../../hooks/redux';
import { selectActiveUsers } from '../../store/slices/activeUsersSlice';
import { selectUser } from '../../store/slices/authSlice';
function getInitials(name: string): string {
  if (!name || !name.trim()) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase().slice(0, 2);
  }
  return name.slice(0, 2).toUpperCase();
}

const AVATAR_SIZE = 28;
const AVATAR_OVERLAP = -8;

export default function ActiveUsers() {
  const users = useAppSelector(selectActiveUsers);
  const currentUser = useAppSelector(selectUser);
  const currentUserId = currentUser?._id ?? '';

  if (users.length === 0) {
    return (
      <Space size="small" style={{ color: 'rgba(255,255,255,0.65)' }}>
        <span role="img" aria-label="участники">👥</span>
        <span>0</span>
      </Space>
    );
  }

  const visible = users.slice(0, 3);
  const restCount = users.length - 3;
  const tooltipContent = (
    <div style={{ maxHeight: 200, overflowY: 'auto' }}>
      {users.map((u) => (
        <div key={u._id} style={{ marginBottom: 4 }}>
          {u.isFacilitator && <span role="img" aria-label="фасилитатор">👑 </span>}
          {u.name || 'Без имени'}
        </div>
      ))}
    </div>
  );

  return (
    <Tooltip title={tooltipContent} placement="bottom">
      <Space size={0} style={{ display: 'flex', alignItems: 'center' }}>
        <Space size={AVATAR_OVERLAP} style={{ marginRight: restCount > 0 ? 4 : 0 }}>
          {visible.map((u) => {
            const isMe = u._id === currentUserId;
            return (
              <Avatar
                key={u._id}
                size={AVATAR_SIZE}
                src={u.avatar}
                style={{
                  border: isMe ? '2px solid #52c41a' : undefined,
                  boxSizing: 'border-box',
                }}
              >
                {!u.avatar ? getInitials(u.name) : null}
              </Avatar>
            );
          })}
        </Space>
        {restCount > 0 && (
          <Avatar
            size={AVATAR_SIZE}
            style={{ background: '#1890ff', fontSize: 12 }}
          >
            +{restCount}
          </Avatar>
        )}
        <Space size={4} style={{ marginLeft: 6, color: 'rgba(255,255,255,0.85)' }}>
          <span role="img" aria-label="онлайн">👥</span>
          <span>{users.length}</span>
        </Space>
      </Space>
    </Tooltip>
  );
}
