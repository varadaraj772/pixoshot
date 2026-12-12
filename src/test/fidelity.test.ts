// @vitest-environment node
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { auditFidelity } from '../server/pipeline/fidelity';

async function render(svg: string): Promise<Uint8Array> {
  return new Uint8Array(await sharp(Buffer.from(svg)).png().toBuffer());
}

const product = (options: { color?: string; rect?: string; background?: string } = {}) => `
  <svg xmlns="http://www.w3.org/2000/svg" width="400" height="400">
    <rect width="400" height="400" fill="${options.background ?? '#ffffff'}"/>
    ${options.rect ?? `<rect x="120" y="60" width="160" height="280" rx="30" fill="${options.color ?? '#2f6f6a'}"/>`}
  </svg>`;

describe('product fidelity audit', () => {
  it('scores an unchanged product highly', async () => {
    const report = await auditFidelity(await render(product()), await render(product()));
    expect(report).not.toBeNull();
    expect(report!.score).toBeGreaterThanOrEqual(95);
    expect(report!.passed).toBe(true);
    expect(report!.checks.every((check) => check.status === 'pass')).toBe(true);
  });

  it('tolerates a different scale and position', async () => {
    const scaled = product({
      rect: '<rect x="150" y="110" width="100" height="175" rx="20" fill="#2f6f6a"/>',
    });
    const report = await auditFidelity(await render(product()), await render(scaled));
    expect(report).not.toBeNull();
    expect(report!.score).toBeGreaterThanOrEqual(90);
    expect(report!.passed).toBe(true);
  });

  it('flags a recoloured product', async () => {
    const report = await auditFidelity(
      await render(product({ color: '#2f6f6a' })),
      await render(product({ color: '#d21f1f' }))
    );
    expect(report).not.toBeNull();
    const color = report!.checks.find((check) => check.id === 'fidelity_color');
    expect(color?.status).not.toBe('pass');
    expect(report!.passed).toBe(false);
  });

  it('flags a distorted product silhouette', async () => {
    const report = await auditFidelity(
      await render(product()),
      await render(
        product({ rect: '<rect x="40" y="160" width="320" height="90" rx="20" fill="#2f6f6a"/>' })
      )
    );
    expect(report).not.toBeNull();
    expect(report!.score).toBeLessThan(80);
    expect(report!.passed).toBe(false);
  });

  it('returns null when the product cannot be isolated', async () => {
    const blank = await render(product({ rect: '' }));
    expect(await auditFidelity(blank, blank)).toBeNull();
  });
});
