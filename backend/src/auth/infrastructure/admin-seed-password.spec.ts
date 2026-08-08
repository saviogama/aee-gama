import {
  resolveAdminSeedPassword,
  validateAdminSeedPassword,
} from './admin-seed-password';

describe('administrator seed password', () => {
  it('uses a valid environment password without prompting', async () => {
    const prompt = jest.fn<Promise<string>, [string]>();

    await expect(
      resolveAdminSeedPassword({
        environmentPassword: 'valid-password',
        interactive: true,
        prompt,
      }),
    ).resolves.toBe('valid-password');
    expect(prompt).not.toHaveBeenCalled();
  });

  it('prompts for and confirms an interactive password', async () => {
    const prompt = jest
      .fn<Promise<string>, [string]>()
      .mockResolvedValueOnce('valid-password')
      .mockResolvedValueOnce('valid-password');

    await expect(
      resolveAdminSeedPassword({ interactive: true, prompt }),
    ).resolves.toBe('valid-password');
    expect(prompt).toHaveBeenCalledTimes(2);
  });

  it('rejects a mismatched confirmation', async () => {
    const prompt = jest
      .fn<Promise<string>, [string]>()
      .mockResolvedValueOnce('valid-password')
      .mockResolvedValueOnce('different-password');

    await expect(
      resolveAdminSeedPassword({ interactive: true, prompt }),
    ).rejects.toThrow('Administrator password confirmation does not match.');
  });

  it('requires the environment variable outside an interactive terminal', async () => {
    await expect(
      resolveAdminSeedPassword({ interactive: false }),
    ).rejects.toThrow(
      'ADMIN_SEED_PASSWORD is required when seed:admin runs non-interactively.',
    );
  });

  it('requires at least 5 characters', () => {
    expect(() => validateAdminSeedPassword('1234')).toThrow(
      'Administrator password must contain at least 5 characters.',
    );
    expect(() => validateAdminSeedPassword('12345')).not.toThrow();
  });
});
