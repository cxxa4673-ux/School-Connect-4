export type AnalyticsConsentState = 'granted' | 'denied' | 'unset';

export type AnalyticsEventName =
  | 'page_view'
  | 'auth_signup'
  | 'auth_login'
  | 'cta_click'
  | 'feature_used'
  | 'funnel_step'
  | (string & {});

export type ApiCallResult<T> =
  | Readonly<{ ok: true; data: T; status: number }>
  | Readonly<{ ok: false; error: string; status: number; retryable: boolean }>;

export interface HealthCheckPayload {
  readonly ok: boolean;
  readonly status: 'healthy' | 'degraded';
  readonly db: 'connected' | 'configured' | 'local';
  readonly timestamp: string;
  readonly environment: string;
}

export interface FormDraftOptions {
  readonly excludeFields?: readonly string[];
}
