// @vitest-environment node
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { SvgSanitizationError, sanitizeSvg } from '@/server/svg/sanitize';

async function img(format: 'png' | 'jpeg', size = 16): Promise<Buffer> {
  const s = sharp({
    create: { width: size, height: size, channels: 3, background: { r: 10, g: 120, b: 200 } },
  });
  return format === 'png' ? s.png().toBuffer() : s.jpeg().toBuffer();
}

async function sampleSvg(includeRaster = false): Promise<string> {
  let raster = '';
  if (includeRaster) {
    const b64 = (await img('png')).toString('base64');
    raster = `<g id="bg-plate"><image href="data:image/png;base64,${b64}" width="512" height="512" /></g>`;
  }
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">' +
    raster +
    '<g id="badge-shape"><rect x="40" y="40" width="432" height="432" fill="#18181b" /></g>' +
    '<text id="headline" x="256" y="256" font-size="36" fill="#ffffff" text-anchor="middle">PIXOSHOT</text>' +
    '</svg>'
  );
}

const NS = 'xmlns="http://www.w3.org/2000/svg"';

describe('sanitizeSvg', () => {
  it('preserves layers, text and valid embedded raster', async () => {
    const res = await sanitizeSvg(await sampleSvg(true));
    expect(res.width).toBe(512);
    expect(res.height).toBe(512);
    expect(res.viewBox).toBe('0 0 512 512');
    expect(res.layers).toHaveLength(3);
    expect(res.layers[0]!.hasRaster).toBe(true);
    expect(res.layers[0]!.id).toBe('bg-plate');
    expect(res.layers[2]!.editableText).toBe(true);
    expect(res.layers[2]!.name).toBe('headline');
    expect(res.warnings.some((w) => w.toLowerCase().includes('embedded raster'))).toBe(true);
    expect(res.svgText).toContain('PIXOSHOT');
  });

  it('accepts a valid JPEG embedded image', async () => {
    const b64 = (await img('jpeg')).toString('base64');
    const svg = `<svg ${NS} viewBox="0 0 64 64"><image href="data:image/jpeg;base64,${b64}" width="64" height="64" /></svg>`;
    const res = await sanitizeSvg(svg);
    expect(res.layers).toHaveLength(1);
    expect(res.layers[0]!.hasRaster).toBe(true);
    expect(res.width).toBe(64);
  });

  it('accepts Uint8Array input', async () => {
    const res = await sanitizeSvg(new TextEncoder().encode(await sampleSvg()));
    expect(res.layers).toHaveLength(2);
  });

  const bad: [string, string][] = [
    ['unclosed', '<svg><not-closed></svg>'],
    ['xxe doctype', '<!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><svg>&xxe;</svg>'],
    ['script', `<svg ${NS}><script>alert(1)</script></svg>`],
    ['foreignObject', `<svg ${NS}><foreignObject><div>hi</div></foreignObject></svg>`],
    ['external use', `<svg ${NS}><use href="https://evil.example/a.svg#x" /></svg>`],
    ['javascript href', `<svg ${NS}><use href="javascript:alert(1)" /></svg>`],
    ['@import', `<svg ${NS}><style>@import url("https://evil.example/a.css");</style></svg>`],
    ['expression()', `<svg ${NS}><rect style="fill: expression(alert(1))" /></svg>`],
    ['comment-obfuscated url', `<svg ${NS}><rect style="fill: u/*x*/rl(https://evil.example/x.png)" /></svg>`],
    ['css-escaped url', `<svg ${NS}><style>.a { background: \\75rl(https://evil.example/x.png); }</style></svg>`],
    ['svg data uri image', `<svg ${NS}><image href="data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=" /></svg>`],
    // adversarial extras
    ['internal entity DOCTYPE', '<!DOCTYPE svg [<!ENTITY a "aaaa"><!ENTITY b "&a;&a;">]><svg xmlns="http://www.w3.org/2000/svg">&b;</svg>'],
    ['lowercase doctype', '<!doctype svg><svg xmlns="http://www.w3.org/2000/svg"/>'],
    ['undefined entity', `<svg ${NS}><text>&xxe;</text></svg>`],
    ['nested style url()', `<svg ${NS}><rect style="fill: url( url(https://evil.example/x) )" /></svg>`],
    ['style attr external url', `<svg ${NS}><rect style="fill:url('https://evil.example/x')" /></svg>`],
    ['style element external url', `<svg ${NS}><style>rect{fill:url(//evil.example/x)}</style></svg>`],
    ['style CDATA @import', `<svg ${NS}><style><![CDATA[@import 'x.css';]]></style></svg>`],
    ['data:text/html href', `<svg ${NS}><use href="data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==" /></svg>`],
    ['data:text/html image', `<svg ${NS}><image href="data:text/html;base64,PHNjcmlwdD4=" /></svg>`],
    ['xlink javascript href', `<svg ${NS} xmlns:xlink="http://www.w3.org/1999/xlink"><use xlink:href="JavaScript:alert(1)" /></svg>`],
    ['external image', `<svg ${NS}><image href="https://evil.example/a.png" /></svg>`],
    ['animate', `<svg ${NS}><animate attributeName="href" values="javascript:alert(1)" /></svg>`],
    ['nested set', `<svg ${NS}><g><set attributeName="x" to="1" /></g></svg>`],
    ['foreign namespace element', `<svg ${NS}><x:a xmlns:x="http://evil.example/">t</x:a></svg>`],
    ['non-svg root', '<html xmlns="http://www.w3.org/1999/xhtml"></html>'],
    ['wrong root namespace', '<svg xmlns="http://evil.example/"></svg>'],
    ['unknown element', `<svg ${NS}><marker /></svg>`],
    ['two roots', `<svg ${NS}/><svg ${NS}/>`],
    ['empty', '   \n '],
    ['invalid base64 image', `<svg ${NS}><image href="data:image/png;base64,@@@@" /></svg>`],
    ['corrupt png', `<svg ${NS}><image href="data:image/png;base64,${Buffer.from('not a png at all').toString('base64')}" /></svg>`],
  ];
  it.each(bad)('rejects malicious input: %s', async (_name, svg) => {
    await expect(sanitizeSvg(svg)).rejects.toBeInstanceOf(SvgSanitizationError);
  });

  it('rejects truncated png data', async () => {
    const png = await img('png', 64);
    const b64 = png.subarray(0, Math.floor(png.length / 2)).toString('base64');
    await expect(
      sanitizeSvg(`<svg ${NS}><image href="data:image/png;base64,${b64}" /></svg>`),
    ).rejects.toBeInstanceOf(SvgSanitizationError);
  });

  it('strips event handlers', async () => {
    const svg =
      `<svg ${NS} onload="alert(1)" viewBox="0 0 100 100">` +
      '<rect x="0" y="0" width="100" height="100" onclick="steal()" onerror="x()" /></svg>';
    const res = await sanitizeSvg(svg);
    expect(res.svgText).not.toContain('onload');
    expect(res.svgText).not.toContain('onclick');
    expect(res.svgText).not.toContain('onerror');
    expect(res.svgText).toContain('<rect');
  });

  it('strips uppercase / mixed-case / entity-obfuscated on* attributes', async () => {
    const svg =
      `<svg ${NS} ONLOAD="a()"><rect OnClick="b()" ONMOUSEOVER="c()" &#111;nfocus="d()" width="1" /></svg>`;
    // entity in attribute *name* is malformed XML -> rejected; the rest must be stripped
    await expect(sanitizeSvg(svg)).rejects.toBeInstanceOf(SvgSanitizationError);
    const res = await sanitizeSvg(
      `<svg ${NS} ONLOAD="a()"><rect OnClick="b()" ONMOUSEOVER="c()" width="1" /><g oNbEgIn="e()" /></svg>`,
    );
    expect(res.svgText.toLowerCase()).not.toContain('onload');
    expect(res.svgText.toLowerCase()).not.toContain('onclick');
    expect(res.svgText.toLowerCase()).not.toContain('onmouseover');
    expect(res.svgText.toLowerCase()).not.toContain('onbegin');
    expect(res.svgText).toContain('width="1"');
  });

  it('strips handlers in the xlink/svg namespaces and unknown-namespace attributes', async () => {
    const res = await sanitizeSvg(
      `<svg ${NS} xmlns:e="http://evil.example/"><rect e:foo="1" e:onclick="x()" width="2" /></svg>`,
    );
    expect(res.svgText).not.toContain('evil.example');
    expect(res.svgText).not.toContain('foo');
  });

  it('allows same-document references', async () => {
    const res = await sanitizeSvg(
      `<svg ${NS}><defs><linearGradient id="g"><stop offset="0"/></linearGradient></defs>` +
        '<rect fill="url(#g)" style="fill:url(#g)" /><use href="#g" /></svg>',
    );
    expect(res.layers.map((l) => l.tag)).toEqual(['rect', 'use']);
  });

  it('drops comments and processing instructions', async () => {
    const res = await sanitizeSvg(
      `<?xml version="1.0"?><?xml-stylesheet href="x.css"?><svg ${NS}><!-- hi --><rect/></svg>`,
    );
    expect(res.svgText).not.toContain('<!--');
    expect(res.svgText).not.toContain('xml-stylesheet');
  });

  it('normalizes style text (comments stripped) but keeps safe css', async () => {
    const res = await sanitizeSvg(`<svg ${NS}><style>rect{fill:red}/* c */</style><rect/></svg>`);
    expect(res.svgText).toContain('rect{fill:red}');
    expect(res.svgText).not.toContain('/* c */');
  });

  it('rejects disguised embedded image MIME', async () => {
    const b64 = (await img('jpeg')).toString('base64');
    const svg = `<svg ${NS} viewBox="0 0 64 64"><image href="data:image/png;base64,${b64}" width="64" height="64" /></svg>`;
    await expect(sanitizeSvg(svg)).rejects.toThrow(/does not match declared MIME/);
  });

  it('enforces resource limits', async () => {
    const svg = await sampleSvg();
    await expect(sanitizeSvg(svg, { limits: { maxSvgBytes: 30 } })).rejects.toThrow(/byte size/);
    await expect(sanitizeSvg(svg, { limits: { maxNodes: 2 } })).rejects.toThrow(/node count/);
    await expect(sanitizeSvg(svg, { limits: { maxLayers: 1 } })).rejects.toThrow(/layer count/);
    await expect(sanitizeSvg(svg, { limits: { maxDepth: 1 } })).rejects.toThrow(/nesting depth/);
    await expect(
      sanitizeSvg(`<svg ${NS}><path d="${'M0 0'.repeat(10)}"/></svg>`, {
        limits: { maxPathDataLength: 5 },
      }),
    ).rejects.toThrow(/path/i);
  });

  it('enforces embedded image count and size limits', async () => {
    const b64 = (await img('png')).toString('base64');
    const one = `<image href="data:image/png;base64,${b64}"/>`;
    await expect(
      sanitizeSvg(`<svg ${NS}>${one}${one}</svg>`, { limits: { maxEmbeddedImages: 1 } }),
    ).rejects.toThrow(/count/);
    await expect(
      sanitizeSvg(`<svg ${NS}>${one}</svg>`, { limits: { maxEmbeddedImageBytes: 10 } }),
    ).rejects.toThrow(/size/);
    await expect(
      sanitizeSvg(`<svg ${NS}>${one}${one}</svg>`, { limits: { maxTotalEmbeddedBytes: 100 } }),
    ).rejects.toThrow(/Total embedded/);
  });

  it('derives dimensions from viewBox when width/height are missing', async () => {
    const res = await sanitizeSvg(`<svg ${NS} viewBox="0,0 300.4 150.6"></svg>`);
    expect(res).toMatchObject({ width: 300, height: 151, viewBox: '0,0 300.4 150.6' });
    const none = await sanitizeSvg(`<svg ${NS}></svg>`);
    expect(none).toMatchObject({ width: null, height: null, viewBox: null });
    const px = await sanitizeSvg(`<svg ${NS} width="20px" height="0.2"></svg>`);
    expect(px).toMatchObject({ width: 20, height: 1 });
  });

  it('names layers from data-layer-name / id / defaults', async () => {
    const res = await sanitizeSvg(
      `<svg ${NS}><g data-layer-name="Hero"/><text>x</text><rect/><title>t</title></svg>`,
    );
    expect(res.layers.map((l) => [l.id, l.name, l.tag, l.order])).toEqual([
      ['svg_layer_0', 'Hero', 'g', 0],
      ['svg_layer_1', 'Text Layer', 'text', 1],
      ['svg_layer_2', 'Layer 3', 'rect', 2],
    ]);
  });
});
