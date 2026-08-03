import type { Meta, StoryObj } from '@storybook/react';
import { http, HttpResponse } from 'msw';
import { DashboardPage } from '@/domains/dashboard';
import { LoginPage } from './LoginPage';
import { SessionLoadingScreen } from './SessionLoadingScreen';

const session = {
  accessToken: 'storybook-access-token',
  tokenType: 'Bearer' as const,
  expiresIn: 900,
  admin: { username: 'admin' },
};

const unauthorized = {
  title: 'Authentication is required or invalid',
  status: 401,
  code: 'UNAUTHORIZED',
};

const unexpected = {
  title: 'Unexpected server error',
  status: 500,
  code: 'INTERNAL_SERVER_ERROR',
};

const meta = {
  title: 'Authentication',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Login: Story = {
  render: () => <LoginPage />,
};

export const InvalidCredentials: Story = {
  render: () => <LoginPage />,
  parameters: {
    msw: {
      handlers: [
        http.post('*/api/auth/login', () =>
          HttpResponse.json(unauthorized, { status: 401 }),
        ),
      ],
    },
  },
};

export const UnexpectedError: Story = {
  render: () => <LoginPage />,
  parameters: {
    msw: {
      handlers: [
        http.post('*/api/auth/login', () =>
          HttpResponse.json(unexpected, { status: 500 }),
        ),
      ],
    },
  },
};

export const RestoredSession: Story = {
  render: () => <DashboardPage />,
  parameters: {
    msw: {
      handlers: [
        http.post('*/api/auth/refresh', () => HttpResponse.json(session)),
      ],
    },
  },
};

export const Loading: Story = {
  render: () => <SessionLoadingScreen />,
};
