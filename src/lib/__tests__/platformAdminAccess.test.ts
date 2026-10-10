import { describe, expect, it } from 'vitest';
import { canUsePlatformAdminPreview } from '../platformAdminAccess';

const devPreview = {
  authenticated: true,
  platformAdmin: false,
  developmentBuild: true,
  previewFlag: 'true',
};

describe('local Platform Admin preview access', () => {
  it('lets any signed-in non-admin inspect the shell only in explicit local preview mode', () => {
    expect(canUsePlatformAdminPreview(devPreview)).toBe(true);
  });

  it('requires sign-in, a development build, and the explicit preview flag', () => {
    expect(canUsePlatformAdminPreview({ ...devPreview, authenticated: false })).toBe(false);
    expect(canUsePlatformAdminPreview({ ...devPreview, developmentBuild: false })).toBe(false);
    expect(canUsePlatformAdminPreview({ ...devPreview, previewFlag: 'false' })).toBe(false);
  });

  it('does not label an already server-authorized admin as preview access', () => {
    expect(canUsePlatformAdminPreview({ ...devPreview, platformAdmin: true })).toBe(false);
  });
});
