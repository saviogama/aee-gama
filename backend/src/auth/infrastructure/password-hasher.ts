import { Injectable } from '@nestjs/common';
import { argon2id, hash, verify } from 'argon2';

const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=65536,t=3,p=4$XlX9yIX/3PqwLzbs2MdmUg$qLYSHTi6t3XX6jqO+NTs4ISBq6oCYyUMXF+TMSKJHPY';

@Injectable()
export class PasswordHasher {
  hash(password: string): Promise<string> {
    return hash(password, { type: argon2id });
  }

  verify(password: string, passwordHash?: string): Promise<boolean> {
    return verify(passwordHash ?? DUMMY_PASSWORD_HASH, password);
  }
}
