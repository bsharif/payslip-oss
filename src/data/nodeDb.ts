import { DatabaseSync } from "node:sqlite";
import type { Db } from "./db.js";

/** Synchronous node:sqlite adapter used by tests and the CLI. */
export function createNodeDb(path = ":memory:"): Db {
  const db = new DatabaseSync(path);

  return {
    exec(sql: string) {
      db.exec(sql);
    },
    run(sql: string, params: readonly unknown[] = []) {
      db.prepare(sql).run(...(params as never[]));
    },
    all<T>(sql: string, params: readonly unknown[] = []): T[] {
      return db.prepare(sql).all(...(params as never[])) as T[];
    },
    get<T>(sql: string, params: readonly unknown[] = []): T | undefined {
      return db.prepare(sql).get(...(params as never[])) as T | undefined;
    },
  };
}
