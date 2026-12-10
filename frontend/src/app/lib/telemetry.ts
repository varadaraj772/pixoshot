'use client';

type TelemetryProperties = Record<string, string | number | boolean | null | undefined>;

interface PostHogClient {
  init: (key: string, config: Record<string, string | boolean>) => void;
  capture: (event: string, properties?: TelemetryProperties) => void;
  identify: (userId: string, traits?: TelemetryProperties) => void;
}

interface SentryClient {
  init: (config: Record<string, string | number>) => void;
  captureException: (error: unknown, context?: { extra?: TelemetryProperties }) => void;
}

declare global {
  interface Window {
    posthog?: PostHogClient;
    Sentry?: SentryClient;
  }
}

const POSTHOG_KEY = (process.env.NEXT_PUBLIC_POSTHOG_KEY || '').trim();
const POSTHOG_HOST = (process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com').trim();
const SENTRY_DSN = (process.env.NEXT_PUBLIC_SENTRY_DSN || '').trim();

let initialized = false;
const eventQueue: Array<[string, TelemetryProperties]> = [];

const loadScript = (src: string, onLoad: () => void, id: string): void => {
  if (typeof document === 'undefined') return;
  if (document.getElementById(id)) return;
  const script = document.createElement('script');
  script.id = id;
  script.src = src;
  script.async = true;
  if (src.includes('sentry')) script.crossOrigin = 'anonymous';
  script.onload = onLoad;
  document.head.appendChild(script);
};

export function initTelemetry(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  if (POSTHOG_KEY) {
    loadScript(
      'https://us-assets.i.posthog.com/static/array.js',
      () => {
        try {
          window.posthog?.init(POSTHOG_KEY, {
            api_host: POSTHOG_HOST,
            capture_pageview: true,
            person_profiles: 'identified_only',
          });
          eventQueue.splice(0).forEach(([event, props]) => window.posthog?.capture(event, props));
        } catch (error) {
          console.warn('PostHog init failed:', error);
        }
      },
      'pixoshot-posthog-script'
    );
  }

  if (SENTRY_DSN) {
    loadScript(
      'https://browser.sentry-cdn.com/8.47.0/bundle.min.js',
      () => {
        try {
          window.Sentry?.init({
            dsn: SENTRY_DSN,
            tracesSampleRate: 0.1,
            replaysSessionSampleRate: 0,
            replaysOnErrorSampleRate: 0,
          });
        } catch (error) {
          console.warn('Sentry init failed:', error);
        }
      },
      'pixoshot-sentry-script'
    );
  }
}

export function track(event: string, properties: TelemetryProperties = {}): void {
  if (typeof window === 'undefined' || !POSTHOG_KEY) return;
  if (!window.posthog?.capture) {
    eventQueue.push([event, properties]);
    return;
  }
  try {
    window.posthog.capture(event, properties);
  } catch (error) {
    console.warn('Telemetry capture failed:', error);
  }
}

export function identify(userId: string, traits: TelemetryProperties = {}): void {
  if (typeof window === 'undefined' || !POSTHOG_KEY || !window.posthog?.identify) return;
  try {
    window.posthog.identify(userId, traits);
  } catch (error) {
    console.warn('Telemetry identify failed:', error);
  }
}

export function captureException(error: unknown, context: TelemetryProperties = {}): void {
  if (typeof window !== 'undefined' && window.Sentry?.captureException) {
    try {
      window.Sentry.captureException(error, { extra: context });
      return;
    } catch (sentryError) {
      console.warn('Sentry capture failed:', sentryError);
    }
  }
  console.error('[pixoshot error]', error, context);
}

export const telemetryEnabled = {
  analytics: Boolean(POSTHOG_KEY),
  errors: Boolean(SENTRY_DSN),
};
