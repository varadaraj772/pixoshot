import Link from 'next/link';
import { CAPABILITY_GUIDE_PATH, modelCapabilities } from '../../lib/modelCapabilities';
import type { CapabilityModelInput } from '../../lib/modelCapabilities';

interface ModelCapabilitiesProps {
  model: CapabilityModelInput;
  /** `compact` is a collapsible chip list for the studio sidebar. */
  variant?: 'full' | 'compact';
}

const statusLabel: Record<CapabilityModelInput['status'], string> = {
  available: 'Available',
  experimental: 'Experimental',
  deprecated: 'Legacy',
  unavailable: 'Unavailable',
};

/**
 * Renders every capability the model declares in the registry, including limits and where
 * to find the matching control in the studio. Used on model pages and in the studio.
 */
const ModelCapabilities = ({ model, variant = 'full' }: ModelCapabilitiesProps) => {
  const capabilities = modelCapabilities(model);

  if (variant === 'compact') {
    return (
      <details className="rounded-lg border border-zinc-200 bg-white">
        <summary className="flex min-h-10 cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50">
          <span>
            What {model.name} can do
            <span className="ml-2 font-mono text-xs text-zinc-500">
              {capabilities.length} capabilities
            </span>
          </span>
          <span className="font-mono text-xs text-zinc-500">{statusLabel[model.status]}</span>
        </summary>
        <div className="border-t border-zinc-200 p-3">
          <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {capabilities.map((capability) => (
              <li key={capability.id} className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1.5">
                <p className="text-xs font-semibold text-zinc-900">{capability.label}</p>
                {capability.detail && (
                  <p className="mt-0.5 text-[11px] text-zinc-500">{capability.detail}</p>
                )}
              </li>
            ))}
          </ul>
          <Link
            href={CAPABILITY_GUIDE_PATH}
            className="mt-3 inline-flex min-h-10 items-center text-xs font-semibold text-emerald-700 hover:underline"
          >
            What these capabilities mean
          </Link>
        </div>
      </details>
    );
  }

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-zinc-950">
            What {model.name} can do
          </h2>
          <p className="mt-1 text-sm text-zinc-600">
            Every capability Pixoshot exposes for this model, taken from the same registry that
            drives the studio. Status: {statusLabel[model.status]}.
          </p>
        </div>
        <Link href={CAPABILITY_GUIDE_PATH} className="text-sm font-semibold text-emerald-700 hover:underline">
          Capability guide
        </Link>
      </div>

      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {capabilities.map((capability) => (
          <li key={capability.id} className="rounded-xl border border-zinc-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-zinc-950">{capability.label}</h3>
              {capability.detail && (
                <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-[11px] text-zinc-700">
                  {capability.detail}
                </span>
              )}
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">{capability.description}</p>
            {capability.access && (
              <p className="mt-2 text-xs text-zinc-500">
                <span className="font-semibold text-zinc-700">In Pixoshot:</span> {capability.access}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

export default ModelCapabilities;
