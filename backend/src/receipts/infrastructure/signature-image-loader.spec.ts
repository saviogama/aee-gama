import { SignatureImageLoader } from './signature-image-loader';

describe('SignatureImageLoader', () => {
  const loader = new SignatureImageLoader();
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('accepts validated PNG bytes from the configured trusted URL', async () => {
    const png = Uint8Array.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
    ]);
    global.fetch = jest.fn().mockResolvedValue(
      new Response(png, {
        status: 200,
        headers: { 'content-type': 'image/png' },
      }),
    );
    await expect(
      loader.load('https://assets.example/signature.png'),
    ).resolves.toEqual({
      bytes: png,
      kind: 'png',
    });
  });

  it('rejects content that is not a supported image', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue(new Response('not an image', { status: 200 }));
    await expect(
      loader.load('https://assets.example/signature.txt'),
    ).rejects.toThrow('must be PNG or JPEG');
  });
});
