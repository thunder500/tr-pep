// Minimal ambient declaration for the subset of Bun's built-in SQL client used
// by the Stripe webhook (server-only, runs under the Bun runtime). Bun's full
// types are not installed for the app's tsconfig, so we declare just what we
// use. This file MUST stay import/export-free so it is treated as a global
// ambient module declaration.
declare module "bun" {
  interface BunSQL {
    /** Tagged-template query with bound parameters: db`select ... ${value}`. */
    <T = unknown>(
      strings: TemplateStringsArray,
      ...values: unknown[]
    ): Promise<T[]>;
    /** Raw query string (parameters are interpolated into the SQL text). */
    unsafe<T = unknown>(query: string, ...params: unknown[]): Promise<T[]>;
    /** Closes the underlying connection/pool. */
    end(): Promise<void>;
  }
  export const SQL: {
    new (connectionString: string): BunSQL;
  };
}
