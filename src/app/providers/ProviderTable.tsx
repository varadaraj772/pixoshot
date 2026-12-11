'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

export interface ProviderRow {
  providerId: string;
  provider: string;
  model: string;
  refs: string;
  sizes: string;
  price: string;
  maxRefs?: number;
  fromUsd?: number;
  transparency?: boolean;
  layers?: boolean;
  experimental: boolean;
}

const FILTERS = [
  { id: 'transparency', label: 'Transparent background', test: (r: ProviderRow) => Boolean(r.transparency) },
  { id: 'layers', label: 'Layers', test: (r: ProviderRow) => Boolean(r.layers) },
  { id: 'refs', label: '10 or more references', test: (r: ProviderRow) => (r.maxRefs ?? 0) >= 10 },
  { id: 'cheap', label: 'Under $0.05 per image', test: (r: ProviderRow) => r.fromUsd !== undefined && r.fromUsd < 0.05 },
  { id: 'stable', label: 'Not experimental', test: (r: ProviderRow) => !r.experimental },
] as const;

export default function ProviderTable({ rows }: { rows: ProviderRow[] }) {
  const [active, setActive] = useState<string[]>([]);
  const visible = useMemo(
    () => rows.filter((row) => FILTERS.filter((f) => active.includes(f.id)).every((f) => f.test(row))),
    [rows, active],
  );
  const toggle = (id: string) => setActive((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  return (
    <div className="mt-8">
      <fieldset>
        <legend className="text-sm font-semibold text-zinc-950">What do you need?</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <label
              key={f.id}
              className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm ${active.includes(f.id) ? 'border-emerald-600 bg-emerald-600/10 text-zinc-950' : 'border-zinc-200 bg-white text-zinc-700'}`}
            >
              <input type="checkbox" className="h-4 w-4" checked={active.includes(f.id)} onChange={() => toggle(f.id)} />
              {f.label}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="mt-3 text-xs text-zinc-500" aria-live="polite">{visible.length} of {rows.length} models</p>
      <div className="mt-2 overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-zinc-200 text-xs uppercase tracking-wide text-zinc-500">
            <tr><th className="p-3">Model</th><th className="p-3">Provider</th><th className="p-3">References</th><th className="p-3">Sizes</th><th className="p-3">List price</th></tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={`${row.providerId}-${row.model}`} className="border-b border-zinc-100 align-top last:border-0">
                <td className="p-3 font-medium text-zinc-950">{row.model}</td>
                <td className="p-3"><Link href={`/providers/${row.providerId}`} className="text-emerald-700 hover:underline">{row.provider}</Link></td>
                <td className="p-3 text-zinc-600">{row.refs}</td>
                <td className="p-3 text-zinc-600">{row.sizes}</td>
                <td className="p-3 text-zinc-600">{row.price}</td>
              </tr>
            ))}
            {visible.length === 0 && <tr><td colSpan={5} className="p-4 text-zinc-500">No model matches every filter. Clear one to see more.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
