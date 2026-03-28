import React, { useState } from 'react';
import { Form, Input, Button } from 'antd';

export interface ForgotPasswordFormProps {
  onSubmit: (email: string) => Promise<void>;
  onSwitchToLogin: () => void;
}

const ForgotPasswordForm: React.FC<ForgotPasswordFormProps> = ({ onSubmit, onSwitchToLogin }) => {
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();

  const handleFinish = async (values: { email: string }) => {
    setLoading(true);
    try {
      await onSubmit(values.email);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Form form={form} onFinish={handleFinish} layout="vertical">
      <Form.Item
        name="email"
        label="Email"
        rules={[{ required: true, type: 'email', message: 'Введите email' }]}
      >
        <Input placeholder="email@example.com" />
      </Form.Item>
      <Form.Item>
        <Button type="primary" htmlType="submit" block loading={loading}>
          Отправить ссылку для сброса
        </Button>
      </Form.Item>
      <Button type="link" onClick={onSwitchToLogin} block>
        Вернуться к входу
      </Button>
    </Form>
  );
};

export default ForgotPasswordForm;
