// Tên thương hiệu trên trang công khai và thẻ SEO, lấy theo logo của trung tâm.
// vite.config.ts cũng đọc file này lúc build: không dùng import.meta hay alias ở đây.
export const BRAND = {
  name: 'Trung tâm dạy nghề Lái xe Toàn Diện',
  shortName: 'Lái xe Toàn Diện',
  /** Địa chỉ chính thức của site. VITE_SITE_URL ghi đè giá trị này. */
  siteUrl: 'https://gplx-toan-dien-fe.vercel.app',
} as const;
