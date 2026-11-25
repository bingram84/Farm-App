import { Capacitor } from '@capacitor/core';

export const PUBLIC_APP_URL = 'https://qklabs.us/farm/';

export function getAppWebUrl(): string {
  if (typeof window === 'undefined' || Capacitor.isNativePlatform()) return PUBLIC_APP_URL;
  const { hostname, protocol, origin } = window.location;
  if (!hostname || hostname === 'localhost' || hostname === '127.0.0.1' || protocol === 'file:' || protocol === 'capacitor:') {
    return PUBLIC_APP_URL;
  }
  return `${origin}${import.meta.env.BASE_URL}`;
}
