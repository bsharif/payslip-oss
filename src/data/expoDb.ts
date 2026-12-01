import { openDatabaseSync, type SQLiteDatabase } from "expo-sqlite";
import type { Db } from "./db";
import { SCHEMA_SQL } from "./schema";

/**
 * expo-sqlite adapter for the shared `Db` interface.
 *
 * Deliberately synchronous: the repository layer is synchronous and exercised by
 * the same tests on Node. Rows here are payslips and expenses — thousands at
 * most — so the blocking cost is negligible. If that assumption ever breaks,
 * this is the one file to make async.
 */

let handle: SQLiteDatabase | null = null;

function conn(): SQLiteDatabase {
  if (!handle) {
    handle = openDatabaseSync("payslip-oss.db");
    handle.execSync(SCHEMA_SQL);
  }
  return handle;
}

type Bind = Parameters<SQLiteDatabase["runSync"]>[1];

export const expoDb: Db = {
  exec(sql: string) {
    conn().execSync(sql);
  },
  run(sql: string, params?: readonly unknown[]) {
    conn().runSync(sql, (params ?? []) as unknown as Bind);
  },
  all<T>(sql: string, params?: readonly unknown[]): T[] {
    return conn().getAllSync<T>(sql, (params ?? []) as unknown as Bind) as T[];
  },
  get<T>(sql: string, params?: readonly unknown[]): T | undefined {
    const row = conn().getFirstSync<T>(sql, (params ?? []) as unknown as Bind);
    return row ?? undefined;
  },
};
