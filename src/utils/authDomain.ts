export function authDomainFor(
  platform: string,
  hostname: string,
  brandedAuthEnabled: boolean,
  defaultDomain: string,
): string {
  if (brandedAuthEnabled && (platform === 'android' || (platform === 'web' && hostname === 'qklabs.us'))) {
    return 'qklabs.us';
  }
  return defaultDomain;
}
