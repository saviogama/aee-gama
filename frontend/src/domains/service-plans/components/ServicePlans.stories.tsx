import type { Meta, StoryObj } from '@storybook/react';
import { Route, Routes, useNavigate } from 'react-router';
import { useEffect } from 'react';
import { ServicePlanDetailPage } from './ServicePlanDetailPage';
import { ServicePlanSection } from './ServicePlanSection';

const meta = {
  title: 'Service Plans/Management',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function DetailStory({ id }: { id: string }) {
  const navigate = useNavigate();
  useEffect(() => {
    navigate(`/admin/service-plans/${id}`, { replace: true });
  }, [id, navigate]);
  return (
    <Routes>
      <Route
        path="/admin/service-plans/:servicePlanId"
        element={<ServicePlanDetailPage />}
      />
      <Route path="/admin/children/:childId" element={<p>Child detail</p>} />
    </Routes>
  );
}

export const ActiveFixedEnd: Story = {
  render: () => <DetailStory id="00000000-0000-0000-0000-000000000021" />,
  parameters: {
    reactRouter: {
      location: '/admin/service-plans/00000000-0000-0000-0000-000000000021',
    },
  },
};

export const EndedAwaitingArchive: Story = {
  render: () => <DetailStory id="00000000-0000-0000-0000-000000000022" />,
};

export const ChildWithoutPlan: Story = {
  render: () => (
    <ServicePlanSection childId="00000000-0000-0000-0000-000000000012" />
  ),
};
