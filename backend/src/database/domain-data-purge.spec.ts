import {
  PURGE_CONFIRMATION,
  requirePurgeConfirmation,
} from './domain-data-purge';

describe('domain data purge guard', () => {
  it('requires the exact destructive confirmation value', () => {
    expect(() => requirePurgeConfirmation(undefined)).toThrow(
      'CONFIRM_DOMAIN_DATA_PURGE',
    );
    expect(() => requirePurgeConfirmation('yes')).toThrow(
      'CONFIRM_DOMAIN_DATA_PURGE',
    );
    expect(() => requirePurgeConfirmation(PURGE_CONFIRMATION)).not.toThrow();
  });
});
