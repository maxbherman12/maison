import 'server-only';
import { getTableName, sql, type AnyColumn, type SQL } from 'drizzle-orm';

/**
 * A column as `"table"."column"`. Drizzle leaves column names bare in a
 * single-table select, so inside a correlated subquery `${projects.id}` would
 * resolve to the subquery's own `id`. Use this for every column in one.
 */
export function qualified(column: AnyColumn): SQL {
  return sql`${sql.identifier(getTableName(column.table))}.${sql.identifier(column.name)}`;
}
