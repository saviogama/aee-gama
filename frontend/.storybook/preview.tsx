import type { Decorator, Preview } from '@storybook/react';
import { mswLoader } from 'msw-storybook-addon/csf3';
import { AppProviders } from '@/app/providers/AppProviders';
import '@/styles/index.css';

const withAppProviders: Decorator = (Story) => (
  <AppProviders>
    <Story />
  </AppProviders>
);

const preview: Preview = {
  decorators: [withAppProviders],
  loaders: [mswLoader()],
};

export default preview;
