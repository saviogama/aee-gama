import type { components, operations } from './generated/schema';
import { parseCanonicalOpenApi } from './canonical-open-api';

describe('canonical children management contract', () => {
  it('defines all nine approved operations and their required responses', () => {
    const contract = parseCanonicalOpenApi();
    const expected = [
      ['/children', 'get', 'listChildren', ['200', '401', '500']],
      ['/children', 'post', 'createChild', ['201', '401', '422', '500']],
      ['/children/{childId}', 'get', 'getChild', ['200', '401', '404', '500']],
      [
        '/children/{childId}',
        'put',
        'updateChild',
        ['200', '401', '404', '422', '500'],
      ],
      [
        '/children/{childId}',
        'delete',
        'deleteChild',
        ['204', '401', '404', '409', '500'],
      ],
      [
        '/children/{childId}/archive',
        'post',
        'archiveChild',
        ['200', '401', '404', '409', '500'],
      ],
      [
        '/children/{childId}/public-link',
        'get',
        'getChildPublicLink',
        ['200', '401', '404', '500'],
      ],
      [
        '/children/{childId}/public-link/regenerate',
        'post',
        'regenerateChildPublicLink',
        ['200', '401', '404', '409', '500'],
      ],
      [
        '/children/{childId}/public-link/revoke',
        'post',
        'revokeChildPublicLink',
        ['200', '401', '404', '409', '500'],
      ],
    ] as const;
    for (const [path, method, operationId, statuses] of expected) {
      const operation = contract.paths[path]?.[method];
      expect(operation?.operationId).toBe(operationId);
      for (const status of statuses)
        expect(operation?.responses).toHaveProperty(status);
    }
  });

  it('uses only generated child transport types', () => {
    const input: components['schemas']['ChildInput'] = {
      name: 'Ana',
      birthDate: '2018-03-02',
      guardian: { name: 'Maria', phone: '11999999999' },
    };
    const operation: keyof operations = 'createChild';
    expect({ input, operation }).toEqual({ input, operation: 'createChild' });
  });
});
