import { PROVIDER_IDS, type ProviderId } from '../../types/providers';
import snapshot from './providerAvailability.json';

export interface AvailabilityEntry {
  checkedAt: string;
  source: string;
  models: string[];
}

export interface AvailabilitySnapshot {
  providers: Partial<Record<ProviderId, AvailabilityEntry>>;
}

export interface ModelAvailability {
  listed: boolean;
  checkedAt: string;
  source: string;
}

/** Pure lookup used by pages and tests. */
export function availabilityFrom(
  value: AvailabilitySnapshot,
  provider: ProviderId,
  apiModelId: string
): ModelAvailability | null {
  const entry = value.providers[provider];
  if (!entry || !entry.checkedAt || !Array.isArray(entry.models)) return null;
  return {
    listed: entry.models.includes(apiModelId),
    checkedAt: entry.checkedAt,
    source: entry.source,
  };
}

export const PROVIDER_AVAILABILITY = snapshot as unknown as AvailabilitySnapshot;

/** Null when the provider has not been synced yet, so pages do not show a false "not listed". */
export function modelAvailability(
  provider: ProviderId,
  apiModelId: string
): ModelAvailability | null {
  return availabilityFrom(PROVIDER_AVAILABILITY, provider, apiModelId);
}

/** The newest successful check date across every provider, for the catalog footer. */
export function lastAvailabilityCheck(): string | null {
  const dates = PROVIDER_IDS
    .map((provider) => PROVIDER_AVAILABILITY.providers[provider]?.checkedAt)
    .filter((date): date is string => Boolean(date));
  return dates.length > 0 ? dates.sort().at(-1)! : null;
}
