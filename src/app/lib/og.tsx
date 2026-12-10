import { ImageResponse } from 'next/og';
import { SITE_NAME } from './site';

export const OG_SIZE = { width: 1200, height: 630 } as const;

export function renderOg(title: string, subtitle: string): ImageResponse {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#fafafa',
          padding: 72,
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', fontSize: 36, fontWeight: 700, color: '#09090b' }}>
          <div style={{ width: 20, height: 20, background: '#059669', borderRadius: 4, marginRight: 16 }} />
          {SITE_NAME}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 68, fontWeight: 800, color: '#09090b', lineHeight: 1.1, letterSpacing: -1 }}>{title}</div>
          <div style={{ marginTop: 24, fontSize: 32, color: '#52525b', lineHeight: 1.3 }}>{subtitle}</div>
        </div>
        <div style={{ fontSize: 26, color: '#059669', fontWeight: 600 }}>Open source - Bring your own API key</div>
      </div>
    ),
    OG_SIZE
  );
}
