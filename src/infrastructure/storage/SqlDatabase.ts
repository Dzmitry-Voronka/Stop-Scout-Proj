export type SqlParam = string | number | null;

// The few database methods our repositories use. The expo-sqlite database fits this shape, and
// tests can pass a different engine, so repositories never depend on the native library.
export interface SqlDatabase {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: SqlParam[]): Promise<unknown>;
  getFirstAsync<T>(source: string, params: SqlParam[]): Promise<T | null>;
  getAllAsync<T>(source: string, params: SqlParam[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}
