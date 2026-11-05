/**
 * Where to go after signing in: the page the visitor came from when it is an in-app path, otherwise the home.
 * Rejects absolute and protocol-relative urls so the login cannot be used as an open redirect.
 */
export function resolveReturnUrl(returnUrl: string | null): string {
  const isInternal = !!returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//');
  return isInternal ? returnUrl : '/';
}
