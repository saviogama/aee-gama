import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Injectable } from '@nestjs/common';

export type SignatureImage = {
  bytes: Uint8Array;
  kind: 'png' | 'jpg';
};

@Injectable()
export class SignatureImageLoader {
  private image: Promise<SignatureImage> | null = null;

  load(): Promise<SignatureImage> {
    this.image ??= this.readAndValidate();
    return this.image;
  }

  private async readAndValidate(): Promise<SignatureImage> {
    const bytes = new Uint8Array(
      await readFile(join(__dirname, 'assets', 'sig.png')),
    );
    if (bytes.length === 0 || bytes.length > 5 * 1024 * 1024) {
      throw new Error('Receipt signature image has an invalid size.');
    }
    if (this.isPng(bytes)) return { bytes, kind: 'png' };
    throw new Error('Receipt signature image must be PNG.');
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
}
