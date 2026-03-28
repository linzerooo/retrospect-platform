import React, { useState } from 'react';
import { Form, Input, Button } from 'antd';

export interface LoginFormProps {
  onSubmit: (values: { email: string; password: string }) => Promise<void>;
  onSwitchToRegister: () => void;
  onSwitchToForgot: () => void;
}

const LoginForm: React.FC<LoginFormProps> = ({ onSubmit, onSwitchToRegister, onSwitchToForgot }) => {
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();

  const handleFinish = async (values: { email: string; password: string }) => {
    setLoading(true);
    try {
      await onSubmit(values);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Form form={form} onFinish={handleFinish} layout="vertical">
      <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email' }]}>
        <Input placeholder="email@example.com" />
      </Form.Item>
      <Form.Item name="password" label="Пароль" rules={[{ required: true }]}>
        <Input.Password placeholder="••••••••" />
      </Form.Item>
      <Form.Item>
        <Button type="primary" htmlType="submit" block loading={loading}>
          Войти
        </Button>
      </Form.Item>
      <Button type="link" onClick={onSwitchToForgot} block>
        Забыли пароль?
      </Button>
      <Button type="link" onClick={onSwitchToRegister} block>
        Регистрация
      </Button>
    </Form>
  );
};

export default LoginForm;
