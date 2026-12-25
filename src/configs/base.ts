export const appConfig = {
  name: 'DTLX360',
  logoUrl: import.meta.env.BASE_URL + 'logo.svg',
  // Backend origin only — endpoints carry their own /api/v1 prefix.
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, ''),
  apiTimeout: 30_000,
  demoOrgModel: import.meta.env.VITE_DEMO_ORG_MODEL?.trim().toUpperCase() === 'INDEPENDENT'
    ? 'INDEPENDENT'
    : 'SCHOOL_ATTACHED',
  // Public, data-free admin preview route (/admin/demo).
  adminDemo: ['1', 'true', 'yes'].includes(
    (import.meta.env.VITE_ADMIN_DEMO || '').toLowerCase().trim(),
  ),
} as const;

// Mặc định dùng ảnh Toàn Diện trong public/landing; VITE_CENTER_ASSETS ghi đè thư mục này.
const centerAssets =
  import.meta.env.VITE_CENTER_ASSETS?.trim().replace(/^\/+|\/+$/g, '') || 'landing';

export function centerAsset(key: string): string | undefined {
  return centerAssets ? `${import.meta.env.BASE_URL}${centerAssets}/${key}.jpg` : undefined;
}
