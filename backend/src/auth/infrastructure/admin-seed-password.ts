import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';

const MINIMUM_ADMIN_PASSWORD_LENGTH = 5;

type ResolveAdminSeedPasswordOptions = {
  environmentPassword?: string;
  interactive?: boolean;
  prompt?: (message: string) => Promise<string>;
};

export function validateAdminSeedPassword(password: string): void {
  if (password.length < MINIMUM_ADMIN_PASSWORD_LENGTH) {
    throw new Error(
      'Administrator password must contain at least 5 characters.',
    );
  }
}

export async function resolveAdminSeedPassword(
  options: ResolveAdminSeedPasswordOptions = {},
): Promise<string> {
  const environmentPassword =
    options.environmentPassword ?? process.env.ADMIN_SEED_PASSWORD;
  if (environmentPassword !== undefined) {
    validateAdminSeedPassword(environmentPassword);
    return environmentPassword;
  }

  const interactive =
    options.interactive ?? Boolean(process.stdin.isTTY && process.stdout.isTTY);
  if (!interactive) {
    throw new Error(
      'ADMIN_SEED_PASSWORD is required when seed:admin runs non-interactively.',
    );
  }

  const prompt = options.prompt ?? promptHidden;
  const password = await prompt(
    'Administrator password (minimum 5 characters): ',
  );
  validateAdminSeedPassword(password);
  const confirmation = await prompt('Confirm administrator password: ');
  if (password !== confirmation) {
    throw new Error('Administrator password confirmation does not match.');
  }
  return password;
}

async function promptHidden(message: string): Promise<string> {
  const hiddenOutput = new Writable({
    write(_chunk, _encoding, callback) {
      callback();
    },
  });
  const terminal = createInterface({
    input: process.stdin,
    output: hiddenOutput,
    terminal: true,
  });

  process.stdout.write(message);
  try {
    return await terminal.question('');
  } finally {
    terminal.close();
    process.stdout.write('\n');
  }
}
