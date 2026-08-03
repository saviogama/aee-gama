import type { Meta, StoryObj } from '@storybook/react';
import { MonthlyChargesPage } from './MonthlyChargesPage';
import { MonthlyChargeDetailPage } from './MonthlyChargeDetailPage';

const meta = {
  title: 'Monthly Charges/Workflows',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const List: Story = { render: () => <MonthlyChargesPage /> };
export const Detail: Story = { render: () => <MonthlyChargeDetailPage /> };
