declare module '*/sync-providers.mjs' {
  export interface ProviderSyncSource {
    id: string;
    env: string;
    url: string;
    headers: (key: string) => Record<string, string>;
    extract: (payload: unknown) => string[];
  }

  export const PROVIDERS: ProviderSyncSource[];
  export function normalizeModelIds(ids: string[]): string[];
  export function sameModels(left: string[], right: string[]): boolean;
  export function registryApiModelIds(source: string): Set<string>;
}
