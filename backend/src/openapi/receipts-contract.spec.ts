import type { components, operations } from './generated/schema';
import { parseCanonicalOpenApi } from './canonical-open-api';

describe('canonical receipts contract', () => {
  it.each([
    ['/receipts/{receiptId}', 'getReceipt'],
    ['/receipts/{receiptId}/pdf', 'downloadReceiptPdf'],
  ] as const)('defines %s with the complete response matrix', (path, id) => {
    const operation = parseCanonicalOpenApi().paths[path]?.get;
    expect(operation?.operationId).toBe(id);
    for (const status of ['200', '401', '404', '500']) {
      expect(operation?.responses).toHaveProperty(status);
    }
  });

  it('uses generated receipt transport types', () => {
    const operation: keyof operations = 'getReceipt';
    const receipt: components['schemas']['Receipt'] | null = null;
    expect({ operation, receipt }).toBeDefined();
  });
});
