import React, { useState } from 'react';
import { Form, Input, Button } from 'antd';

export interface RegisterFormProps {
  onSubmit: (values: { email: string; password: string; name: string }) => Promise<void>;
  onSwitchToLogin: () => void;
}

const RegisterForm: React.FC<RegisterFormProps> = ({ onSubmit, onSwitchToLogin }) => {
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();

  const handleFinish = async (values: { email: string; password: string; name: string }) => {
    setLoading(true);
    try {
      await onSubmit(values);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Form form={form} onFinish={handleFinish} layout="vertical">
      <Form.Item name="name" label="Имя" rules={[{ required: true }]}>
        <Input placeholder="Иван Иванов" />
      </Form.Item>
      <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email' }]}>
        <Input placeholder="email@example.com" />
      </Form.Item>
      <Form.Item
        name="password"
        label="Пароль"
        rules={[{ required: true, min: 6, message: 'Минимум 6 символов' }]}
      >
        <Input.Password placeholder="••••••••" />
      </Form.Item>
      <Form.Item>
        <Button type="primary" htmlType="submit" block loading={loading}>
          Зарегистрироваться
        </Button>
      </Form.Item>
      <Button type="link" onClick={onSwitchToLogin} block>
        Уже есть аккаунт? Войти
      </Button>
    </Form>
  );
};

export default RegisterForm;
