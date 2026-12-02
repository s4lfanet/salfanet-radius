/**
 * Azure Ocean draws the page background once on <body> (--ao-page-bg), so
 * the old glow orbs and grid overlays are no longer rendered. The components
 * stay so existing imports keep working.
 */
export function AdminBackgroundGlow() {
  return null;
}

export function AdminLoadingGlow() {
  return null;
}
