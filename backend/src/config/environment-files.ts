import { resolve } from 'node:path';
import { config as loadDotenv } from 'dotenv';

export const environmentFilePaths = [
  resolve(__dirname, '..', '..', '.env'),
  resolve(__dirname, '..', '..', '..', '.env'),
];

export function loadEnvironmentFiles(
  target: Record<string, string> = process.env as Record<string, string>,
  paths: string[] = environmentFilePaths,
): Record<string, string> {
  loadDotenv({
    path: paths,
    processEnv: target,
    quiet: true,
  });
  return target;
}
