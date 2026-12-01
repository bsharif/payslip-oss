/**
 * Minimal synchronous SQLite surface.
 *
 * Deliberately narrow so the same repositories can run against Node's built-in
 * `node:sqlite` in tests and the CLI, and against `expo-sqlite` on device (via a
 * thin sync adapter). Repositories never import a driver.
 */
export interface Db {
  exec(sql: string): void;
  run(sql: string, params?: readonly unknown[]): void;
  all<T>(sql: string, params?: readonly unknown[]): T[];
  get<T>(sql: string, params?: readonly unknown[]): T | undefined;
}

export class Tx {
  constructor(private readonly db: Db) {}

  run(sql: string, params?: readonly unknown[]): void {
    this.db.run(sql, params);
  }

  all<T>(sql: string, params?: readonly unknown[]): T[] {
    return this.db.all<T>(sql, params);
  }

  get<T>(sql: string, params?: readonly unknown[]): T | undefined {
    return this.db.get<T>(sql, params);
  }
}
