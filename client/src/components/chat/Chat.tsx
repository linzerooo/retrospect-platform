import React, { useState } from 'react';
import { Card, Input, List } from 'antd';

export interface ChatMessage {
  id: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: string;
}

export interface ChatProps {
  messages: ChatMessage[];
  onSend: (text: string) => void;
  disabled?: boolean;
}

/**
 * Простой чат для обсуждения в рамках ретроспективы (опционально).
 */
const Chat: React.FC<ChatProps> = ({ messages, onSend, disabled }) => {
  const [text, setText] = useState('');

  const handleSend = () => {
    if (!text.trim() || disabled) return;
    onSend(text.trim());
    setText('');
  };

  return (
    <Card title="Чат" size="small">
      <List
        size="small"
        dataSource={messages}
        style={{ maxHeight: 200, overflow: 'auto' }}
        renderItem={(m) => (
          <List.Item>
            <strong>{m.userName}:</strong> {m.text}
          </List.Item>
        )}
      />
      <Input.TextArea
        placeholder="Сообщение..."
        value={text}
        onChange={(e) => setText(e.target.value)}
        onPressEnter={(e) => {
          if (!e.shiftKey) {
            e.preventDefault();
            handleSend();
          }
        }}
        disabled={disabled}
        style={{ marginTop: 8 }}
      />
      <Input type="button" value="Отправить" onClick={handleSend} style={{ marginTop: 4 }} />
    </Card>
  );
};

export default Chat;
