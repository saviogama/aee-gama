import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { SignatureImageLoader } from './signature-image-loader';

jest.mock('node:fs/promises', () => {
  const actual =
    jest.requireActual<typeof import('node:fs/promises')>('node:fs/promises');
  return { ...actual, readFile: jest.fn(actual.readFile) };
});

describe('SignatureImageLoader', () => {
  it('loads the supplied bundled PNG without a network request', async () => {
    const mockedReadFile = jest.mocked(readFile);
    const loader = new SignatureImageLoader();
    const [signature, concurrent] = await Promise.all([
      loader.load(),
      loader.load(),
    ]);
    const repeated = await loader.load();

    expect(mockedReadFile).toHaveBeenCalledTimes(1);
    expect(concurrent).toBe(signature);
    expect(repeated).toBe(signature);
    expect(signature.kind).toBe('png');
    expect(signature.bytes.subarray(0, 8)).toEqual(
      Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
    expect(createHash('sha256').update(signature.bytes).digest('hex')).toBe(
      'b759fd1e2869aa946a72d70ad6feefd665f6c6d88136c577bbd2513daed32a61',
    );
  });
});
