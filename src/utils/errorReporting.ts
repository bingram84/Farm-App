import { Capacitor } from '@capacitor/core';
import * as Sentry from '@sentry/react';

type ErrorArea = 'auth' | 'database' | 'sync' | 'third_party' | 'storage' | 'ui';

const sentryDsn = import.meta.env.VITE_SENTRY_DSN?.trim();
const sentryEnabled = import.meta.env.PROD && Boolean(sentryDsn);
const platform = Capacitor.getPlatform();
const lastReportedAt = new Map<string, number>();
const duplicateWindowMs = 60_000;

const safeTag = (value: string | undefined, fallback: string): string => {
  if (!value || !/^[A-Za-z0-9_.:/-]{1,80}$/.test(value)) return fallback;
  return value;
};

if (sentryEnabled) {
  Sentry.init({
    dsn: sentryDsn,
    environment: import.meta.env.MODE,
    release: import.meta.env.VITE_APP_VERSION
      ? `qk-farm-management@${import.meta.env.VITE_APP_VERSION}`
      : undefined,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      urlQueryParams: false,
      httpBodies: [],
      genAI: { inputs: false, outputs: false },
    },
    maxBreadcrumbs: 0,
    beforeSend(event) {
      delete event.message;
      delete event.logentry;
      delete event.request;
      delete event.user;
      delete event.extra;
      delete event.breadcrumbs;
      delete event.contexts;
      delete event.transaction;
      delete event.server_name;
      delete event.modules;
      delete event.fingerprint;
      delete event.debug_meta;
      delete event.threads;

      const tags = event.tags || {};
      event.tags = {
        failure_area: safeTag(typeof tags.failure_area === 'string' ? tags.failure_area : undefined, 'runtime'),
        operation: safeTag(typeof tags.operation === 'string' ? tags.operation : undefined, 'unhandled'),
        app_platform: safeTag(typeof tags.app_platform === 'string' ? tags.app_platform : undefined, platform),
        ...(typeof tags.error_code === 'string' && /^[A-Za-z0-9_.:/-]{1,80}$/.test(tags.error_code)
          ? { error_code: tags.error_code }
          : {}),
      };

      if (event.exception?.values) {
        event.exception.values = event.exception.values.map((exception) => ({
          type: safeTag(exception.type, 'Error'),
          stacktrace: exception.stacktrace
            ? {
                frames: exception.stacktrace.frames?.map((frame) => ({
                  filename: frame.filename?.split(/[?#]/, 1)[0].split(/[\\/]/).pop(),
                  function: frame.function && /^[A-Za-z_$][\w$.:<>-]{0,100}$/.test(frame.function)
                    ? frame.function
                    : undefined,
                  module: frame.module && /^[A-Za-z0-9_.$/-]{1,100}$/.test(frame.module)
                    ? frame.module
                    : undefined,
                  lineno: frame.lineno,
                  colno: frame.colno,
                  in_app: frame.in_app,
                })),
              }
            : undefined,
        }));
      }

      return event;
    },
  });
  Sentry.setTag('app_platform', platform);
} else if (import.meta.env.PROD) {
  console.warn('Sentry error reporting is disabled because VITE_SENTRY_DSN is not configured.');
}

export function reportError(
  error: unknown,
  area: ErrorArea,
  operation: string,
  code?: string
): void {
  const errorObject = error && typeof error === 'object' ? error : null;
  const sourceCode = code || (
    errorObject && 'code' in errorObject && typeof errorObject.code === 'string'
      ? errorObject.code
      : undefined
  );
  const errorCode = safeTag(sourceCode, '');
  const operationTag = safeTag(operation, 'unknown');
  const key = `${area}:${operationTag}:${errorCode || 'unknown'}`;
  const now = Date.now();
  const lastReported = lastReportedAt.get(key);

  if (lastReported && now - lastReported < duplicateWindowMs) return;
  lastReportedAt.set(key, now);
  if (lastReportedAt.size > 100) {
    const oldestKey = lastReportedAt.keys().next().value;
    if (oldestKey) lastReportedAt.delete(oldestKey);
  }

  if (!sentryEnabled) {
    console.error(`[QK Farm ${area}/${operationTag}]`, error);
    return;
  }

  Sentry.withScope((scope) => {
    scope.setTag('failure_area', area);
    scope.setTag('operation', operationTag);
    scope.setTag('app_platform', platform);
    if (errorCode) scope.setTag('error_code', errorCode);
    Sentry.captureException(error);
  });
}
