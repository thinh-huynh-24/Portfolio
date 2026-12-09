/**
 * Hybrid Cloud + Local Storage Layer:
 * - Nếu đã điền CLOUD_CONFIG trong js/config.js -> dùng Supabase (Auth + Database) & Cloudinary (Upload ảnh/video/CV).
 * - Nếu chưa điền -> tự động fallback về IndexedDB local để chạy thử mượt trên localhost.
 */

import {
  CLOUD_CONFIG,
  isSupabaseConfigured,
  isCloudinaryConfigured,
} from "./config.js";

const DB_NAME = "thinh_portfolio_db";
const DB_VERSION = 1;
const STORE_NAME = "kv";
const PROJECTS_KEY = "projects_v1";
const PROFILE_DATA_KEY = "profile_data_v1";
const PLAYLIST_KEY = "bgm_playlist_v1";
const TAB_ORDER_KEY = "tab_order_v1";

/* ==========================================================================
   Supabase Client (Lazy ESM Import)
   ========================================================================== */
let supabaseClientPromise = null;

async function getSupabaseClient() {
  if (!isSupabaseConfigured()) return null;
  if (!supabaseClientPromise) {
    supabaseClientPromise = import("https://esm.sh/@supabase/supabase-js@2")
      .then(({ createClient }) =>
        createClient(CLOUD_CONFIG.SUPABASE_URL.trim(), CLOUD_CONFIG.SUPABASE_ANON_KEY.trim())
      )
      .catch((err) => {
        console.error("Failed to load Supabase SDK:", err);
        supabaseClientPromise = null;
        return null;
      });
  }
  return supabaseClientPromise;
}

/* ==========================================================================
   Auth Helpers (Supabase Auth when configured, else Local Demo Auth)
   ========================================================================== */
const LOCAL_DEMO_USER = "admin";
const LOCAL_DEMO_PASS = "thinh3d";
const LOCAL_AUTH_SESSION_KEY = "thinh_portfolio_admin_auth";

export async function checkAdminSession() {
  if (isSupabaseConfigured()) {
    const sb = await getSupabaseClient();
    if (!sb) return false;
    const { data } = await sb.auth.getSession();
    return Boolean(data?.session);
  }
  return sessionStorage.getItem(LOCAL_AUTH_SESSION_KEY) === "1";
}

