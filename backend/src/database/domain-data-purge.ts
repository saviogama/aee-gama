import type { DataSource, EntityManager } from 'typeorm';

export const PURGE_CONFIRMATION = 'DELETE_ALL_NON_ADMIN_DATA';

const TABLES = [
  'refresh_sessions',
  'children',
  'guardians',
  'public_links',
  'service_plans',
  'service_plan_sessions',
  'monthly_service_decisions',
  'monthly_pauses',
  'monthly_charges',
  'payments',
  'receipts',
] as const;

export function requirePurgeConfirmation(value: string | undefined): void {
  if (value !== PURGE_CONFIRMATION) {
    throw new Error(
      `CONFIRM_DOMAIN_DATA_PURGE must equal ${PURGE_CONFIRMATION}.`,
    );
  }
}

async function existingTables(
  manager: EntityManager,
): Promise<Set<(typeof TABLES)[number]>> {
  const rows = (await manager.query(
    `SELECT table_name AS "tableName"
       FROM information_schema.tables
      WHERE table_schema = current_schema()
        AND table_name = ANY($1::text[])`,
    [TABLES],
  )) as Array<{ tableName: (typeof TABLES)[number] }>;
  return new Set(rows.map((row) => row.tableName));
}

async function counts(
  manager: EntityManager,
  tables: Set<(typeof TABLES)[number]>,
): Promise<Record<string, number>> {
  const result: Record<string, number> = {};
  for (const table of TABLES) {
    if (!tables.has(table)) continue;
    const rows = (await manager.query(
      `SELECT count(*)::int AS "count" FROM "${table}"`,
    )) as Array<{ count: number }>;
    result[table] = Number(rows[0]?.count ?? 0);
  }
  const administratorRows = (await manager.query(
    'SELECT count(*)::int AS "count" FROM "administrators"',
  )) as Array<{ count: number }>;
  result.administrators = Number(administratorRows[0]?.count ?? 0);
  return result;
}

export async function purgeDomainData(dataSource: DataSource): Promise<{
  before: Record<string, number>;
  after: Record<string, number>;
}> {
  return dataSource.transaction(async (manager) => {
    const tables = await existingTables(manager);
    const before = await counts(manager, tables);
    if ((before.administrators ?? 0) < 1) {
      throw new Error('Domain purge refused because no administrator exists.');
    }

    const deletionOrder: Array<(typeof TABLES)[number]> = [
      'receipts',
      'payments',
      'monthly_pauses',
      'monthly_charges',
      'monthly_service_decisions',
      'service_plan_sessions',
      'public_links',
      'service_plans',
      'guardians',
      'children',
      'refresh_sessions',
    ];
    for (const table of deletionOrder) {
      if (tables.has(table)) await manager.query(`DELETE FROM "${table}"`);
    }

    const after = await counts(manager, tables);
    if (after.administrators !== before.administrators) {
      throw new Error('Administrator count changed during domain purge.');
    }
    const remaining = Object.entries(after)
      .filter(([table]) => table !== 'administrators')
      .reduce((total, [, count]) => total + count, 0);
    if (remaining !== 0) throw new Error('Domain purge left rows behind.');
    return { before, after };
  });
}
