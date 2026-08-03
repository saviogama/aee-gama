import type { Decorator, Preview } from '@storybook/react';
import { AppProviders } from '@/app/providers/AppProviders';
import '@/styles/index.css';

const withAppProviders: Decorator = (Story) => (
  <AppProviders>
    <Story />
  </AppProviders>
);

const preview: Preview = {
  decorators: [withAppProviders],
};

export default preview;
