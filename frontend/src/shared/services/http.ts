import axios from 'axios';
import { env } from '@/env';

export const http = axios.create({
  baseURL: env.VITE_API_URL,
  withCredentials: true,
});
