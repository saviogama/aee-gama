import { Injectable } from '@nestjs/common';

export type SignatureImage = {
  bytes: Uint8Array;
  kind: 'png' | 'jpg';
};

@Injectable()
export class SignatureImageLoader {
  async load(url: string | null): Promise<SignatureImage | null> {
    if (!url) return null;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('Professional signature image could not be loaded.');
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length === 0 || bytes.length > 5 * 1024 * 1024) {
      throw new Error('Professional signature image has an invalid size.');
    }
    if (this.isPng(bytes)) return { bytes, kind: 'png' };
    if (this.isJpeg(bytes)) return { bytes, kind: 'jpg' };
    throw new Error('Professional signature image must be PNG or JPEG.');
  }

  private isPng(bytes: Uint8Array): boolean {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }

  private isJpeg(bytes: Uint8Array): boolean {
    return (
      bytes.length >= 4 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[bytes.length - 2] === 0xff &&
      bytes[bytes.length - 1] === 0xd9
    );
  }
}