export async function signInAdmin(identifier, password) {
  if (isSupabaseConfigured()) {
    const sb = await getSupabaseClient();
    if (!sb) return { ok: false, error: "Không thể kết nối Supabase." };
    const { error } = await sb.auth.signInWithPassword({
      email: identifier,
      password,
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  if (identifier === LOCAL_DEMO_USER && password === LOCAL_DEMO_PASS) {
    sessionStorage.setItem(LOCAL_AUTH_SESSION_KEY, "1");
    return { ok: true };
  }
  return { ok: false, error: "Invalid username or password." };
}

export async function signOutAdmin() {
  if (isSupabaseConfigured()) {
    const sb = await getSupabaseClient();
    if (sb) await sb.auth.signOut();
    return;
  }
  sessionStorage.removeItem(LOCAL_AUTH_SESSION_KEY);
}

/* ==========================================================================
   IndexedDB Local Fallback
   ========================================================================== */
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(key) {
  try {
    const db = await openDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function idbPut(key, value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/* ==========================================================================
   Key-Value State Load / Save (Supabase `portfolio_state` + IDB Fallback)
   ========================================================================== */
async function loadState(key) {
  if (isSupabaseConfigured()) {
    const sb = await getSupabaseClient();
    if (sb) {
      const { data, error } = await sb
        .from("portfolio_state")
        .select("data")
        .eq("key", key)
        .maybeSingle();
      if (!error && data && data.data != null) {
        return data.data;
      }
    }
  }
  return idbGet(key);
}

async function saveState(key, value) {
  if (isSupabaseConfigured()) {
    const sb = await getSupabaseClient();
    if (!sb) throw new Error("Supabase client unavailable");
    const { error } = await sb
      .from("portfolio_state")
      .upsert(
        { key, data: value, updated_at: new Date().toISOString() },
        { onConflict: "key" }
      );
    if (error) {
      alert(`Lỗi lưu lên Supabase: ${error.message}`);
      throw error;
    }
    return;
  }
  await idbPut(key, value);
}

export async function loadAllPortfolioState({
  projects: fallbackProjects,
  profile: fallbackProfile,
  playlist: fallbackPlaylist,
  tabOrder: fallbackTabOrder = [],
}) {
  if (isSupabaseConfigured()) {
    const sb = await getSupabaseClient();
    if (sb) {
      const { data, error } = await sb
        .from("portfolio_state")
        .select("key, data")
        .in("key", [PROJECTS_KEY, PROFILE_DATA_KEY, PLAYLIST_KEY, TAB_ORDER_KEY]);

      if (error) {
        console.warn("Supabase loadAllPortfolioState error:", error.message);
      } else if (Array.isArray(data)) {
        const map = new Map(data.map((row) => [row.key, row.data]));
        const hasProjects = map.has(PROJECTS_KEY);
        const hasProfile = map.has(PROFILE_DATA_KEY);
        const hasPlaylist = map.has(PLAYLIST_KEY);
        const hasTabOrder = map.has(TAB_ORDER_KEY);
        const p = map.get(PROJECTS_KEY);
        const pf = map.get(PROFILE_DATA_KEY);
        const pl = map.get(PLAYLIST_KEY);
        const to = map.get(TAB_ORDER_KEY);
        return {
          projects:
            hasProjects && Array.isArray(p)
              ? p
              : structuredClone(fallbackProjects),
          profile:
            hasProfile && pf && pf.about && pf.journey
              ? pf
              : structuredClone(fallbackProfile),
          playlist:
            hasPlaylist && Array.isArray(pl)
              ? pl
              : structuredClone(fallbackPlaylist),
          tabOrder:
            hasTabOrder && Array.isArray(to)
              ? to
              : [...fallbackTabOrder],
        };
      }
    }
  }

  const [projects, profile, playlist, savedTabOrder] = await Promise.all([
    loadSavedProjects(fallbackProjects),
    loadSavedProfileData(fallbackProfile),
    loadSavedPlaylist(fallbackPlaylist),
    idbGet(TAB_ORDER_KEY),
  ]);
  return {
    projects,
    profile,
    playlist,
    tabOrder: Array.isArray(savedTabOrder) ? savedTabOrder : [...fallbackTabOrder],
  };
}

export async function saveTabOrderToDB(tabOrder) {
  return saveState(TAB_ORDER_KEY, tabOrder);
}

export async function loadSavedProjects(fallbackProjects) {
  const saved = await loadState(PROJECTS_KEY);
  if (Array.isArray(saved)) return saved;
  return structuredClone(fallbackProjects);
}

export async function saveProjectsToDB(projects) {
  return saveState(PROJECTS_KEY, projects);
}

export async function loadSavedProfileData(fallbackData) {
  const saved = await loadState(PROFILE_DATA_KEY);
  if (saved && saved.about && saved.journey) return saved;
  return structuredClone(fallbackData);
}

export async function saveProfileDataToDB(profileData) {
  return saveState(PROFILE_DATA_KEY, profileData);
}

export async function loadSavedPlaylist(fallbackList) {
  const saved = await loadState(PLAYLIST_KEY);
  if (Array.isArray(saved)) return saved;
  return structuredClone(fallbackList);
}

export async function savePlaylistToDB(list) {
  return saveState(PLAYLIST_KEY, list);
}

/* ==========================================================================
   Media Upload (Cloudinary Unsigned Preset when configured, else DataURL)
   ========================================================================== */
export function fileToDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/**
 * Upload ảnh / video / PDF lên Cloudinary nếu đã cấu hình,
 * ngược lại chuyển sang DataURL để xem thử local.
 * @param {File} file
 * @param {"image" | "video" | "auto"} resourceType
 * @returns {Promise<string>} URL hoặc DataURL
 */
export async function uploadMediaFile(file, resourceType = "auto") {
  if (isCloudinaryConfigured()) {
    const cloudName = CLOUD_CONFIG.CLOUDINARY_CLOUD_NAME.trim();
    const uploadPreset = CLOUD_CONFIG.CLOUDINARY_UPLOAD_PRESET.trim();
    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
      cloudName
    )}/${resourceType}/upload`;

    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", uploadPreset);

    const res = await fetch(endpoint, {
      method: "POST",
      body: formData,
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Cloudinary upload failed (${res.status}): ${errText}`);
    }
    const json = await res.json();
    return json.secure_url;
  }

  // Local fallback guard for huge videos
  if (resourceType === "video" && file.size > 25 * 1024 * 1024) {
    throw new Error(
      "Video > 25MB cần cấu hình Cloudinary trong js/config.js (hoặc dán link YouTube)."
    );
  }
  return fileToDataURL(file);
}

export function extractYouTubeId(input) {
  const trimmed = (input || "").trim();
  if (!trimmed) return "";
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  return match ? match[1] : "";
}
