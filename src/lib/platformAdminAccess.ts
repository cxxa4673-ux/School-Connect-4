type PlatformAdminPreviewAccessInput = {
  authenticated: boolean;
  platformAdmin: boolean;
  developmentBuild: boolean;
  previewFlag?: string;
};

/**
 * The local Admin preview is a shell-only affordance for signed-in accounts in
 * an explicitly opted-in Vite development demo. It is disabled in production
 * and never substitutes for the server-verified platformAdmin capability.
 */
export function canUsePlatformAdminPreview({
  authenticated,
  platformAdmin,
  developmentBuild,
  previewFlag,
}: PlatformAdminPreviewAccessInput): boolean {
  return Boolean(
    authenticated &&
    !platformAdmin &&
    developmentBuild &&
    previewFlag === 'true'
  );
}
