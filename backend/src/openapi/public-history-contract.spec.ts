import { parseCanonicalOpenApi } from './canonical-open-api';

describe('public child history OpenAPI contract', () => {
  const contract = parseCanonicalOpenApi();

  it.each([
    ['/public/{publicToken}', 'getPublicChildHistory'],
    ['/public/{publicToken}/receipts/{receiptId}', 'getPublicReceipt'],
    [
      '/public/{publicToken}/receipts/{receiptId}/pdf',
      'downloadPublicReceiptPdf',
    ],
  ])(
    'keeps %s explicitly public with generic 404 and 500 responses',
    (path, operationId) => {
      const operation = contract.paths[path]?.get;
      expect(operation).toBeDefined();
      expect(operation?.operationId).toBe(operationId);
      expect(operation?.security).toEqual([]);
      expect(operation?.responses).toHaveProperty('404');
      expect(operation?.responses).toHaveProperty('500');
      expect(operation?.responses).not.toHaveProperty('401');
    },
  );

  it('keeps the public history projection closed to the approved fields', () => {
    const schema = contract.components?.schemas?.PublicChildHistory as {
      properties?: Record<string, unknown>;
      required?: string[];
    };
    const fields = [
      'childName',
      'guardianName',
      'openCharges',
      'overdueCharges',
      'paidCharges',
    ];
    expect(Object.keys(schema.properties ?? {}).sort()).toEqual(fields.sort());
    expect(schema.required?.sort()).toEqual(fields.sort());
  });
});
