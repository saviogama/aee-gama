import type { Meta, StoryObj } from '@storybook/react';
import { http, HttpResponse } from 'msw';
import { useEffect } from 'react';
import { Route, Routes, useNavigate } from 'react-router';
import { ChildDetailPage } from './ChildDetailPage';
import { ChildListPage } from './ChildListPage';

const meta = {
  title: 'Children/Management',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function DetailStory() {
  const navigate = useNavigate();

  useEffect(() => {
    navigate('/admin/children/00000000-0000-0000-0000-000000000011', {
      replace: true,
    });
  }, [navigate]);

  return (
    <Routes>
      <Route path="/admin/children/:childId" element={<ChildDetailPage />} />
    </Routes>
  );
}

export const List: Story = {
  render: () => <ChildListPage />,
};

export const EmptyArchived: Story = {
  render: () => <ChildListPage />,
  parameters: {
    msw: {
      handlers: [
        http.get('*/api/children', () =>
          HttpResponse.json({
            page: 0,
            size: 20,
            totalItems: 0,
            totalPages: 0,
            items: [],
          }),
        ),
      ],
    },
  },
};

export const Detail: Story = {
  render: () => <DetailStory />,
  parameters: {
    reactRouter: {
      location: '/admin/children/00000000-0000-0000-0000-000000000011',
    },
  },
};
