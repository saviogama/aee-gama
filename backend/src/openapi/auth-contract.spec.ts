import type { components, operations } from './generated/schema';
import { parseCanonicalOpenApi } from './canonical-open-api';

describe('canonical admin authentication contract', () => {
  it('defines the four approved operations and response schemas', () => {
    const contract = parseCanonicalOpenApi();
    expect(contract.paths['/auth/login']?.post?.operationId).toBe('loginAdmin');
    expect(contract.paths['/auth/refresh']?.post?.operationId).toBe(
      'refreshAdminSession',
    );
    expect(contract.paths['/auth/logout']?.post?.operationId).toBe(
      'logoutAdmin',
    );
    expect(contract.paths['/auth/me']?.get?.operationId).toBe(
      'getCurrentAdmin',
    );
    expect(contract.paths['/auth/login']?.post?.responses).toHaveProperty(
      '200',
    );
    expect(contract.paths['/auth/login']?.post?.responses).toHaveProperty(
      '401',
    );
    expect(contract.paths['/auth/refresh']?.post?.responses).toHaveProperty(
      '200',
    );
    expect(contract.paths['/auth/logout']?.post?.responses).toHaveProperty(
      '204',
    );
    expect(contract.paths['/auth/me']?.get?.responses).toHaveProperty('200');
  });

  it('uses generated transport types from that contract', () => {
    const request: components['schemas']['LoginRequest'] = {
      username: 'admin',
      password: 'secret',
    };
    const response: components['schemas']['AuthSession'] = {
      accessToken: 'token',
      tokenType: 'Bearer',
      expiresIn: 900,
      admin: { username: 'admin' },
    };
    const operation: keyof operations = 'loginAdmin';
    expect({ request, response, operation }).toEqual({
      request,
      response,
      operation: 'loginAdmin',
    });
  });
});
