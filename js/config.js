/**
 * Cấu hình Cloud (Supabase + Cloudinary) cho GitHub Pages.
 *
 * Lưu ý bảo mật:
 * - SUPABASE_ANON_KEY và CLOUDINARY_UPLOAD_PRESET (Unsigned) đều là khóa public,
 *   an toàn để đặt trên GitHub Pages miễn là bạn bật Row Level Security (file supabase-setup.sql)
 *   và tắt Sign Up công khai trong Supabase Auth.
 * - Nếu để trống các trường dưới đây, web tự động chạy chế độ Local Preview (IndexedDB).
 */

export const CLOUD_CONFIG = {
  // 1. Lấy tại Supabase -> Project Settings -> API
  SUPABASE_URL: "https://lmqquxrbwqledblwmiyc.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_i7oaAPBt-r659WOkFVyQeg_6lsk6UMs",

  // 2. Lấy tại Cloudinary -> Dashboard (Cloud Name) & Settings -> Upload -> Upload Presets (chọn Unsigned)
  CLOUDINARY_CLOUD_NAME: "qfzpdrwo",
  CLOUDINARY_UPLOAD_PRESET: "portfolio_upload",
};

export function isSupabaseConfigured() {
  return Boolean(
    CLOUD_CONFIG.SUPABASE_URL.trim() && CLOUD_CONFIG.SUPABASE_ANON_KEY.trim()
  );
}

export function isCloudinaryConfigured() {
  return Boolean(
    CLOUD_CONFIG.CLOUDINARY_CLOUD_NAME.trim() &&
      CLOUD_CONFIG.CLOUDINARY_UPLOAD_PRESET.trim()
  );
}
