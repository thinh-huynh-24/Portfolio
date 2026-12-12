import {
  PROFILE,
  BGM_PLAYLIST,
  ABOUT_INFO,
  CAREER_JOURNEY,
  PROJECT_TABS,
  PROJECTS,
} from "./data.js?v=25";
import {
  loadAllPortfolioState,
  saveProjectsToDB,
  saveProfileDataToDB,
  savePlaylistToDB,
  saveTabOrderToDB,
  uploadMediaFile,
  extractYouTubeId,
  recordPortfolioVisit,
  getPortfolioVisits,
} from "./storage.js?v=18";
import { initAdminEditor, sanitizeRichHtml } from "./editor.js?v=32";
import { LANG_STORAGE_KEY, TRANSLATIONS, EN_CONTENT_MAP } from "./i18n.js?v=30";

/* ==========================================================================
   Security Helpers (HTML Escaping & URL Scheme Validation)
   ========================================================================== */
function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeUrl(url, { allowDataImage = true, allowDataPdf = false, allowMailto = false } = {}) {
  const raw = String(url ?? "").trim();
  if (!raw) return "";
  if (raw.startsWith("./") || raw.startsWith("../") || raw.startsWith("/")) return raw;
  if (/^https?:\/\//i.test(raw)) return raw;
  if (allowMailto && /^mailto:/i.test(raw)) return raw;
  if (allowDataImage && /^data:image\/(?:png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(raw)) {
    return raw;
  }
  if (allowDataPdf && /^data:application\/pdf;base64,/i.test(raw)) {
    return raw;
  }
  return "";
}

function sanitizeYouTubeId(id) {
  const clean = String(id ?? "").trim();
  return /^[a-zA-Z0-9_-]{11}$/.test(clean) ? clean : "";
}

/* ==========================================================================
   State
   ========================================================================== */
let currentLang = "en";
let savedTabOrderIds = [];
let currentTabs = [...PROJECT_TABS];
let activeTab = "all";
let currentProjects = [...PROJECTS];
let currentProfileData = {
  about: structuredClone(ABOUT_INFO),
  journey: structuredClone(CAREER_JOURNEY),
};
let isAdminLoggedIn = false;
let adminController = null;
let draggedProjectId = null;
let draggedTabId = null;
let activeProject = null;
let activeMediaIndex = 0;

/* ==========================================================================
   DOM Elements
   ========================================================================== */
const brandNameEl = document.getElementById("brandName");
const headerNavEl = document.getElementById("headerNav");
const navLinks = Array.from(document.querySelectorAll(".nav-link"));
const themeToggleBtn = document.getElementById("themeToggleBtn");
const themeIconEl = document.getElementById("themeIcon");
const themeCodeLabel = document.getElementById("themeCodeLabel");
const langToggleBtn = document.getElementById("langToggleBtn");
const langCodeLabel = document.getElementById("langCodeLabel");
const musicMenuWrap = document.getElementById("musicMenuWrap");
const musicToggleBtn = document.getElementById("musicToggleBtn");
const musicLabelEl = document.getElementById("musicLabel");
const musicHintToast = document.getElementById("musicHintToast");
const musicHintClose = document.getElementById("musicHintClose");
const musicDropdown = document.getElementById("musicDropdown");
const musicStatusText = document.getElementById("musicStatusText");
const musicNowPlaying = document.getElementById("musicNowPlaying");
const musicPrevBtn = document.getElementById("musicPrevBtn");
const musicPlayPauseBtn = document.getElementById("musicPlayPauseBtn");
const musicNextBtn = document.getElementById("musicNextBtn");
const musicVolumeSlider = document.getElementById("musicVolumeSlider");
const musicVolumeVal = document.getElementById("musicVolumeVal");
const musicPlaylistEl = document.getElementById("musicPlaylist");
const musicAddForm = document.getElementById("musicAddForm");
const musicUploadMp3Btn = document.getElementById("musicUploadMp3Btn");
const musicMp3FileInput = document.getElementById("musicMp3FileInput");
const musicNewTitle = document.getElementById("musicNewTitle");
const musicNewUrl = document.getElementById("musicNewUrl");
const heroTitleEl = document.getElementById("heroTitle");
const heroSubtitleEl = document.getElementById("heroSubtitle");
const heroGridCanvas = document.getElementById("heroGridCanvas");
const gridCoordLabel = document.getElementById("gridCoordLabel");
const gridModeLabel = document.getElementById("gridModeLabel");
const gridHintLabel = document.getElementById("gridHintLabel");
const gridPaletteEl = document.getElementById("gridPalette");
const gridFxBarEl = document.getElementById("gridFxBar");
const clearDrawBtn = document.getElementById("clearDrawBtn");
const toggleFxBtn = document.getElementById("toggleFxBtn");
const toggleDrawBtn = document.getElementById("toggleDrawBtn");
const toggleSnakeBtn = document.getElementById("toggleSnakeBtn");
const snakeOverlayEl = document.getElementById("snakeOverlay");
const snakeFinalScoreEl = document.getElementById("snakeFinalScore");
const snakeRestartBtn = document.getElementById("snakeRestartBtn");
const snakeExitBtn = document.getElementById("snakeExitBtn");
const projectTabsEl = document.getElementById("projectTabs");
const projectsGridEl = document.getElementById("projectsGrid");
const shuffleOrderBtn = document.getElementById("shuffleOrderBtn");

const aboutPhotoImg = document.getElementById("aboutPhotoImg");
const aboutInfoTable = document.getElementById("aboutInfoTable");
const aboutBioEl = document.getElementById("aboutBio");
const aboutSkillsList = document.getElementById("aboutSkillsList");
const journeyTimelineEl = document.getElementById("journeyTimeline");

const footerPillsEl = document.getElementById("footerPills");
const adminVisitsBadge = document.getElementById("adminVisitsBadge");
const adminVisitsText = document.getElementById("adminVisitsText");

// Modals
const projectModalEl = document.getElementById("projectModal");
const closeProjectModalBtn = document.getElementById("closeProjectModalBtn");
const shareProjectBtn = document.getElementById("shareProjectBtn");
const shareProjectBtnLabel = document.getElementById("shareProjectBtnLabel");
const modalCategoryEl = document.getElementById("modalCategory");
const modalTitleEl = document.getElementById("modalTitle");
const modalSubtitleEl = document.getElementById("modalSubtitle");
const modalStageEl = document.getElementById("modalStage");
const stagePrevBtn = document.getElementById("stagePrevBtn");
const stageNextBtn = document.getElementById("stageNextBtn");
const stageCounterEl = document.getElementById("stageCounter");
const modalCaptionEl = document.getElementById("modalCaption");
const openGameNewTabBtn = document.getElementById("openGameNewTabBtn");
const zoomImageBtn = document.getElementById("zoomImageBtn");
const modalThumbsEl = document.getElementById("modalThumbs");
const modalDescriptionEl = document.getElementById("modalDescription");
const modalSpecsEl = document.getElementById("modalSpecs");
const relatedPanelEl = document.getElementById("relatedPanel");
const relatedCountEl = document.getElementById("relatedCount");
const relatedCardsListEl = document.getElementById("relatedCardsList");

const imageLightboxEl = document.getElementById("imageLightbox");
const lightboxImgEl = document.getElementById("lightboxImg");
const closeLightboxBtn = document.getElementById("closeLightboxBtn");

function t(path) {
  const parts = path.split(".");
  let cur = TRANSLATIONS[currentLang] || TRANSLATIONS.vi;
  for (const p of parts) {
    if (cur && Object.prototype.hasOwnProperty.call(cur, p)) cur = cur[p];
    else return path;
  }
  return cur;
}

let refreshGridLabels = () => {};
let refreshMusicLabels = () => {};

function applyLanguage() {
  const dict = TRANSLATIONS[currentLang] || TRANSLATIONS.vi;
  document.documentElement.lang = currentLang;
  document.title = dict.pageTitle;
  if (langCodeLabel) langCodeLabel.textContent = currentLang.toUpperCase();

  // Translate all [data-i18n] elements
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const val = t(el.dataset.i18n);
    if (typeof val === "string") el.textContent = val;
  });

  // Header Admin buttons
  const openLoginBtn = document.getElementById("openLoginBtn");
  const openNewPostBtn = document.getElementById("openNewPostBtn");
  const logoutBtn = document.getElementById("logoutBtn");
  if (openLoginBtn) openLoginBtn.textContent = dict.nav.login;
  if (openNewPostBtn) openNewPostBtn.textContent = dict.nav.newPost;
  if (logoutBtn) logoutBtn.textContent = dict.nav.logout;

  // Hero Eyebrow, Greeting & Subtitle (ưu tiên nội dung đã chỉnh trong Admin/Supabase)
  const customHero = currentProfileData?.hero || null;
  const heroEyebrowEl = document.getElementById("heroEyebrowText");
  if (heroEyebrowEl && customHero?.eyebrow) {
    heroEyebrowEl.textContent = customHero.eyebrow;
  }
  if (heroTitleEl) {
    const greetingText = escapeHtml(customHero?.greeting || dict.hero.greeting);
    const nameText = escapeHtml(customHero?.name || dict.hero.name);
    heroTitleEl.innerHTML = `
      <span class="hero-greeting-line">
        <span class="hero-greeting-invert">${greetingText}</span><span class="hero-greeting-comma">,</span>
      </span>
      <span class="hero-name-line">${nameText}</span>
    `;
  }
  if (heroSubtitleEl) {
    heroSubtitleEl.textContent = customHero?.subtitle || dict.hero.subtitle;
  }

  // Music inputs placeholders
  if (musicNewTitle) musicNewTitle.placeholder = dict.music.titlePlaceholder;
  if (musicNewUrl) musicNewUrl.placeholder = dict.music.urlPlaceholder;

  // Login Modal
  const loginTitle = document.getElementById("loginModalTitle");
  const loginError = document.getElementById("loginError");
  const loginHint = document.querySelector("#loginForm .form-hint-box");
  const loginSubmit = document.querySelector("#loginForm button[type='submit'] span:last-child");
  const loginLabels = document.querySelectorAll("#loginForm .form-label");
  if (loginTitle) loginTitle.textContent = dict.login.title;
  if (loginError) loginError.textContent = dict.login.error;
  if (loginHint) loginHint.innerHTML = dict.login.hint;
  if (loginSubmit) loginSubmit.textContent = dict.login.submit;
  if (loginLabels[0]) loginLabels[0].textContent = dict.login.userLabel;
  if (loginLabels[1]) loginLabels[1].textContent = dict.login.passLabel;

  // Zoom button & Snake overlay buttons
  if (zoomImageBtn) zoomImageBtn.textContent = dict.projects.zoomImg;
  if (snakeRestartBtn) snakeRestartBtn.textContent = dict.grid.gameOverRestart;
  if (snakeExitBtn) snakeExitBtn.textContent = dict.grid.gameOverExit;
  if (clearDrawBtn) clearDrawBtn.textContent = dict.grid.btnClear;

  // Refresh dynamic rendered sections
  refreshGridLabels();
  refreshMusicLabels();
  renderTabs();
  renderProjects();
  renderAboutAndJourney();

  // If project detail modal is open, re-render it in the new language
  if (activeProject && !projectModalEl.hidden) {
    openProjectModal(activeProject.id);
  }
}

const THEME_STORAGE_KEY = "thinh_portfolio_theme";

function isDarkTheme() {
  return document.documentElement.getAttribute("data-theme") === "dark";
}

function initThemeSwitcher() {
  if (!themeToggleBtn) return;

  function syncThemeUI() {
    const dark = isDarkTheme();
    themeToggleBtn.setAttribute("aria-pressed", String(dark));
    if (themeIconEl) themeIconEl.textContent = dark ? "☀" : "☾";
    if (themeCodeLabel) themeCodeLabel.textContent = dark ? "DAY" : "NIGHT";
  }

  themeToggleBtn.addEventListener("click", () => {
    const nextDark = !isDarkTheme();
    if (nextDark) {
      document.documentElement.setAttribute("data-theme", "dark");
      localStorage.setItem(THEME_STORAGE_KEY, "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
      localStorage.setItem(THEME_STORAGE_KEY, "light");
    }
    syncThemeUI();
  });

  syncThemeUI();
}

function initLanguageSwitcher() {
  if (!langToggleBtn) return;
  langToggleBtn.addEventListener("click", () => {
    currentLang = currentLang === "vi" ? "en" : "vi";
    localStorage.setItem(LANG_STORAGE_KEY, currentLang);
    applyLanguage();
  });
}

/* ==========================================================================
   Init Profile & Navigation
   ========================================================================== */
function initProfile() {
  const brandTextEl = brandNameEl.querySelector(".brand-text");
  if (brandTextEl) brandTextEl.textContent = PROFILE.brandName;
  else brandNameEl.textContent = PROFILE.brandName;

  if (heroTitleEl && PROFILE.heroGreeting && PROFILE.heroName) {
    heroTitleEl.innerHTML = `
      <span class="hero-greeting-line">
        <span class="hero-greeting-invert">${PROFILE.heroGreeting}</span><span class="hero-greeting-comma">,</span>
      </span>
      <span class="hero-name-line">${PROFILE.heroName}</span>
    `;
  }
  heroSubtitleEl.textContent = PROFILE.heroSubtitle;

  footerPillsEl.innerHTML = PROFILE.footerLinks
    .map((link) => {
      const attrs = link.external ? 'target="_blank" rel="noopener noreferrer"' : "";
      return `<a class="footer-pill-link" href="${link.href}" ${attrs}>${link.label} <span>→</span></a>`;
    })
    .join("");
}

function setActiveNav(key) {
  navLinks.forEach((link) => {
    link.classList.toggle("is-active", link.dataset.nav === key);
  });
}

function initNavigation() {
  let scrollAnimId = null;
  let wheelRafId = null;
  let wheelTargetY = window.scrollY;
  let wheelCurrentY = window.scrollY;
  let wheelLastTime = 0;

  function cancelSmoothScroll() {
    if (scrollAnimId !== null) {
      cancelAnimationFrame(scrollAnimId);
      scrollAnimId = null;
    }
  }

  function cancelWheelGlide() {
    if (wheelRafId !== null) {
      cancelAnimationFrame(wheelRafId);
      wheelRafId = null;
    }
  }

  function hasScrollableAncestor(startEl, deltaY) {
    let el = startEl;
    while (el && el !== document.body && el !== document.documentElement) {
      if (el.id === "modalStage") return true;
      const style = window.getComputedStyle(el);
      const overflowY = style.overflowY;
      if ((overflowY === "auto" || overflowY === "scroll") && el.scrollHeight > el.clientHeight + 1) {
        const atTop = el.scrollTop <= 0;
        const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
        if ((deltaY < 0 && !atTop) || (deltaY > 0 && !atBottom)) {
          return true;
        }
      }
      el = el.parentElement;
    }
    return false;
  }

  function stepWheelGlide(now) {
    const dt = Math.min(48, Math.max(4, now - wheelLastTime));
    wheelLastTime = now;

    // Frame-rate independent exponential smoothing (Lenis-like feel on 60Hz/120Hz/144Hz)
    const factor = 1 - Math.exp(-0.0115 * dt);
    const diff = wheelTargetY - wheelCurrentY;

    if (Math.abs(diff) < 0.5) {
      wheelCurrentY = wheelTargetY;
      window.scrollTo(0, Math.round(wheelCurrentY));
      wheelRafId = null;
      return;
    }

    wheelCurrentY += diff * factor;
    window.scrollTo(0, wheelCurrentY);
    wheelRafId = requestAnimationFrame(stepWheelGlide);
  }

  // Smooth mouse wheel scrolling for the whole page
  window.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || e.defaultPrevented) return;
      if (document.body.style.overflow === "hidden") return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (hasScrollableAncestor(e.target, e.deltaY)) return;

      e.preventDefault();
      cancelSmoothScroll();

      let delta = e.deltaY;
      if (e.deltaMode === 1) delta *= 32;
      else if (e.deltaMode === 2) delta *= window.innerHeight;

      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      if (wheelRafId === null) {
        wheelCurrentY = window.scrollY;
        wheelTargetY = window.scrollY;
        wheelLastTime = performance.now();
      }

      wheelTargetY = Math.max(0, Math.min(maxScroll, wheelTargetY + delta * 1.05));

      if (wheelRafId === null) {
        wheelRafId = requestAnimationFrame(stepWheelGlide);
      }
    },
    { passive: false }
  );

  // Stop auto-scroll & sync wheel state if user drags scrollbar, uses touch, or presses keys
  window.addEventListener(
    "touchstart",
    () => {
      cancelSmoothScroll();
      cancelWheelGlide();
    },
    { passive: true }
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(e.key)) {
        cancelSmoothScroll();
        cancelWheelGlide();
      }
    },
    { passive: true }
  );
  window.addEventListener("mousedown", () => {
    cancelWheelGlide();
  });

  function smoothScrollToY(targetY, duration = 680) {
    cancelSmoothScroll();
    cancelWheelGlide();
    const startY = window.scrollY;
    const clampedTarget = Math.max(
      0,
      Math.min(targetY, document.documentElement.scrollHeight - window.innerHeight)
    );
    const distance = clampedTarget - startY;
    if (Math.abs(distance) < 2) return;

    const startTime = performance.now();

    function step(now) {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Smooth easeInOutCubic curve
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      window.scrollTo(0, startY + distance * eased);

      if (t < 1) {
        scrollAnimId = requestAnimationFrame(step);
      } else {
        scrollAnimId = null;
      }
    }

    scrollAnimId = requestAnimationFrame(step);
  }

  function scrollToSection(targetKey) {
    if (targetKey === "top") {
      smoothScrollToY(0);
      setActiveNav("top");
      return;
    }
    const targetEl = document.getElementById(targetKey);
    if (!targetEl) return;
    const headerHeight = document.querySelector(".site-header")?.offsetHeight || 68;
    const targetY = targetEl.getBoundingClientRect().top + window.scrollY - headerHeight;
    smoothScrollToY(targetY);
    setActiveNav(targetKey);
  }

  brandNameEl.addEventListener("click", (e) => {
    e.preventDefault();
    scrollToSection("top");
  });

  headerNavEl.addEventListener("click", (e) => {
    const link = e.target.closest(".nav-link");
    if (!link) return;
    e.preventDefault();
    scrollToSection(link.dataset.nav);
  });

  // Also apply smooth glide to in-page hero buttons (#projects, #about)
  document.querySelectorAll('.hero-actions a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener("click", (e) => {
      const id = anchor.getAttribute("href")?.slice(1);
      if (!id) return;
      e.preventDefault();
      scrollToSection(id);
    });
  });

  // Update active nav item on scroll (rAF-throttled to avoid layout thrashing)
  const projectsEl = document.getElementById("projects");
  const aboutEl = document.getElementById("about");
  const journeyEl = document.getElementById("journey");
  let scrollTicking = false;

  window.addEventListener(
    "scroll",
    () => {
      if (scrollTicking) return;
      scrollTicking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY + 140;
        const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
        if (journeyEl && (y >= journeyEl.offsetTop || nearBottom)) {
          setActiveNav("journey");
        } else if (aboutEl && y >= aboutEl.offsetTop) {
          setActiveNav("about");
        } else if (projectsEl && y >= projectsEl.offsetTop) {
          setActiveNav("projects");
        } else {
          setActiveNav("top");
        }
        scrollTicking = false;
      });
    },
    { passive: true }
  );
}

/* ==========================================================================
   Interactive Tactical Grid: Hover Fade + Multi-Color Pixel Draw + Snake Game
   ========================================================================== */
function initHeroHoverGrid() {
  if (!heroGridCanvas) return;
  const ctx = heroGridCanvas.getContext("2d");
  if (!ctx) return;

  const CELL_SIZE = 32;
  const HOLD_MS = 160;
  const FADE_MS = 720;

  let cols = 0;
  let rows = 0;
  let offsetX = 0;
  let offsetY = 0;
  let canvasWidth = 0;
  let canvasHeight = 0;
  let isGridVisible = true;
  let rafId = null;

  // Hover & ambient line fade cells: "c,r" -> { c, r, activatedAt, intensity }
  const hoverCells = new Map();
  // Drawn persistent cells: "c,r" -> { c, r, color }
  const paintedCells = new Map();
  let selectedColor = "#454138";
  let isDrawing = false;
  let isErasing = false;
  let lastHoverKey = null;

  // Ambient random vertical/horizontal moving lines (active in "idle" mode)
  let ambientLines = [];
  let lastAmbientSpawn = 0;

  // Mode: "idle" (auto vertical/horizontal lines + hover) | "fx" | "draw" | "snake"
  let mode = "idle";
  let activeFx = "xmas";
  let marqueeOffset = 0;
  let lastMarqueeStep = 0;
  let snowParticles = [];
  let snowPiles = new Map();
  let lastSnowSpawn = 0;
  let fireworks = [];
  let lastFireworkSpawn = 0;
  let rainDrops = [];
  let snake = [];
  let dir = { x: 1, y: 0 };
  let nextDir = { x: 1, y: 0 };
  let food = null;
  let score = 0;
  let bestScore = 0;
  let snakeGameOver = false;
  let lastSnakeStep = 0;
  const SNAKE_TICK_MS = 115;

  function resize() {
    const rect = heroGridCanvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvasWidth = rect.width;
    canvasHeight = rect.height;
    heroGridCanvas.width = Math.max(1, Math.floor(rect.width * dpr));
    heroGridCanvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    cols = Math.max(8, Math.floor(rect.width / CELL_SIZE));
    rows = Math.max(8, Math.floor(rect.height / CELL_SIZE));
    offsetX = (rect.width - cols * CELL_SIZE) / 2;
    offsetY = (rect.height - rows * CELL_SIZE) / 2;

    if (mode === "snake" && !snakeGameOver) {
      if (!food || food.x >= cols || food.y >= rows) spawnFood();
    }
    if (mode === "fx") {
      initFxScene(activeFx);
    }
  }

  /* ---------- Pixel Bitmap Font (5px tall) & FX Animation Engine ---------- */
  const PIXEL_FONT = {
    A: [".##.", "#..#", "####", "#..#", "#..#"],
    B: ["###.", "#..#", "###.", "#..#", "###."],
    C: [".###", "#...", "#...", "#...", ".###"],
    D: ["###.", "#..#", "#..#", "#..#", "###."],
    E: ["####", "#...", "###.", "#...", "####"],
    F: ["####", "#...", "###.", "#...", "#..."],
    G: [".###", "#...", "#.##", "#..#", ".###"],
    H: ["#..#", "#..#", "####", "#..#", "#..#"],
    I: ["###", ".#.", ".#.", ".#.", "###"],
    J: ["..##", "...#", "...#", "#..#", ".##."],
    K: ["#..#", "#.#.", "##..", "#.#.", "#..#"],
    L: ["#...", "#...", "#...", "#...", "####"],
    M: ["#...#", "##.##", "#.#.#", "#...#", "#...#"],
    N: ["#..#", "##.#", "#.##", "#..#", "#..#"],
    O: [".##.", "#..#", "#..#", "#..#", ".##."],
    P: ["###.", "#..#", "###.", "#...", "#..."],
    Q: [".##.", "#..#", "#..#", "#.##", ".###"],
    R: ["###.", "#..#", "###.", "#.#.", "#..#"],
    S: [".###", "#...", ".##.", "...#", "###."],
    T: ["#####", "..#..", "..#..", "..#..", "..#.."],
    U: ["#..#", "#..#", "#..#", "#..#", ".##."],
    V: ["#...#", "#...#", "#...#", ".#.#.", "..#.."],
    W: ["#...#", "#...#", "#.#.#", "##.##", "#...#"],
    X: ["#..#", "#..#", ".##.", "#..#", "#..#"],
    Y: ["#...#", ".#.#.", "..#..", "..#..", "..#.."],
    Z: ["####", "..#.", ".#..", "#...", "####"],
    0: [".##.", "#..#", "#..#", "#..#", ".##."],
    1: [".#.", "##.", ".#.", ".#.", "###"],
    2: ["###.", "...#", ".##.", "#...", "####"],
    3: ["###.", "...#", ".##.", "...#", "###."],
    4: ["#..#", "#..#", "####", "...#", "...#"],
    5: ["####", "#...", "###.", "...#", "###."],
    6: [".###", "#...", "###.", "#..#", ".##."],
    7: ["####", "...#", "..#.", ".#..", ".#.."],
    8: [".##.", "#..#", ".##.", "#..#", ".##."],
    9: [".##.", "#..#", ".###", "...#", "###."],
    "!": ["#", "#", "#", ".", "#"],
    "★": ["..#..", "#####", ".###.", ".#.#.", "#...#"],
    " ": ["..", "..", "..", "..", ".."],
  };

  function buildMarqueePixels(segments) {
    const pixels = [];
    let cursorX = 0;
    for (const seg of segments) {
      const upper = seg.text.toUpperCase();
      for (const ch of upper) {
        const glyph = PIXEL_FONT[ch] || PIXEL_FONT[" "];
        const w = glyph[0].length;
        for (let r = 0; r < glyph.length; r++) {
          for (let c = 0; c < w; c++) {
            if (glyph[r][c] === "#") {
              pixels.push({
                x: cursorX + c,
                y: r,
                lightColor: seg.lightColor,
                darkColor: seg.darkColor,
              });
            }
          }
        }
        cursorX += w + 1;
      }
    }
    return { width: cursorX, pixels };
  }

  const XMAS_MARQUEE = buildMarqueePixels([
    { text: "★ ", lightColor: "#c99a2e", darkColor: "#f2c64d" },
    { text: "MERRY ", lightColor: "#b94e3a", darkColor: "#e66b55" },
    { text: "CHRISTMAS ", lightColor: "#3c7a54", darkColor: "#5bc784" },
    { text: "★   ", lightColor: "#c99a2e", darkColor: "#f2c64d" },
  ]);

  const NEWYEAR_MARQUEE = buildMarqueePixels([
    { text: "★ ", lightColor: "#c99a2e", darkColor: "#f2c64d" },
    { text: "HAPPY ", lightColor: "#b94e3a", darkColor: "#e66b55" },
    { text: "NEW YEAR ", lightColor: "#c99a2e", darkColor: "#f2c64d" },
    { text: "★   ", lightColor: "#4a6fa5", darkColor: "#6fa3e8" },
  ]);

  function initFxScene(fxId) {
    activeFx = fxId;
    marqueeOffset = -cols;
    lastMarqueeStep = performance.now();
    snowParticles = [];
    snowPiles.clear();
    fireworks = [];
    rainDrops = [];

    if (fxId === "xmas") {
      // Pre-populate snow particles across the grid so it starts rich immediately
      const initialCount = Math.max(18, Math.floor((cols * rows) / 14));
      const now = performance.now();
      for (let i = 0; i < initialCount; i++) {
        snowParticles.push({
          x: Math.floor(Math.random() * cols),
          y: Math.floor(Math.random() * rows),
          speedMs: 170 + Math.random() * 220,
          lastStep: now - Math.random() * 200,
          alpha: 0.45 + Math.random() * 0.52,
          driftChance: 0.28,
        });
      }
    } else if (fxId === "rain") {
      const now = performance.now();
      for (let c = 0; c < cols; c++) {
        rainDrops.push({
          y: Math.floor(Math.random() * rows) - rows,
          speedMs: 65 + Math.random() * 95,
          lastStep: now - Math.random() * 120,
          tailLen: 4 + Math.floor(Math.random() * 6),
        });
      }
    }
  }

  function renderMarquee(marqueeData, now, dark, stepMs = 145) {
    if (now - lastMarqueeStep >= stepMs) {
      marqueeOffset += 1;
      if (marqueeOffset > marqueeData.width + 2) {
        marqueeOffset = -cols;
      }
      lastMarqueeStep = now;
    }

    const baseRow = Math.max(1, Math.floor((rows - 5) / 2));
    for (const px of marqueeData.pixels) {
      const gx = px.x - marqueeOffset;
      const gy = baseRow + px.y;
      if (gx < 0 || gx >= cols || gy < 0 || gy >= rows) continue;
      ctx.fillStyle = dark ? px.darkColor : px.lightColor;
      ctx.fillRect(offsetX + gx * CELL_SIZE, offsetY + gy * CELL_SIZE, CELL_SIZE, CELL_SIZE);
    }
  }

  function renderXmasFx(now, dark) {
    const maxSnow = Math.max(24, Math.floor((cols * rows) / 11));
    if (snowParticles.length < maxSnow && now - lastSnowSpawn > 130) {
      snowParticles.push({
        x: Math.floor(Math.random() * cols),
        y: 0,
        speedMs: 165 + Math.random() * 235,
        lastStep: now,
        alpha: 0.48 + Math.random() * 0.5,
        driftChance: 0.3,
      });
      lastSnowSpawn = now;
    }

    // Subtle twinkling stars in upper rows
    for (let c = 1; c < cols; c += 5) {
      const r = (c * 7) % Math.max(2, Math.floor(rows * 0.32));
      const twinkle = Math.sin(now * 0.004 + c * 1.7);
      if (twinkle > 0.55) {
        const a = (twinkle - 0.55) * 1.4;
        ctx.fillStyle = dark
          ? `rgba(242, 198, 77, ${a.toFixed(2)})`
          : `rgba(201, 154, 46, ${(a * 0.75).toFixed(2)})`;
        ctx.fillRect(offsetX + c * CELL_SIZE, offsetY + r * CELL_SIZE, CELL_SIZE, CELL_SIZE);
      }
    }

    // Settled snow drift at the bottom row (melts gently)
    for (const [key, expiresAt] of snowPiles) {
      const remain = expiresAt - now;
      if (remain <= 0) {
        snowPiles.delete(key);
        continue;
      }
      const [sc, sr] = key.split(",").map(Number);
      const fade = Math.min(1, remain / 700) * (dark ? 0.62 : 0.78);
      ctx.fillStyle = dark
        ? `rgba(244, 240, 228, ${fade.toFixed(2)})`
        : `rgba(255, 253, 248, ${fade.toFixed(2)})`;
      ctx.fillRect(offsetX + sc * CELL_SIZE, offsetY + sr * CELL_SIZE, CELL_SIZE, CELL_SIZE);
    }

    // Update & render falling snow pixels
    for (let i = snowParticles.length - 1; i >= 0; i--) {
      const p = snowParticles[i];
      if (now - p.lastStep >= p.speedMs) {
        p.y += 1;
        if (Math.random() < p.driftChance) {
          p.x = (p.x + (Math.random() < 0.5 ? -1 : 1) + cols) % cols;
        }
        p.lastStep = now;
      }
      if (p.y >= rows) {
        snowPiles.set(`${p.x},${rows - 1}`, now + 1800 + Math.random() * 1400);
        snowParticles.splice(i, 1);
        continue;
      }
      ctx.fillStyle = dark
        ? `rgba(246, 243, 234, ${p.alpha.toFixed(2)})`
        : `rgba(255, 253, 248, ${(p.alpha * 0.92).toFixed(2)})`;
      ctx.fillRect(offsetX + p.x * CELL_SIZE, offsetY + p.y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
    }

    // Render crisp scrolling "★ MERRY CHRISTMAS ★" on top
    renderMarquee(XMAS_MARQUEE, now, dark, 145);
  }

  function renderNewYearFx(now, dark) {
    const fwPalette = dark
      ? ["#e66b55", "#f2c64d", "#6fa3e8", "#5bc784", "#f0ead8"]
      : ["#b94e3a", "#c99a2e", "#4a6fa5", "#3c7a54", "#454138"];

    if (fireworks.length < 3 && now - lastFireworkSpawn > 720) {
      const color = fwPalette[Math.floor(Math.random() * fwPalette.length)];
      fireworks.push({
        phase: "rocket",
        x: 2 + Math.floor(Math.random() * Math.max(1, cols - 4)),
        y: rows - 1,
        targetY: 2 + Math.floor(Math.random() * Math.max(2, Math.floor(rows * 0.45))),
        color,
        lastStep: now,
        sparks: [],
      });
      lastFireworkSpawn = now;
    }

    for (let i = fireworks.length - 1; i >= 0; i--) {
      const fw = fireworks[i];
      if (fw.phase === "rocket") {
        if (now - fw.lastStep >= 55) {
          fw.y -= 1;
          fw.lastStep = now;
          if (fw.y <= fw.targetY) {
            fw.phase = "burst";
            fw.burstAt = now;
            const dirs = [
              [1, 0], [-1, 0], [0, 1], [0, -1],
              [1, 1], [-1, 1], [1, -1], [-1, -1],
              [2, 1], [-2, 1], [2, -1], [-2, -1],
            ];
            fw.sparks = dirs.map(([vx, vy]) => ({
              x: fw.x,
              y: fw.y,
              vx: vx * 0.55,
              vy: vy * 0.55,
            }));
          }
        }
        ctx.fillStyle = fw.color;
        ctx.fillRect(offsetX + fw.x * CELL_SIZE, offsetY + fw.y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
        if (fw.y + 1 < rows) {
          ctx.globalAlpha = 0.4;
          ctx.fillRect(offsetX + fw.x * CELL_SIZE, offsetY + (fw.y + 1) * CELL_SIZE, CELL_SIZE, CELL_SIZE);
          ctx.globalAlpha = 1;
        }
      } else {
        const elapsed = now - fw.burstAt;
        const duration = 920;
        if (elapsed >= duration) {
          fireworks.splice(i, 1);
          continue;
        }
        const progress = elapsed / duration;
        const alpha = Math.pow(1 - progress, 1.4);
        ctx.fillStyle = fw.color;
        ctx.globalAlpha = alpha;
        for (const sp of fw.sparks) {
          const sx = Math.round(sp.x + sp.vx * progress * 6);
          const sy = Math.round(sp.y + sp.vy * progress * 6 + progress * progress * 1.4);
          if (sx >= 0 && sx < cols && sy >= 0 && sy < rows) {
            ctx.fillRect(offsetX + sx * CELL_SIZE, offsetY + sy * CELL_SIZE, CELL_SIZE, CELL_SIZE);
          }
        }
        ctx.globalAlpha = 1;
      }
    }

    renderMarquee(NEWYEAR_MARQUEE, now, dark, 145);
  }

  function renderRainFx(now, dark) {
    for (let c = 0; c < cols; c++) {
      const drop = rainDrops[c];
      if (!drop) continue;
      if (now - drop.lastStep >= drop.speedMs) {
        drop.y += 1;
        if (drop.y - drop.tailLen > rows) {
          drop.y = -Math.floor(Math.random() * 6);
          drop.speedMs = 65 + Math.random() * 95;
          drop.tailLen = 4 + Math.floor(Math.random() * 6);
        }
        drop.lastStep = now;
      }

      for (let tIdx = 0; tIdx <= drop.tailLen; tIdx++) {
        const r = drop.y - tIdx;
        if (r < 0 || r >= rows) continue;
        const strength = 1 - tIdx / (drop.tailLen + 1);
        if (tIdx === 0) {
          ctx.fillStyle = dark ? "#d8f5df" : "#2d5c40";
        } else {
          ctx.fillStyle = dark
            ? `rgba(91, 199, 132, ${(strength * 0.78).toFixed(2)})`
            : `rgba(60, 122, 84, ${(strength * 0.72).toFixed(2)})`;
        }
        ctx.fillRect(offsetX + c * CELL_SIZE, offsetY + r * CELL_SIZE, CELL_SIZE, CELL_SIZE);
      }
    }
  }

  function renderWaveFx(now, dark) {
    const time = now * 0.0026;
    const mid = (rows - 1) / 2;
    const amp = Math.max(2, rows * 0.34);

    for (let c = 0; c < cols; c++) {
      const y1 = Math.round(mid + Math.sin(c * 0.36 + time) * amp);
      const y2 = Math.round(mid + Math.cos(c * 0.25 - time * 1.25) * (amp * 0.72));
      const barTop = Math.min(y1, y2);
      const barBot = Math.max(y1, y2);

      for (let r = barTop; r <= barBot; r++) {
        if (r < 0 || r >= rows) continue;
        const isEdge = r === y1 || r === y2;
        if (isEdge) {
          ctx.fillStyle = r === y1
            ? (dark ? "#e66b55" : "#b94e3a")
            : (dark ? "#6fa3e8" : "#4a6fa5");
        } else {
          ctx.fillStyle = dark
            ? "rgba(220, 214, 194, 0.22)"
            : "rgba(69, 65, 56, 0.18)";
        }
        ctx.fillRect(offsetX + c * CELL_SIZE, offsetY + r * CELL_SIZE, CELL_SIZE, CELL_SIZE);
      }
    }
  }

  resize();
  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 120);
  });

  function getCellFromPointer(e) {
    const rect = heroGridCanvas.getBoundingClientRect();
    const x = e.clientX - rect.left - offsetX;
    const y = e.clientY - rect.top - offsetY;
    const c = Math.floor(x / CELL_SIZE);
    const r = Math.floor(y / CELL_SIZE);
    return { c, r };
  }

  function paintCell(c, r, forceErase = false) {
    if (c < 0 || r < 0 || c >= cols || r >= rows) return;
    const key = `${c},${r}`;
    if (forceErase || selectedColor === "eraser") {
      paintedCells.delete(key);
    } else {
      paintedCells.set(key, { c, r, color: selectedColor });
    }
  }

  // Palette color selection
  if (gridPaletteEl) {
    gridPaletteEl.addEventListener("click", (e) => {
      const swatch = e.target.closest("[data-color]");
      if (!swatch) return;
      selectedColor = swatch.dataset.color;
      gridPaletteEl
        .querySelectorAll(".palette-swatch")
        .forEach((btn) => btn.classList.toggle("is-active", btn === swatch));
    });
  }

  if (clearDrawBtn) {
    clearDrawBtn.addEventListener("click", () => {
      paintedCells.clear();
    });
  }

  // FX preset selection
  if (gridFxBarEl) {
    gridFxBarEl.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-fx]");
      if (!chip) return;
      const fxId = chip.dataset.fx;
      initFxScene(fxId);
      gridFxBarEl
        .querySelectorAll(".fx-chip-btn")
        .forEach((btn) => btn.classList.toggle("is-active", btn === chip));
      if (gridModeLabel) {
        gridModeLabel.textContent = `${t("grid.modeFx")} // ${fxId.toUpperCase()}`;
      }
    });
  }

  function enterIdleMode() {
    mode = "idle";
    snakeGameOver = false;
    if (snakeOverlayEl) snakeOverlayEl.hidden = true;
    if (gridModeLabel) gridModeLabel.textContent = t("grid.modeIdle");
    if (gridHintLabel) gridHintLabel.textContent = t("grid.hintIdle");
    if (gridPaletteEl) gridPaletteEl.hidden = true;
    if (gridFxBarEl) gridFxBarEl.hidden = true;
    if (clearDrawBtn) clearDrawBtn.hidden = true;
    if (toggleFxBtn) {
      toggleFxBtn.textContent = t("grid.btnFx");
      toggleFxBtn.classList.remove("is-active");
    }
    if (toggleDrawBtn) {
      toggleDrawBtn.textContent = t("grid.btnDraw");
      toggleDrawBtn.classList.remove("is-active");
    }
    if (toggleSnakeBtn) {
      toggleSnakeBtn.textContent = t("grid.btnSnake");
      toggleSnakeBtn.classList.remove("is-active");
    }
    if (gridCoordLabel) gridCoordLabel.textContent = `${t("grid.cellPrefix")}: [--, --]`;
  }

  function enterFxMode() {
    mode = "fx";
    snakeGameOver = false;
    ambientLines = [];
    hoverCells.clear();
    initFxScene(activeFx);
    if (snakeOverlayEl) snakeOverlayEl.hidden = true;
    if (gridModeLabel) gridModeLabel.textContent = `${t("grid.modeFx")} // ${activeFx.toUpperCase()}`;
    if (gridHintLabel) gridHintLabel.textContent = t("grid.hintFx");
    if (gridPaletteEl) gridPaletteEl.hidden = true;
    if (gridFxBarEl) gridFxBarEl.hidden = false;
    if (clearDrawBtn) clearDrawBtn.hidden = true;
    if (toggleFxBtn) {
      toggleFxBtn.textContent = t("grid.btnStopFx");
      toggleFxBtn.classList.add("is-active");
    }
    if (toggleDrawBtn) {
      toggleDrawBtn.textContent = t("grid.btnDraw");
      toggleDrawBtn.classList.remove("is-active");
    }
    if (toggleSnakeBtn) {
      toggleSnakeBtn.textContent = t("grid.btnSnake");
      toggleSnakeBtn.classList.remove("is-active");
    }
    if (gridCoordLabel) gridCoordLabel.textContent = `${t("grid.cellPrefix")}: [--, --]`;
  }

  function enterDrawMode() {
    mode = "draw";
    snakeGameOver = false;
    ambientLines = [];
    hoverCells.clear();
    if (snakeOverlayEl) snakeOverlayEl.hidden = true;
    if (gridModeLabel) gridModeLabel.textContent = t("grid.modeDraw");
    if (gridHintLabel) gridHintLabel.textContent = t("grid.hintDraw");
    if (gridPaletteEl) gridPaletteEl.hidden = false;
    if (gridFxBarEl) gridFxBarEl.hidden = true;
    if (clearDrawBtn) clearDrawBtn.hidden = false;
    if (toggleFxBtn) {
      toggleFxBtn.textContent = t("grid.btnFx");
      toggleFxBtn.classList.remove("is-active");
    }
    if (toggleDrawBtn) {
      toggleDrawBtn.textContent = t("grid.btnStopDraw");
      toggleDrawBtn.classList.add("is-active");
    }
    if (toggleSnakeBtn) {
      toggleSnakeBtn.textContent = t("grid.btnSnake");
      toggleSnakeBtn.classList.remove("is-active");
    }
    if (gridCoordLabel) gridCoordLabel.textContent = `${t("grid.cellPrefix")}: [--, --]`;
  }

  refreshGridLabels = () => {
    if (mode === "idle") {
      if (gridModeLabel) gridModeLabel.textContent = t("grid.modeIdle");
      if (gridHintLabel) gridHintLabel.textContent = t("grid.hintIdle");
      if (toggleFxBtn) toggleFxBtn.textContent = t("grid.btnFx");
      if (toggleDrawBtn) toggleDrawBtn.textContent = t("grid.btnDraw");
      if (toggleSnakeBtn) toggleSnakeBtn.textContent = t("grid.btnSnake");
      if (gridCoordLabel) gridCoordLabel.textContent = `${t("grid.cellPrefix")}: [--, --]`;
    } else if (mode === "fx") {
      if (gridModeLabel) gridModeLabel.textContent = `${t("grid.modeFx")} // ${activeFx.toUpperCase()}`;
      if (gridHintLabel) gridHintLabel.textContent = t("grid.hintFx");
      if (toggleFxBtn) toggleFxBtn.textContent = t("grid.btnStopFx");
      if (toggleDrawBtn) toggleDrawBtn.textContent = t("grid.btnDraw");
      if (toggleSnakeBtn) toggleSnakeBtn.textContent = t("grid.btnSnake");
      if (gridCoordLabel) gridCoordLabel.textContent = `${t("grid.cellPrefix")}: [--, --]`;
    } else if (mode === "draw") {
      if (gridModeLabel) gridModeLabel.textContent = t("grid.modeDraw");
      if (gridHintLabel) gridHintLabel.textContent = t("grid.hintDraw");
      if (toggleFxBtn) toggleFxBtn.textContent = t("grid.btnFx");
      if (toggleDrawBtn) toggleDrawBtn.textContent = t("grid.btnStopDraw");
      if (toggleSnakeBtn) toggleSnakeBtn.textContent = t("grid.btnSnake");
      if (gridCoordLabel) gridCoordLabel.textContent = `${t("grid.cellPrefix")}: [--, --]`;
    } else if (mode === "snake") {
      if (gridModeLabel) gridModeLabel.textContent = t("grid.modeSnake");
      if (gridHintLabel) gridHintLabel.textContent = t("grid.hintSnake");
      if (toggleFxBtn) toggleFxBtn.textContent = t("grid.btnFx");
      if (toggleDrawBtn) toggleDrawBtn.textContent = t("grid.btnDraw");
      if (toggleSnakeBtn) toggleSnakeBtn.textContent = t("grid.btnExitSnake");
      updateSnakeScoreHUD();
    }
  };

  if (toggleFxBtn) {
    toggleFxBtn.addEventListener("click", () => {
      if (mode === "fx") enterIdleMode();
      else enterFxMode();
    });
  }

  if (toggleDrawBtn) {
    toggleDrawBtn.addEventListener("click", () => {
      if (mode === "draw") enterIdleMode();
      else enterDrawMode();
    });
  }

  // Prevent right-click menu on canvas in draw mode so right-click can erase cells
  heroGridCanvas.addEventListener("contextmenu", (e) => {
    if (mode === "draw") e.preventDefault();
  });

  // Pointer Events (Hover in idle/draw + Click/Drag Draw or Erase in draw mode)
  heroGridCanvas.addEventListener("pointerdown", (e) => {
    if (mode !== "draw") return;
    isDrawing = true;
    heroGridCanvas.setPointerCapture(e.pointerId);
    const { c, r } = getCellFromPointer(e);
    const existing = paintedCells.get(`${c},${r}`);
    const isSameColorToggle =
      selectedColor !== "eraser" && existing && existing.color === selectedColor;
    isErasing = e.button === 2 || selectedColor === "eraser" || isSameColorToggle;
    paintCell(c, r, isErasing);
  });

  heroGridCanvas.addEventListener("pointermove", (e) => {
    if (mode === "snake") return;
    const { c, r } = getCellFromPointer(e);
    if (c < 0 || r < 0 || c >= cols || r >= rows) return;

    if (mode === "draw" && isDrawing) {
      paintCell(c, r, isErasing);
    }

    const key = `${c},${r}`;
    if (key !== lastHoverKey) {
      if (mode === "idle") {
        hoverCells.set(key, { c, r, activatedAt: performance.now(), intensity: 1 });
      }
      lastHoverKey = key;
      if (gridCoordLabel) {
        const cx = String(c + 1).padStart(2, "0");
        const cy = String(r + 1).padStart(2, "0");
        gridCoordLabel.textContent = `${t("grid.cellPrefix")}: [${cx}, ${cy}]`;
      }
    }
  });

  const stopDrawing = () => {
    isDrawing = false;
    isErasing = false;
  };
  heroGridCanvas.addEventListener("pointerup", stopDrawing);
  heroGridCanvas.addEventListener("pointercancel", stopDrawing);
  heroGridCanvas.addEventListener("pointerleave", () => {
    isDrawing = false;
    isErasing = false;
    lastHoverKey = null;
    if (mode !== "snake" && gridCoordLabel) {
      gridCoordLabel.textContent = `${t("grid.cellPrefix")}: [--, --]`;
    }
  });

  /* ---------- Ambient Random Vertical & Horizontal Lines ---------- */
  function spawnAmbientLine(now) {
    if (cols < 2 || rows < 2) return;
    const isHorizontal = Math.random() < 0.5;
    const forward = Math.random() < 0.5;
    const stepMs = 45 + Math.random() * 45;

    if (isHorizontal) {
      ambientLines.push({
        x: forward ? 0 : cols - 1,
        y: Math.floor(Math.random() * rows),
        dx: forward ? 1 : -1,
        dy: 0,
        stepMs,
        lastStep: now,
      });
    } else {
      ambientLines.push({
        x: Math.floor(Math.random() * cols),
        y: forward ? 0 : rows - 1,
        dx: 0,
        dy: forward ? 1 : -1,
        stepMs,
        lastStep: now,
      });
    }
  }

  function updateAmbientLines(now) {
    if (ambientLines.length < 4 && now - lastAmbientSpawn > 520) {
      spawnAmbientLine(now);
      lastAmbientSpawn = now;
    }

    ambientLines = ambientLines.filter((line) => {
      if (now - line.lastStep >= line.stepMs) {
        hoverCells.set(`${line.x},${line.y}`, {
          c: line.x,
          r: line.y,
          activatedAt: now,
          intensity: 0.62,
        });
        line.x += line.dx;
        line.y += line.dy;
        line.lastStep = now;
      }
      return line.x >= 0 && line.x < cols && line.y >= 0 && line.y < rows;
    });
  }

  /* ---------- Snake Game Logic ---------- */
  function spawnFood() {
    const occupied = new Set(snake.map((s) => `${s.x},${s.y}`));
    const empty = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (!occupied.has(`${x},${y}`)) empty.push({ x, y });
      }
    }
    if (empty.length === 0) {
      food = null;
      return;
    }
    food = empty[Math.floor(Math.random() * empty.length)];
  }

  function updateSnakeScoreHUD() {
    if (!gridCoordLabel) return;
    const sc = String(score).padStart(2, "0");
    const bs = String(bestScore).padStart(2, "0");
    gridCoordLabel.textContent = `${t("grid.scoreLabel")}: ${sc} · ${t("grid.bestLabel")}: ${bs}`;
  }

  function startSnakeGame() {
    mode = "snake";
    snakeGameOver = false;
    ambientLines = [];
    hoverCells.clear();
    score = 0;
    const startX = Math.floor(cols / 2);
    const startY = Math.floor(rows / 2);
    snake = [
      { x: startX, y: startY },
      { x: startX - 1, y: startY },
      { x: startX - 2, y: startY },
    ];
    dir = { x: 1, y: 0 };
    nextDir = { x: 1, y: 0 };
    spawnFood();
    lastSnakeStep = performance.now();

    if (snakeOverlayEl) snakeOverlayEl.hidden = true;
    if (gridModeLabel) gridModeLabel.textContent = t("grid.modeSnake");
    if (gridHintLabel) gridHintLabel.textContent = t("grid.hintSnake");
    if (gridPaletteEl) gridPaletteEl.hidden = true;
    if (gridFxBarEl) gridFxBarEl.hidden = true;
    if (clearDrawBtn) clearDrawBtn.hidden = true;
    if (toggleFxBtn) {
      toggleFxBtn.textContent = t("grid.btnFx");
      toggleFxBtn.classList.remove("is-active");
    }
    if (toggleDrawBtn) {
      toggleDrawBtn.textContent = t("grid.btnDraw");
      toggleDrawBtn.classList.remove("is-active");
    }
    if (toggleSnakeBtn) {
      toggleSnakeBtn.textContent = t("grid.btnExitSnake");
      toggleSnakeBtn.classList.add("is-active");
    }
    updateSnakeScoreHUD();
  }

  function stepSnake() {
    dir = nextDir;
    const head = snake[0];
    // Wrap around opposite edge when reaching boundary
    const newHead = {
      x: (head.x + dir.x + cols) % cols,
      y: (head.y + dir.y + rows) % rows,
    };

    // Self collision only
    if (snake.some((seg) => seg.x === newHead.x && seg.y === newHead.y)) {
      triggerSnakeGameOver();
      return;
    }

    snake.unshift(newHead);

    if (food && newHead.x === food.x && newHead.y === food.y) {
      score += 1;
      if (score > bestScore) bestScore = score;
      updateSnakeScoreHUD();
      spawnFood();
    } else {
      snake.pop();
    }
  }

  function triggerSnakeGameOver() {
    snakeGameOver = true;
    if (snakeFinalScoreEl) {
      snakeFinalScoreEl.textContent = `${t("grid.scoreLabel")}: ${String(score).padStart(2, "0")} · ${t("grid.bestLabel")}: ${String(bestScore).padStart(2, "0")}`;
    }
    if (snakeOverlayEl) snakeOverlayEl.hidden = false;
  }

  if (toggleSnakeBtn) {
    toggleSnakeBtn.addEventListener("click", () => {
      if (mode === "snake") enterIdleMode();
      else startSnakeGame();
    });
  }
  if (snakeRestartBtn) snakeRestartBtn.addEventListener("click", startSnakeGame);
  if (snakeExitBtn) snakeExitBtn.addEventListener("click", enterIdleMode);

  // Keyboard controls for Snake
  window.addEventListener("keydown", (e) => {
    if (mode !== "snake") return;

    const key = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
      e.preventDefault();
    }

    if (snakeGameOver && (key === "enter" || key === " ")) {
      startSnakeGame();
      return;
    }

    if ((key === "arrowup" || key === "w") && dir.y !== 1) nextDir = { x: 0, y: -1 };
    else if ((key === "arrowdown" || key === "s") && dir.y !== -1) nextDir = { x: 0, y: 1 };
    else if ((key === "arrowleft" || key === "a") && dir.x !== 1) nextDir = { x: -1, y: 0 };
    else if ((key === "arrowright" || key === "d") && dir.x !== -1) nextDir = { x: 1, y: 0 };
  });

  /* ---------- Internal Grid Lines Only (No Outer Frame Border) ---------- */
  function drawInnerGridLines(dark) {
    ctx.strokeStyle = dark ? "#38342c" : "#c6bfa8";
    ctx.lineWidth = 1;
    ctx.beginPath();

    const topY = offsetY;
    const bottomY = offsetY + rows * CELL_SIZE;
    for (let c = 1; c < cols; c++) {
      const x = Math.round(offsetX + c * CELL_SIZE) + 0.5;
      ctx.moveTo(x, topY);
      ctx.lineTo(x, bottomY);
    }

    const leftX = offsetX;
    const rightX = offsetX + cols * CELL_SIZE;
    for (let r = 1; r < rows; r++) {
      const y = Math.round(offsetY + r * CELL_SIZE) + 0.5;
      ctx.moveTo(leftX, y);
      ctx.lineTo(rightX, y);
    }

    ctx.stroke();
  }

  /* ---------- Render Loop (Sparse rendering + auto-pause when offscreen/hidden) ---------- */
  function draw(now) {
    if (!isGridVisible || document.hidden) {
      rafId = null;
      return;
    }

    const w = canvasWidth;
    const h = canvasHeight;
    const dark = isDarkTheme();

    // Fill matches exact page background (Sand in Day, Charcoal in Night)
    ctx.fillStyle = dark ? "#23211c" : "#d5cfb9";
    ctx.fillRect(0, 0, w, h);

    const baseR = dark ? 35 : 213;
    const baseG = dark ? 33 : 207;
    const baseB = dark ? 28 : 185;
    const hoverR = dark ? 220 : 69;
    const hoverG = dark ? 214 : 65;
    const hoverB = dark ? 194 : 56;

    if (mode === "idle") {
      updateAmbientLines(now);
    }

    if (mode === "snake") {
      if (!snakeGameOver && now - lastSnakeStep >= SNAKE_TICK_MS) {
        stepSnake();
        lastSnakeStep = now;
      }

      // Draw Food (pulsing YoRHa coral)
      if (food) {
        const fx = offsetX + food.x * CELL_SIZE + 1;
        const fy = offsetY + food.y * CELL_SIZE + 1;
        const pulse = 0.85 + Math.sin(now * 0.008) * 0.15;
        ctx.fillStyle = dark
          ? `rgba(217, 107, 82, ${pulse})`
          : `rgba(185, 78, 58, ${pulse})`;
        ctx.fillRect(fx, fy, CELL_SIZE - 2, CELL_SIZE - 2);
      }

      // Draw Snake
      snake.forEach((seg, idx) => {
        const sx = offsetX + seg.x * CELL_SIZE + 1;
        const sy = offsetY + seg.y * CELL_SIZE + 1;
        ctx.fillStyle = dark
          ? idx === 0
            ? "#f2ecda"
            : "#dcd6c2"
          : idx === 0
          ? "#25231d"
          : "#454138";
        ctx.fillRect(sx, sy, CELL_SIZE - 2, CELL_SIZE - 2);
        if (idx === 0) {
          ctx.fillStyle = dark ? "#23211c" : "#d5cfb9";
          ctx.fillRect(
            sx + (CELL_SIZE - 2) * 0.34,
            sy + (CELL_SIZE - 2) * 0.34,
            (CELL_SIZE - 2) * 0.32,
            (CELL_SIZE - 2) * 0.32
          );
        }
      });

      drawInnerGridLines(dark);
      rafId = requestAnimationFrame(draw);
      return;
    }

    // Sparse rendering: only iterate active hover/ambient cells and painted cells
    if (mode === "idle") {
      for (const [key, cell] of hoverCells) {
        const elapsed = now - cell.activatedAt;
        if (elapsed >= HOLD_MS + FADE_MS) {
          hoverCells.delete(key);
          continue;
        }
        let tVal = 1;
        if (elapsed > HOLD_MS) {
          const progress = (elapsed - HOLD_MS) / FADE_MS;
          tVal = Math.pow(1 - progress, 2);
        }
        tVal *= cell.intensity ?? 1;

        const cr = Math.round(baseR + (hoverR - baseR) * tVal);
        const cg = Math.round(baseG + (hoverG - baseG) * tVal);
        const cb = Math.round(baseB + (hoverB - baseB) * tVal);
        ctx.fillStyle = `rgb(${cr}, ${cg}, ${cb})`;
        ctx.fillRect(offsetX + cell.c * CELL_SIZE, offsetY + cell.r * CELL_SIZE, CELL_SIZE, CELL_SIZE);
      }
    } else if (mode === "fx") {
      if (activeFx === "xmas") renderXmasFx(now, dark);
      else if (activeFx === "newyear") renderNewYearFx(now, dark);
      else if (activeFx === "rain") renderRainFx(now, dark);
      else if (activeFx === "wave") renderWaveFx(now, dark);
    } else if (mode === "draw") {
      for (const cell of paintedCells.values()) {
        // Invert default charcoal swatch in dark mode so strokes remain visible
        ctx.fillStyle = dark && cell.color === "#454138" ? "#dcd6c2" : cell.color;
        ctx.fillRect(offsetX + cell.c * CELL_SIZE, offsetY + cell.r * CELL_SIZE, CELL_SIZE, CELL_SIZE);
      }
    }

    drawInnerGridLines(dark);
    rafId = requestAnimationFrame(draw);
  }

  function startGridLoop() {
    if (rafId === null && isGridVisible && !document.hidden) {
      rafId = requestAnimationFrame(draw);
    }
  }

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        isGridVisible = Boolean(entries[0]?.isIntersecting);
        if (isGridVisible) startGridLoop();
      },
      { threshold: 0.01 }
    );
    observer.observe(heroGridCanvas);
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) startGridLoop();
  });

  enterIdleMode();
  startGridLoop();
}

/* ==========================================================================
   Projects Tabs & 3-Column Grid
   ========================================================================== */
function getProjectCategories(project) {
  if (Array.isArray(project?.categories) && project.categories.length > 0) {
    return project.categories;
  }
  return project?.category ? [project.category] : ["3d-models"];
}

function getVisibleProjects() {
  return isAdminLoggedIn
    ? currentProjects
    : currentProjects.filter((p) => !p.hidden);
}

function getTabCount(tabId) {
  const visible = getVisibleProjects();
  if (tabId === "all") return visible.length;
  return visible.filter((p) => getProjectCategories(p).includes(tabId)).length;
}

function getTabLabel(tab) {
  if (tab.id === "all") return t("projects.tabAll");
  if (tab.id === "3d-models") return t("projects.tab3d");
  if (tab.id === "3d-renders") return t("projects.tab3dRender");
  if (tab.id === "2d-art") return t("projects.tab2d");
  if (tab.id === "game-projects") return t("projects.tabGame");
  return tab.label;
}

function buildDynamicTabsFromProjects() {
  const defaultMap = new Map(PROJECT_TABS.map((tItem) => [tItem.id, tItem]));
  const presentCatIds = new Set();

  for (const proj of getVisibleProjects()) {
    for (const catId of getProjectCategories(proj)) {
      if (catId && catId !== "all") presentCatIds.add(catId);
    }
  }

  // Always include "all" + every category actually present in projects
  const availableMap = new Map();
  availableMap.set("all", defaultMap.get("all") || { id: "all", label: "All" });

  // First add default categories that are used in projects (keeps clean canonical order)
  for (const tab of PROJECT_TABS) {
    if (tab.id !== "all" && presentCatIds.has(tab.id)) {
      availableMap.set(tab.id, tab);
    }
  }

  // Then add any custom categories created by the user in projects
  for (const catId of presentCatIds) {
    if (!availableMap.has(catId)) {
      availableMap.set(catId, { id: catId, label: catId });
    }
  }

  // Apply saved drag-and-drop tab order if present
  const ordered = [];
  if (Array.isArray(savedTabOrderIds) && savedTabOrderIds.length > 0) {
    for (const id of savedTabOrderIds) {
      if (availableMap.has(id)) {
        ordered.push(availableMap.get(id));
        availableMap.delete(id);
      }
    }
  }
  for (const remaining of availableMap.values()) {
    ordered.push(remaining);
  }

  currentTabs = ordered;
  if (!currentTabs.some((tItem) => tItem.id === activeTab)) {
    activeTab = currentTabs[0]?.id || "all";
  }
}

function renderTabs() {
  buildDynamicTabsFromProjects();
  projectTabsEl.innerHTML = currentTabs
    .map(
      (tab) => `
        <button
          type="button"
          role="tab"
          aria-selected="${activeTab === tab.id}"
          class="tab-btn ${activeTab === tab.id ? "is-active" : ""}"
          data-tab-id="${escapeHtml(tab.id)}"
          draggable="${isAdminLoggedIn ? "true" : "false"}"
          title="${isAdminLoggedIn ? "Kéo thả để đổi vị trí tab" : ""}"
        >
          <span class="tab-btn-left">
            ${isAdminLoggedIn ? '<span class="tab-drag-grip" aria-hidden="true">⋮⋮</span>' : ""}
            <span class="tab-square" aria-hidden="true"></span>
            <span>${escapeHtml(getTabLabel(tab))}</span>
          </span>
          <span class="tab-count">${String(getTabCount(tab.id)).padStart(2, "0")}</span>
        </button>
      `
    )
    .join("");
}

function renderProjects() {
  const visible = getVisibleProjects();
  const filtered =
    activeTab === "all"
      ? visible
      : visible.filter((p) => getProjectCategories(p).includes(activeTab));

  if (filtered.length === 0) {
    projectsGridEl.innerHTML = `<div class="form-hint-box" style="grid-column: 1 / -1; text-align: center; padding: 32px;">ARCHIVE // NO PROJECTS YET</div>`;
    return;
  }

  projectsGridEl.innerHTML = filtered
    .map((project, idx) => {
      const indexStr = String(idx + 1).padStart(2, "0");
      const isHiddenProj = Boolean(project.hidden);
      const catTagsHtml = getProjectCategories(project)
        .map((catId) => {
          const tabObj = PROJECT_TABS.find((tItem) => tItem.id === catId);
          const label = tabObj ? getTabLabel(tabObj) : catId;
          return `<span class="card-cat-tag"><span class="cat-tag-sq" aria-hidden="true"></span>${escapeHtml(label)}</span>`;
        })
        .join("");

      const safeCover = escapeHtml(sanitizeUrl(project.cover) || "./assets/images/project-mech.svg");
      const safeTitle = escapeHtml(project.title);
      const safeId = escapeHtml(project.id);
      const safeTag = escapeHtml(project.tag);

      return `
        <article
          class="project-card ${isHiddenProj ? "is-hidden-project" : ""}"
          data-project-id="${safeId}"
          draggable="${isAdminLoggedIn ? "true" : "false"}"
          tabindex="0"
          role="button"
          aria-label="Xem dự án ${safeTitle}"
          style="animation-delay: ${idx * 45}ms"
        >
          <div class="project-thumb-wrap">
            <img
              class="project-thumb-img"
              src="${safeCover}"
              alt="${safeTitle}"
              loading="lazy"
              decoding="async"
            />
            ${isHiddenProj ? '<span class="card-hidden-badge">⊘ HIDDEN</span>' : ""}
            <span class="card-arrow-btn" aria-hidden="true">↗</span>
            <div class="card-cat-tags">${catTagsHtml}</div>
          </div>
          <div class="card-meta-line">
            <div class="card-meta-top">
              <span class="card-title">${safeTitle}</span>
              <span class="card-index">${indexStr}</span>
            </div>
            <span class="card-tag">${safeTag}</span>
          </div>
          ${
            isAdminLoggedIn
              ? `<div class="card-admin-bar">
                  <span class="card-drag-hint" title="Kéo thả thẻ để đổi thứ tự">⋮⋮</span>
                  <button type="button" class="card-admin-btn" data-edit-project="${safeId}">${escapeHtml(t("projects.editBtn"))}</button>
                  <button type="button" class="card-admin-btn is-danger" data-delete-project="${safeId}">${escapeHtml(t("projects.deleteBtn"))}</button>
                </div>`
              : ""
          }
        </article>
      `;
    })
    .join("");
}

projectTabsEl.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-tab-id]");
  if (!btn) return;
  activeTab = btn.dataset.tabId;
  renderTabs();
  renderProjects();
});

// Drag & Drop Reordering of Category Filter Tabs (Admin only)
projectTabsEl.addEventListener("dragstart", (e) => {
  if (!isAdminLoggedIn) return;
  const btn = e.target.closest("[data-tab-id]");
  if (!btn) return;
  draggedTabId = btn.dataset.tabId;
  btn.classList.add("is-dragging");
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", draggedTabId);
  }
});

projectTabsEl.addEventListener("dragover", (e) => {
  if (!isAdminLoggedIn || !draggedTabId) return;
  const btn = e.target.closest("[data-tab-id]");
  if (!btn) return;
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = "move";

  projectTabsEl
    .querySelectorAll(".tab-btn.is-drag-over")
    .forEach((el) => {
      if (el !== btn) el.classList.remove("is-drag-over");
    });

  if (btn.dataset.tabId !== draggedTabId) {
    btn.classList.add("is-drag-over");
  }
});

projectTabsEl.addEventListener("dragleave", (e) => {
  const btn = e.target.closest("[data-tab-id]");
  if (btn && !btn.contains(e.relatedTarget)) {
    btn.classList.remove("is-drag-over");
  }
});

projectTabsEl.addEventListener("drop", async (e) => {
  if (!isAdminLoggedIn || !draggedTabId) return;
  const targetBtn = e.target.closest("[data-tab-id]");
  if (!targetBtn) return;
  e.preventDefault();

  const targetId = targetBtn.dataset.tabId;
  if (targetId === draggedTabId) return;

  const fromIdx = currentTabs.findIndex((tItem) => tItem.id === draggedTabId);
  const toIdx = currentTabs.findIndex((tItem) => tItem.id === targetId);
  if (fromIdx < 0 || toIdx < 0) return;

  const [moved] = currentTabs.splice(fromIdx, 1);
  currentTabs.splice(toIdx, 0, moved);
  draggedTabId = null;

  savedTabOrderIds = currentTabs.map((tItem) => tItem.id);
  renderTabs();
  await saveTabOrderToDB(savedTabOrderIds);
});

projectTabsEl.addEventListener("dragend", () => {
  draggedTabId = null;
  projectTabsEl
    .querySelectorAll(".tab-btn.is-dragging, .tab-btn.is-drag-over")
    .forEach((el) => el.classList.remove("is-dragging", "is-drag-over"));
});

projectsGridEl.addEventListener("click", async (e) => {
  const editBtn = e.target.closest("[data-edit-project]");
  if (editBtn) {
    e.stopPropagation();
    const proj = currentProjects.find((p) => p.id === editBtn.dataset.editProject);
    if (proj && adminController) adminController.openEditProject(proj);
    return;
  }

  const deleteBtn = e.target.closest("[data-delete-project]");
  if (deleteBtn) {
    e.stopPropagation();
    const id = deleteBtn.dataset.deleteProject;
    const proj = currentProjects.find((p) => p.id === id);
    if (proj && confirm(`Bạn có chắc muốn xóa dự án "${proj.title}" không?`)) {
      currentProjects = currentProjects
        .filter((p) => p.id !== id)
        .map((p) =>
          Array.isArray(p.relatedIds) && p.relatedIds.includes(id)
            ? { ...p, relatedIds: p.relatedIds.filter((rid) => rid !== id) }
            : p
        );
      await saveProjectsToDB(currentProjects);
      renderTabs();
      renderProjects();
    }
    return;
  }

  const card = e.target.closest("[data-project-id]");
  if (card) openProjectModal(card.dataset.projectId);
});

// Drag & Drop Reordering of Project Cards (Admin only)
projectsGridEl.addEventListener("dragstart", (e) => {
  if (!isAdminLoggedIn) return;
  if (e.target.closest("button")) {
    e.preventDefault();
    return;
  }
  const card = e.target.closest("[data-project-id]");
  if (!card) return;
  draggedProjectId = card.dataset.projectId;
  card.classList.add("is-dragging");
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", draggedProjectId);
  }
});

projectsGridEl.addEventListener("dragover", (e) => {
  if (!isAdminLoggedIn || !draggedProjectId) return;
  const card = e.target.closest("[data-project-id]");
  if (!card) return;
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = "move";

  projectsGridEl
    .querySelectorAll(".project-card.is-drag-over")
    .forEach((el) => {
      if (el !== card) el.classList.remove("is-drag-over");
    });

  if (card.dataset.projectId !== draggedProjectId) {
    card.classList.add("is-drag-over");
  }
});

projectsGridEl.addEventListener("dragleave", (e) => {
  const card = e.target.closest("[data-project-id]");
  if (card && !card.contains(e.relatedTarget)) {
    card.classList.remove("is-drag-over");
  }
});

projectsGridEl.addEventListener("drop", async (e) => {
  if (!isAdminLoggedIn || !draggedProjectId) return;
  const targetCard = e.target.closest("[data-project-id]");
  if (!targetCard) return;
  e.preventDefault();

  const targetId = targetCard.dataset.projectId;
  if (targetId === draggedProjectId) return;

  const fromIdx = currentProjects.findIndex((p) => p.id === draggedProjectId);
  const toIdx = currentProjects.findIndex((p) => p.id === targetId);
  if (fromIdx < 0 || toIdx < 0) return;

  const [moved] = currentProjects.splice(fromIdx, 1);
  currentProjects.splice(toIdx, 0, moved);
  draggedProjectId = null;

  await saveProjectsToDB(currentProjects);
  renderProjects();
});

projectsGridEl.addEventListener("dragend", () => {
  draggedProjectId = null;
  projectsGridEl
    .querySelectorAll(".project-card.is-dragging, .project-card.is-drag-over")
    .forEach((el) => el.classList.remove("is-dragging", "is-drag-over"));
});

projectsGridEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    const card = e.target.closest("[data-project-id]");
    if (card) {
      e.preventDefault();
      openProjectModal(card.dataset.projectId);
    }
  }
});

if (shuffleOrderBtn) {
  shuffleOrderBtn.addEventListener("click", () => {
    currentProjects = [...currentProjects].sort(() => Math.random() - 0.5);
    renderProjects();
  });
}

/* ==========================================================================
   Project Detail Modal (Images, MP4 Video & YouTube Support)
   ========================================================================== */
function openProjectModal(projectId) {
  const project = currentProjects.find((p) => p.id === projectId);
  if (!project) return;

  activeProject = project;
  activeMediaIndex = 0;

  const projCats = getProjectCategories(project);
  const enProj = currentLang === "en" ? EN_CONTENT_MAP.projects[project.id] : null;

  modalCategoryEl.textContent = projCats
    .map((catId) => {
      const tabObj = PROJECT_TABS.find((tItem) => tItem.id === catId);
      return tabObj ? getTabLabel(tabObj) : catId;
    })
    .join(" · ");
  modalTitleEl.textContent = project.title;
  modalSubtitleEl.textContent = enProj?.subtitle || project.subtitle;

  if (project.descriptionHtml && currentLang === "vi") {
    modalDescriptionEl.innerHTML = sanitizeRichHtml(project.descriptionHtml);
  } else if (enProj?.description) {
    modalDescriptionEl.innerHTML = enProj.description
      .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
      .join("");
  } else if (project.descriptionHtml) {
    modalDescriptionEl.innerHTML = sanitizeRichHtml(project.descriptionHtml);
  } else {
    modalDescriptionEl.innerHTML = (project.description || [])
      .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
      .join("");
  }

  modalSpecsEl.innerHTML = project.specs
    .map((spec) => {
      const label =
        currentLang === "en" && EN_CONTENT_MAP.specLabels[spec.label]
          ? EN_CONTENT_MAP.specLabels[spec.label]
          : spec.label;
      return `
        <div class="spec-row">
          <span class="spec-label">${escapeHtml(label)}</span>
          <span class="spec-value">${escapeHtml(spec.value)}</span>
        </div>
      `;
    })
    .join("");

  buildModalThumbs();
  preloadProjectMedia(project);
  renderModalMedia();
  renderRelatedProjectsPanel(project);
  if (shareProjectBtn && shareProjectBtnLabel) {
    shareProjectBtn.classList.remove("is-copied");
    shareProjectBtnLabel.textContent = "SHARE";
  }
  // Sync shareable ?project=<id> query parameter in URL
  try {
    const url = new URL(window.location.href);
    url.searchParams.set("project", project.id);
    window.history.replaceState(null, "", url.toString());
  } catch {}
  projectModalEl.hidden = false;
  document.body.style.overflow = "hidden";
  const sheet = projectModalEl.querySelector(".modal-sheet");
  if (sheet) sheet.scrollTop = 0;
}

function getRelatedProjects(project) {
  if (!project) return [];
  const direct = Array.isArray(project.relatedIds) ? project.relatedIds : [];
  const relatedSet = new Set(direct);

  // Also include reverse links in case another project references this one
  for (const p of currentProjects) {
    if (p.id !== project.id && Array.isArray(p.relatedIds) && p.relatedIds.includes(project.id)) {
      relatedSet.add(p.id);
    }
  }

  return getVisibleProjects().filter((p) => p.id !== project.id && relatedSet.has(p.id));
}

function renderRelatedProjectsPanel(project) {
  if (!relatedPanelEl || !relatedCardsListEl) return;
  const related = getRelatedProjects(project);

  if (related.length === 0) {
    relatedPanelEl.hidden = true;
    relatedCardsListEl.innerHTML = "";
    return;
  }

  relatedPanelEl.hidden = false;
  if (relatedCountEl) {
    relatedCountEl.textContent = String(related.length).padStart(2, "0");
  }

  relatedCardsListEl.innerHTML = related
    .map((rel) => {
      const catText = getProjectCategories(rel)
        .map((catId) => {
          const tabObj = PROJECT_TABS.find((tItem) => tItem.id === catId);
          return tabObj ? getTabLabel(tabObj) : catId;
        })
        .join(" · ");
      const safeRelId = escapeHtml(rel.id);
      const safeRelTitle = escapeHtml(rel.title);
      const safeRelCover = escapeHtml(sanitizeUrl(rel.cover) || "./assets/images/project-mech.svg");
      return `
        <article class="related-card" data-open-related="${safeRelId}" tabindex="0" role="button" aria-label="Xem dự án liên quan ${safeRelTitle}">
          <div class="related-card-thumb">
            <img src="${safeRelCover}" alt="${safeRelTitle}" loading="lazy" decoding="async" />
            <span class="related-card-arrow" aria-hidden="true">↗</span>
          </div>
          <div class="related-card-body">
            <span class="related-card-title">${safeRelTitle}</span>
            <span class="related-card-cat">${escapeHtml(catText)}</span>
          </div>
        </article>
      `;
    })
    .join("");
}

relatedCardsListEl?.addEventListener("click", (e) => {
  const card = e.target.closest("[data-open-related]");
  if (!card) return;
  openProjectModal(card.dataset.openRelated);
});

relatedCardsListEl?.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    const card = e.target.closest("[data-open-related]");
    if (card) {
      e.preventDefault();
      openProjectModal(card.dataset.openRelated);
    }
  }
});

function preloadProjectMedia(project) {
  if (!project?.media) return;
  for (const m of project.media) {
    if (m.type === "image" && m.src) {
      const pre = new Image();
      pre.decoding = "async";
      pre.src = m.src;
    }
  }
}

function buildModalThumbs() {
  if (!activeProject) return;
  const totalMedia = activeProject.media.length;
  const hasMultiple = totalMedia > 1;

  if (stagePrevBtn) stagePrevBtn.hidden = !hasMultiple;
  if (stageNextBtn) stageNextBtn.hidden = !hasMultiple;
  if (stageCounterEl) stageCounterEl.hidden = !hasMultiple;

  if (!hasMultiple) {
    modalThumbsEl.innerHTML = "";
    return;
  }

  modalThumbsEl.innerHTML = activeProject.media
    .map((m, i) => {
      const thumbSrc = escapeHtml(
        sanitizeUrl(m.type === "image" ? m.src : m.poster || activeProject.cover) ||
          "./assets/images/project-mech.svg"
      );
      const badge = m.type === "image" ? "IMG" : m.type === "game" ? "PLAY" : "VIDEO";
      return `
        <button
          type="button"
          class="modal-thumb-btn ${i === activeMediaIndex ? "is-active" : ""}"
          data-media-idx="${i}"
          aria-label="Xem mục ${i + 1}"
        >
          <img src="${thumbSrc}" alt="" draggable="false" decoding="async" />
          <span class="thumb-type-tag">${badge}</span>
        </button>
      `;
    })
    .join("");
}

function renderModalMedia() {
  if (!activeProject) return;
  const item = activeProject.media[activeMediaIndex];
  if (!item) return;

  const captionText = (item.caption || "").trim();
  const hasCaption = captionText.length > 0;
  const showZoom = item.type === "image";
  const showGameLink = item.type === "game" && Boolean(item.src);

  modalCaptionEl.textContent = captionText;
  modalCaptionEl.hidden = !hasCaption;
  zoomImageBtn.hidden = !showZoom;
  if (openGameNewTabBtn) {
    const safeGameUrl = sanitizeUrl(item.src, { allowDataImage: false });
    openGameNewTabBtn.hidden = !(showGameLink && safeGameUrl);
    if (showGameLink && safeGameUrl) openGameNewTabBtn.href = safeGameUrl;
  }

  const captionBar = modalCaptionEl.closest(".modal-caption-bar");
  if (captionBar) {
    captionBar.hidden = !hasCaption && !showZoom && !showGameLink;
    captionBar.style.justifyContent = hasCaption ? "space-between" : "flex-end";
  }

  const safeAlt = escapeHtml(item.caption || activeProject.title);

  if (item.type === "image") {
    const safeImgSrc = sanitizeUrl(item.src);
    // Reuse existing <img> node when switching image -> image (zero DOM teardown)
    const existingImg = modalStageEl.querySelector(":scope > img.stage-img");
    if (existingImg) {
      existingImg.src = safeImgSrc;
      existingImg.alt = item.caption || activeProject.title;
    } else {
      modalStageEl.innerHTML = `<img class="stage-img" src="${escapeHtml(safeImgSrc)}" alt="${safeAlt}" draggable="false" decoding="async" />`;
    }
  } else if (item.type === "video") {
    const safeVidSrc = escapeHtml(sanitizeUrl(item.src, { allowDataImage: false }));
    const safePoster = escapeHtml(sanitizeUrl(item.poster || activeProject.cover));
    modalStageEl.innerHTML = `
      <video src="${safeVidSrc}" poster="${safePoster}" controls playsinline autoplay muted>
        Trình duyệt của bạn không hỗ trợ phát video.
      </video>
    `;
  } else if (item.type === "youtube") {
    const safeYtId = sanitizeYouTubeId(item.youtubeId);
    modalStageEl.innerHTML = safeYtId
      ? `
      <iframe
        src="https://www.youtube.com/embed/${safeYtId}?rel=0"
        title="${safeAlt}"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowfullscreen
      ></iframe>
    `
      : `<div class="form-hint-box">Invalid YouTube video ID.</div>`;
  } else if (item.type === "game") {
    const safeGameSrc = escapeHtml(sanitizeUrl(item.src, { allowDataImage: false }));
    modalStageEl.innerHTML = safeGameSrc
      ? `
      <iframe
        src="${safeGameSrc}"
        title="${safeAlt}"
        sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms allow-popups"
        allow="autoplay; fullscreen; gamepad; pointer-lock"
        allowfullscreen
      ></iframe>
    `
      : `<div class="form-hint-box">Invalid game embed URL.</div>`;
  } else {
    modalStageEl.innerHTML = `
      <div class="modal-video-placeholder">
        <img src="${item.poster || activeProject.cover}" alt="${activeProject.title}" decoding="async" />
        <div class="video-placeholder-card">
          <strong>${t("projects.videoPlaceholderTitle")}</strong>
          <p>${t("projects.videoPlaceholderDesc")}</p>
        </div>
      </div>
    `;
  }

  // Update counter & toggle .is-active on existing thumbnails (no innerHTML rebuild!)
  const totalMedia = activeProject.media.length;
  if (stageCounterEl && totalMedia > 1) {
    stageCounterEl.textContent = `${String(activeMediaIndex + 1).padStart(2, "0")} / ${String(totalMedia).padStart(2, "0")}`;
  }

  const thumbBtns = modalThumbsEl.querySelectorAll(".modal-thumb-btn");
  thumbBtns.forEach((btn, i) => {
    const isActive = i === activeMediaIndex;
    btn.classList.toggle("is-active", isActive);
    if (isActive) {
      const left = btn.offsetLeft - (modalThumbsEl.clientWidth - btn.clientWidth) / 2;
      modalThumbsEl.scrollTo({ left, behavior: "smooth" });
    }
  });
}

function stepModalMedia(delta) {
  if (!activeProject || activeProject.media.length <= 1) return;
  const len = activeProject.media.length;
  activeMediaIndex = (activeMediaIndex + delta + len) % len;
  renderModalMedia();
}

stagePrevBtn?.addEventListener("click", () => stepModalMedia(-1));
stageNextBtn?.addEventListener("click", () => stepModalMedia(1));

// 1. Mouse wheel on large stage image -> switch previous / next media
let lastStageWheelTs = 0;
modalStageEl?.addEventListener(
  "wheel",
  (e) => {
    if (!activeProject || activeProject.media.length <= 1) return;
    if (Math.abs(e.deltaY) < 4 && Math.abs(e.deltaX) < 4) return;
    e.preventDefault();
    const now = performance.now();
    if (now - lastStageWheelTs < 240) return;
    lastStageWheelTs = now;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    stepModalMedia(delta > 0 ? 1 : -1);
  },
  { passive: false }
);

// 2. Click & drag swipe on large stage image -> switch previous / next media
let stageDragStartX = null;
modalStageEl?.addEventListener("pointerdown", (e) => {
  if (!activeProject || activeProject.media.length <= 1) return;
  if (e.target.closest("video, iframe, button")) return;
  stageDragStartX = e.clientX;
  modalStageEl.classList.add("is-swiping");
});

window.addEventListener("pointerup", (e) => {
  if (stageDragStartX === null) return;
  const dx = e.clientX - stageDragStartX;
  stageDragStartX = null;
  modalStageEl?.classList.remove("is-swiping");
  if (Math.abs(dx) >= 48) {
    stepModalMedia(dx < 0 ? 1 : -1);
  }
});

// 3. Click & drag horizontal pan on thumbnail strip (scrollbar hidden)
let thumbDragActive = false;
let thumbDragMoved = false;
let thumbStartX = 0;
let thumbStartScroll = 0;

modalThumbsEl?.addEventListener("pointerdown", (e) => {
  thumbDragActive = true;
  thumbDragMoved = false;
  thumbStartX = e.clientX;
  thumbStartScroll = modalThumbsEl.scrollLeft;
  modalThumbsEl.classList.add("is-dragging-strip");
});

window.addEventListener("pointermove", (e) => {
  if (!thumbDragActive || !modalThumbsEl) return;
  const dx = e.clientX - thumbStartX;
  if (Math.abs(dx) > 5) thumbDragMoved = true;
  modalThumbsEl.scrollLeft = thumbStartScroll - dx;
});

window.addEventListener("pointerup", () => {
  if (!thumbDragActive) return;
  thumbDragActive = false;
  modalThumbsEl?.classList.remove("is-dragging-strip");
  setTimeout(() => {
    thumbDragMoved = false;
  }, 0);
});

modalThumbsEl.addEventListener("click", (e) => {
  if (thumbDragMoved) return;
  const btn = e.target.closest("[data-media-idx]");
  if (!btn) return;
  activeMediaIndex = Number(btn.dataset.mediaIdx);
  renderModalMedia();
});

zoomImageBtn.addEventListener("click", () => {
  if (!activeProject) return;
  const item = activeProject.media[activeMediaIndex];
  if (item && item.type === "image") {
    lightboxImgEl.src = item.src;
    lightboxImgEl.alt = item.caption || activeProject.title;
    imageLightboxEl.hidden = false;
  }
});

function closeProjectModal() {
  projectModalEl.hidden = true;
  modalStageEl.innerHTML = "";
  document.body.style.overflow = "";
  activeProject = null;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has("project")) {
      url.searchParams.delete("project");
      window.history.replaceState(null, "", url.toString());
    }
  } catch {}
}

let shareCopyTimer = null;
shareProjectBtn?.addEventListener("click", async () => {
  if (!activeProject) return;
  const shareUrlObj = new URL(window.location.href);
  shareUrlObj.hash = "";
  shareUrlObj.searchParams.set("project", activeProject.id);
  const shareUrl = shareUrlObj.toString();

  let copied = false;
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(shareUrl);
      copied = true;
    } catch {}
  }
  if (!copied) {
    const ta = document.createElement("textarea");
    ta.value = shareUrl;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      copied = true;
    } catch {}
    ta.remove();
  }

  if (shareProjectBtnLabel) {
    shareProjectBtn.classList.add("is-copied");
    shareProjectBtnLabel.textContent = copied ? "✓ COPIED" : "LINK READY";
    clearTimeout(shareCopyTimer);
    shareCopyTimer = setTimeout(() => {
      shareProjectBtn.classList.remove("is-copied");
      shareProjectBtnLabel.textContent = "SHARE";
    }, 2000);
  }
});

closeProjectModalBtn.addEventListener("click", closeProjectModal);
projectModalEl.addEventListener("click", (e) => {
  if (e.target === projectModalEl || e.target.id === "modalLayoutWrap") closeProjectModal();
});

// Lightbox
function closeLightbox() {
  imageLightboxEl.hidden = true;
  lightboxImgEl.src = "";
}

closeLightboxBtn.addEventListener("click", closeLightbox);
imageLightboxEl.addEventListener("click", (e) => {
  if (e.target === imageLightboxEl) closeLightbox();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!imageLightboxEl.hidden) closeLightbox();
    else if (!projectModalEl.hidden) closeProjectModal();
    return;
  }
  if (!projectModalEl.hidden && imageLightboxEl.hidden) {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      stepModalMedia(-1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      stepModalMedia(1);
    }
  }
});

/* ==========================================================================
   About Dossier & Career Journey Timeline
   ========================================================================== */
function renderAboutAndJourney() {
  const { about, journey } = currentProfileData;
  const isEn = currentLang === "en";

  if (aboutPhotoImg && about.photo) {
    aboutPhotoImg.src = about.photo;
  }

  if (aboutInfoTable) {
    aboutInfoTable.innerHTML = (about.rows || [])
      .map((row) => {
        const mapped = isEn ? EN_CONTENT_MAP.aboutRows[row.label] : null;
        const label = mapped?.label || row.label;
        const value =
          mapped && mapped.value && row.value === ABOUT_INFO.rows.find((r) => r.label === row.label)?.value
            ? mapped.value
            : row.value;
        return `
          <div class="about-info-row">
            <span class="about-info-label">${escapeHtml(label)}</span>
            <span class="about-info-value">${escapeHtml(value)}</span>
          </div>
        `;
      })
      .join("");
  }

  if (aboutBioEl) {
    const isDefaultBio = about.bio === ABOUT_INFO.bio;
    aboutBioEl.textContent = isEn && isDefaultBio ? EN_CONTENT_MAP.aboutBio : about.bio || "";
  }

  if (aboutSkillsList) {
    const groups =
      Array.isArray(about.skillGroups) && about.skillGroups.length > 0
        ? about.skillGroups
        : Array.isArray(about.skills) && about.skills.length > 0
        ? [{ title: "", items: about.skills }]
        : [];

    aboutSkillsList.innerHTML = groups
      .map(
        (group) => `
          <div class="about-skill-group">
            ${
              group.title
                ? `<h3 class="about-skill-group-title"><span class="about-skill-group-sq" aria-hidden="true"></span>${escapeHtml(group.title)}</h3>`
                : ""
            }
            <div class="about-skill-group-tags">
              ${(group.items || [])
                .map((skill) => `<span class="about-skill-tag">${escapeHtml(skill)}</span>`)
                .join("")}
            </div>
          </div>
        `
      )
      .join("");
  }

  if (journeyTimelineEl) {
    journeyTimelineEl.innerHTML = (journey || [])
      .map((item, idx) => {
        const enItem =
          isEn &&
          CAREER_JOURNEY[idx] &&
          item.role === CAREER_JOURNEY[idx].role
            ? EN_CONTENT_MAP.journey[idx]
            : null;
        return `
          <article class="journey-item ${item.current ? "is-current" : ""}">
            <span class="journey-node" aria-hidden="true"></span>
            <div class="journey-card">
              <div class="journey-meta">
                <span class="journey-period">${escapeHtml(enItem?.period || item.period)}</span>
                <span class="journey-org">${escapeHtml(enItem?.org || item.org)}</span>
              </div>
              <h3 class="journey-role">${escapeHtml(enItem?.role || item.role)}</h3>
              <p class="journey-desc">${escapeHtml(enItem?.description || item.description)}</p>
            </div>
          </article>
        `;
      })
      .join("");
  }
}

/* ==========================================================================
   YouTube BGM Playlist Controller (IFrame API + Volume + Admin Add/Remove)
   ========================================================================== */
let syncMusicAdminUI = () => {};

function initBackgroundMusic(initialPlaylist) {
  if (!musicToggleBtn || !musicDropdown) return;

  let playlist = [...initialPlaylist];
  let currentTrackIdx = 0;
  let isPlaying = false;
  let volume = Number(musicVolumeSlider?.value ?? 40);
  let ytPlayer = null;
  let ytReady = false;
  let ytApiLoading = false;
  let pendingPlay = false;

  // Dedicated HTML5 Audio element for Ad-Free Cloudinary .MP3 tracks
  const audioEl = new Audio();
  audioEl.preload = "none";
  audioEl.volume = volume / 100;
  audioEl.addEventListener("ended", () => {
    playTrack(getNextRandomTrackIdx());
  });
  audioEl.addEventListener("play", () => {
    isPlaying = true;
    updateMusicUI();
  });
  audioEl.addEventListener("pause", () => {
    const track = playlist[currentTrackIdx];
    if (track?.audioUrl) {
      isPlaying = false;
      updateMusicUI();
    }
  });

  function loadYouTubeAPI() {
    if (window.YT && window.YT.Player) {
      createPlayer();
      return;
    }
    if (ytApiLoading) return;
    ytApiLoading = true;
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === "function") prevReady();
      createPlayer();
    };
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
  }

  function createPlayer() {
    if (ytPlayer || !document.getElementById("ytBgmPlayer")) return;
    const firstId = playlist[currentTrackIdx]?.youtubeId || "";
    ytPlayer = new window.YT.Player("ytBgmPlayer", {
      height: "1",
      width: "1",
      videoId: firstId,
      playerVars: {
        autoplay: 0,
        controls: 0,
        rel: 0,
        playsinline: 1,
      },
      events: {
        onReady: () => {
          ytReady = true;
          ytPlayer.setVolume(volume);
          if (pendingPlay && playlist[currentTrackIdx]) {
            pendingPlay = false;
            ytPlayer.loadVideoById(playlist[currentTrackIdx].youtubeId);
          }
        },
        onStateChange: (ev) => {
          if (ev.data === window.YT.PlayerState.PLAYING) {
            isPlaying = true;
            updateMusicUI();
          } else if (ev.data === window.YT.PlayerState.PAUSED) {
            isPlaying = false;
            updateMusicUI();
          } else if (ev.data === window.YT.PlayerState.ENDED) {
            playTrack(getNextRandomTrackIdx());
          }
        },
      },
    });
  }

  function updateMusicUI() {
    const track = playlist[currentTrackIdx];
    musicToggleBtn.classList.toggle("is-playing", isPlaying);
    if (musicLabelEl) {
      musicLabelEl.textContent = isPlaying ? t("music.btnOn") : t("music.btnOff");
    }
    if (musicStatusText) {
      musicStatusText.textContent = isPlaying ? t("music.playing") : t("music.standby");
    }
    if (musicNowPlaying) {
      musicNowPlaying.textContent = track ? track.title : t("music.emptyList");
    }
    if (musicPlayPauseBtn) {
      musicPlayPauseBtn.textContent = isPlaying ? t("music.pause") : t("music.play");
    }
    renderPlaylist();
  }

  refreshMusicLabels = updateMusicUI;

  function renderPlaylist() {
    if (!musicPlaylistEl) return;
    if (playlist.length === 0) {
      musicPlaylistEl.innerHTML = `<div class="music-now-playing" style="font-weight:400;opacity:0.7">Chưa có bài nhạc nào.</div>`;
      return;
    }

    musicPlaylistEl.innerHTML = playlist
      .map(
        (track, idx) => `
          <div class="music-track-row">
            <button
              type="button"
              class="music-track-btn ${idx === currentTrackIdx ? "is-active" : ""}"
              data-track-idx="${idx}"
              title="${escapeHtml(track.title)}"
            >
              <span class="music-track-idx">${String(idx + 1).padStart(2, "0")}</span>
              <span class="music-track-title">${escapeHtml(track.title)}</span>
              <span class="music-track-type">${track.audioUrl ? "MP3" : "YT"}</span>
            </button>
            ${
              isAdminLoggedIn
                ? `<button type="button" class="music-track-del" data-del-track="${idx}" title="Xóa bài nhạc">×</button>`
                : ""
            }
          </div>
        `
      )
      .join("");
  }

  function getNextRandomTrackIdx() {
    if (playlist.length <= 1) return 0;
    let next = currentTrackIdx;
    while (next === currentTrackIdx) {
      next = Math.floor(Math.random() * playlist.length);
    }
    return next;
  }

  function playTrack(idx) {
    if (playlist.length === 0) return;
    currentTrackIdx = (idx + playlist.length) % playlist.length;
    const track = playlist[currentTrackIdx];
    if (!track) return;

    // 1. Direct Ad-Free MP3 / Audio URL (Cloudinary)
    if (track.audioUrl) {
      if (ytPlayer && ytReady) {
        try { ytPlayer.pauseVideo(); } catch {}
      }
      if (audioEl.src !== track.audioUrl) {
        audioEl.src = track.audioUrl;
      }
      audioEl.volume = volume / 100;
      audioEl.play().catch(() => {});
      isPlaying = true;
      updateMusicUI();
      return;
    }

    // 2. YouTube Track
    audioEl.pause();
    if (!ytPlayer) {
      pendingPlay = true;
      loadYouTubeAPI();
      isPlaying = true;
      updateMusicUI();
      return;
    }
    if (!ytReady) {
      pendingPlay = true;
      isPlaying = true;
      updateMusicUI();
      return;
    }

    ytPlayer.setVolume(volume);
    ytPlayer.loadVideoById(track.youtubeId);
    isPlaying = true;
    updateMusicUI();
  }

  function togglePlayPause() {
    if (playlist.length === 0) return;
    const track = playlist[currentTrackIdx];
    if (!track) return;

    if (track.audioUrl) {
      if (isPlaying) {
        audioEl.pause();
        isPlaying = false;
        updateMusicUI();
      } else {
        if (audioEl.src !== track.audioUrl) audioEl.src = track.audioUrl;
        audioEl.volume = volume / 100;
        audioEl.play().catch(() => {});
        isPlaying = true;
        updateMusicUI();
      }
      return;
    }

    if (!ytPlayer || !ytReady) {
      playTrack(currentTrackIdx);
      return;
    }
    if (isPlaying) {
      ytPlayer.pauseVideo();
      isPlaying = false;
      updateMusicUI();
    } else {
      ytPlayer.setVolume(volume);
      ytPlayer.playVideo();
      isPlaying = true;
      updateMusicUI();
    }
  }

  // Auto-show BGM hint notification on page entry
  let hintHideTimer = null;
  function hideMusicHint() {
    if (musicHintToast) musicHintToast.hidden = true;
    if (hintHideTimer) {
      clearTimeout(hintHideTimer);
      hintHideTimer = null;
    }
  }

  if (musicHintToast) {
    setTimeout(() => {
      if (musicDropdown.hidden && !isPlaying) {
        musicHintToast.hidden = false;
        hintHideTimer = setTimeout(hideMusicHint, 7500);
      }
    }, 800);

    musicHintToast.addEventListener("click", (e) => {
      if (e.target.closest("#musicHintClose")) {
        hideMusicHint();
        return;
      }
      hideMusicHint();
      musicDropdown.hidden = false;
      musicToggleBtn.setAttribute("aria-expanded", "true");
      if (!ytPlayer) loadYouTubeAPI();
    });
  }

  musicHintClose?.addEventListener("click", (e) => {
    e.stopPropagation();
    hideMusicHint();
  });

  // Open / close dropdown
  musicToggleBtn.addEventListener("click", () => {
    hideMusicHint();
    const willOpen = musicDropdown.hidden;
    musicDropdown.hidden = !willOpen;
    musicToggleBtn.setAttribute("aria-expanded", String(willOpen));
    if (willOpen && !ytPlayer) loadYouTubeAPI();
  });

  document.addEventListener("click", (e) => {
    if (!musicDropdown.hidden && !e.target.closest("#musicMenuWrap")) {
      musicDropdown.hidden = true;
      musicToggleBtn.setAttribute("aria-expanded", "false");
    }
  });

  musicPlayPauseBtn?.addEventListener("click", togglePlayPause);
  musicPrevBtn?.addEventListener("click", () => playTrack(currentTrackIdx - 1));
  musicNextBtn?.addEventListener("click", () => playTrack(currentTrackIdx + 1));

  // Volume slider (syncs both HTML5 MP3 audio and YouTube player)
  musicVolumeSlider?.addEventListener("input", () => {
    volume = Number(musicVolumeSlider.value);
    if (musicVolumeVal) musicVolumeVal.textContent = `${volume}%`;
    audioEl.volume = volume / 100;
    if (ytPlayer && ytReady) ytPlayer.setVolume(volume);
  });

  // Select or delete track in playlist
  musicPlaylistEl?.addEventListener("click", async (e) => {
    const delBtn = e.target.closest("[data-del-track]");
    if (delBtn) {
      const idx = Number(delBtn.dataset.delTrack);
      playlist.splice(idx, 1);
      if (currentTrackIdx >= playlist.length) currentTrackIdx = 0;
      await savePlaylistToDB(playlist);
      updateMusicUI();
      return;
    }
    const trackBtn = e.target.closest("[data-track-idx]");
    if (trackBtn) {
      playTrack(Number(trackBtn.dataset.trackIdx));
    }
  });

  // Admin: upload .mp3 files directly to Cloudinary (100% ad-free)
  musicUploadMp3Btn?.addEventListener("click", () => musicMp3FileInput?.click());
  musicMp3FileInput?.addEventListener("change", async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const origText = musicUploadMp3Btn?.textContent;
    if (musicUploadMp3Btn) {
      musicUploadMp3Btn.disabled = true;
      musicUploadMp3Btn.textContent = "UPLOADING MP3...";
    }
    try {
      for (const file of files) {
        const audioUrl = await uploadMediaFile(file, "auto");
        const cleanTitle = file.name.replace(/\.[^.]+$/, "");
        playlist.push({
          id: `mp3-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: cleanTitle,
          audioUrl,
        });
      }
      await savePlaylistToDB(playlist);
      updateMusicUI();
    } catch (err) {
      alert(err.message || "Lỗi tải file nhạc lên Cloudinary.");
    } finally {
      if (musicUploadMp3Btn) {
        musicUploadMp3Btn.disabled = false;
        musicUploadMp3Btn.textContent = origText;
      }
      musicMp3FileInput.value = "";
    }
  });

  // Admin: add new YouTube track
  musicAddForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = (musicNewTitle?.value || "").trim();
    const ytId = extractYouTubeId(musicNewUrl?.value || "");
    if (!title || !ytId) {
      alert("Vui lòng nhập tên bài và đường link YouTube hợp lệ.");
      return;
    }
    playlist.push({
      id: `bgm-${Date.now()}`,
      title,
      youtubeId: ytId,
    });
    await savePlaylistToDB(playlist);
    musicNewTitle.value = "";
    musicNewUrl.value = "";
    updateMusicUI();
  });

  syncMusicAdminUI = () => {
    if (musicAddForm) musicAddForm.hidden = !isAdminLoggedIn;
    renderPlaylist();
  };

  syncMusicAdminUI();
  updateMusicUI();
}

/* ==========================================================================
   Custom YoRHa Tactical Cursor (Activates automatically on mouse movement)
   ========================================================================== */
function initCustomCursor() {
  const dot = document.getElementById("yorhaCursorDot");
  const ring = document.getElementById("yorhaCursorRing");
  if (!dot || !ring) return;

  let mouseX = -100;
  let mouseY = -100;
  let ringX = -100;
  let ringY = -100;
  let isInitialized = false;
  let isHoveringInteractive = false;
  let cursorRafId = null;

  function ensureCursorLoop() {
    if (cursorRafId === null) {
      cursorRafId = requestAnimationFrame(animateCursor);
    }
  }

  const interactiveSelector =
    'a, button, [role="button"], select, input[type="range"], input[type="checkbox"], label, .project-card';
  const textSelector =
    'input[type="text"], input[type="email"], input[type="password"], textarea, [contenteditable="true"]';

  window.addEventListener("pointermove", (e) => {
    // Only activate for mouse/pen, skip touchscreens
    if (e.pointerType === "touch") {
      document.body.classList.remove("has-custom-cursor", "cursor-visible");
      return;
    }

    if (!isInitialized) {
      ringX = e.clientX;
      ringY = e.clientY;
      isInitialized = true;
    }

    mouseX = e.clientX;
    mouseY = e.clientY;
    document.body.classList.add("has-custom-cursor", "cursor-visible");

    const target = e.target;
    if (target instanceof Element) {
      const isText = Boolean(target.closest(textSelector));
      document.body.classList.toggle("cursor-text", isText);

      isHoveringInteractive = !isText && Boolean(target.closest(interactiveSelector));
      document.body.classList.toggle("cursor-hover", isHoveringInteractive);
    }

    ensureCursorLoop();
  }, { passive: true });

  document.addEventListener("mouseleave", () => {
    document.body.classList.remove("cursor-visible", "cursor-down");
  });

  window.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") return;
    document.body.classList.add("cursor-down");
    if (document.body.classList.contains("cursor-text")) return;

    const pulse = document.createElement("span");
    pulse.className = "yorha-click-pulse";
    pulse.style.setProperty("--cx", `${e.clientX}px`);
    pulse.style.setProperty("--cy", `${e.clientY}px`);
    document.body.appendChild(pulse);
    pulse.addEventListener("animationend", () => pulse.remove(), { once: true });
  });

  window.addEventListener("pointerup", () => {
    document.body.classList.remove("cursor-down");
  });

  function animateCursor() {
    if (!isInitialized) {
      cursorRafId = null;
      return;
    }

    const dx = mouseX - ringX;
    const dy = mouseY - ringY;
    ringX += dx * 0.24;
    ringY += dy * 0.24;

    const rot = isHoveringInteractive ? 45 : 0;
    dot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) rotate(45deg)`;
    ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) rotate(${rot}deg)`;

    // Stop rAF automatically once settled -> 0% idle CPU usage
    if (Math.abs(dx) > 0.15 || Math.abs(dy) > 0.15) {
      cursorRafId = requestAnimationFrame(animateCursor);
    } else {
      ringX = mouseX;
      ringY = mouseY;
      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) rotate(${rot}deg)`;
      cursorRafId = null;
    }
  }
}

function initCvDownload() {
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-download-cv]");
    if (!btn) return;
    const rawCvUrl = currentProfileData?.about?.cvUrl || "";
    const cvUrl = sanitizeUrl(rawCvUrl, { allowDataImage: false, allowDataPdf: true });
    const fileName = currentProfileData?.about?.cvFileName || "Huynh-Thinh-CV.pdf";

    if (!cvUrl) {
      alert(t("about.noCvAlert"));
      return;
    }

    if (cvUrl.startsWith("data:")) {
      fetch(cvUrl)
        .then((res) => res.blob())
        .then((blob) => {
          const blobUrl = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = blobUrl;
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);
        })
        .catch(() => {
          const a = document.createElement("a");
          a.href = cvUrl;
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          a.remove();
        });
      return;
    }

    const a = document.createElement("a");
    a.href = cvUrl;
    a.download = fileName;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    a.remove();
  });
}

/* ==========================================================================
   YoRHa Boot / Loading Screen Controller
   ========================================================================== */
const yorhaLoaderEl = document.getElementById("yorhaLoader");
const loaderBarFillEl = document.getElementById("loaderBarFill");
const loaderPctEl = document.getElementById("loaderPct");
const loaderLogEl = document.getElementById("loaderLog");

function setLoaderProgress(pct, message) {
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  if (loaderBarFillEl) loaderBarFillEl.style.width = `${clamped}%`;
  if (loaderPctEl) loaderPctEl.textContent = `${String(clamped).padStart(2, "0")}%`;
  if (loaderLogEl && message) loaderLogEl.textContent = `> ${message}`;
}

function waitForImagesReady(maxWaitMs = 3500) {
  const imgs = Array.from(document.querySelectorAll(".project-thumb-img, #aboutPhotoImg"));
  const pending = imgs.filter((img) => !img.complete);
  if (pending.length === 0) return Promise.resolve();

  const imgPromises = pending.map(
    (img) =>
      new Promise((resolve) => {
        img.addEventListener("load", resolve, { once: true });
        img.addEventListener("error", resolve, { once: true });
      })
  );

  return Promise.race([
    Promise.all(imgPromises),
    new Promise((resolve) => setTimeout(resolve, maxWaitMs)),
  ]);
}

function dismissLoader() {
  if (!yorhaLoaderEl) return;
  setLoaderProgress(100, "SYSTEM READY.");
  setTimeout(() => {
    yorhaLoaderEl.classList.add("is-done");
    setTimeout(() => yorhaLoaderEl.remove(), 500);
  }, 220);
}

/* ==========================================================================
   Corner Pixel Companion Mascot (14x14 YoRHa Mini-Bot)
   ========================================================================== */
function initPixelMascot() {
  const canvas = document.getElementById("pixelMascotCanvas");
  const btn = document.getElementById("pixelMascotBtn");
  const bubble = document.getElementById("pixelMascotBubble");
  if (!canvas || !btn) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const SCALE = 4; // 14x14 grid -> 56x56px
  let frame = 0;
  let eyeOffsetX = 0;
  let isBlinking = false;
  let nextBlinkAt = performance.now() + 2600;
  let happyUntil = 0;
  let bubbleTimer = null;
  let msgIdx = 0;

  const MESSAGES = [
    "HELLO! WELCOME TO THINH'S PORTFOLIO",
    "TRY ✦ FX OR ▶ SNAKE IN THE MATRIX!",
    "CLICK BGM FOR BACKGROUND MUSIC ♪",
    "TRY ☾ NIGHT MODE IN THE HEADER",
    "THANK YOU FOR VISITING ♥",
  ];

  // Base 14x14 pixel sprite (O=outline, B=body, L=highlight, D=visor, A=antenna)
  const SPRITE_IDLE = [
    "......AA......",
    "......OO......",
    "...OOOOOOOO...",
    "..OLLLLLLLLO..",
    "..OBBBBBBBBO..",
    "..OBDDDDDDBO..",
    "..OBDDDDDDBO..",
    "..OBBBBBBBBO..",
    "...OOOOOOOO...",
    "....OBBBBO....",
    "...OOBBBBOO...",
    "....OOOOOO....",
    "....OO..OO....",
    "..............",
  ];

  function drawMascot() {
    const now = performance.now();
    const dark = isDarkTheme();
    const isHappy = now < happyUntil;

    if (!isBlinking && now >= nextBlinkAt) {
      isBlinking = true;
      setTimeout(() => {
        isBlinking = false;
        nextBlinkAt = performance.now() + 2400 + Math.random() * 2800;
        drawMascot();
      }, 140);
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Subtle idle bob (0 or 1px) or happy jump (-2px)
    const bobY = isHappy ? (frame % 2 === 0 ? -1 : -2) : (frame % 4 >= 2 ? 1 : 0);

    // Ground pixel shadow (stays grounded at row 13)
    ctx.fillStyle = dark ? "rgba(0, 0, 0, 0.45)" : "rgba(69, 65, 56, 0.22)";
    const shadowInset = isHappy ? 4 : 3;
    ctx.fillRect(shadowInset * SCALE, 13 * SCALE, (14 - shadowInset * 2) * SCALE, SCALE);

    const palette = dark
      ? {
          O: "#dcd6c2",
          B: "#333028",
          L: "#4a453a",
          D: "#181613",
          A: isHappy ? "#f2c64d" : "#e66b55",
        }
      : {
          O: "#454138",
          B: "#ede8d7",
          L: "#faf7ee",
          D: "#2b2822",
          A: isHappy ? "#c99a2e" : "#b94e3a",
        };

    // Draw sprite rows
    for (let r = 0; r < SPRITE_IDLE.length; r++) {
      const rowStr = SPRITE_IDLE[r];
      const drawR = r + bobY;
      if (drawR < 0 || drawR >= 14) continue;
      for (let c = 0; c < rowStr.length; c++) {
        const ch = rowStr[c];
        if (ch === ".") continue;
        ctx.fillStyle = palette[ch];
        ctx.fillRect(c * SCALE, drawR * SCALE, SCALE, SCALE);
      }
    }

    // Draw expressive eyes inside the visor (cols 4..9, rows 5..6)
    const eyeRow = 5 + bobY;
    if (eyeRow >= 0 && eyeRow + 1 < 14) {
      const leftEyeX = 5 + eyeOffsetX;
      const rightEyeX = 8 + eyeOffsetX;
      ctx.fillStyle = isHappy
        ? (dark ? "#f2c64d" : "#f2c64d")
        : (dark ? "#e66b55" : "#f0ead6");

      if (isHappy) {
        // Happy ^ ^ pixel eyes
        ctx.fillRect(leftEyeX * SCALE, eyeRow * SCALE, SCALE, SCALE);
        ctx.fillRect(rightEyeX * SCALE, eyeRow * SCALE, SCALE, SCALE);
        ctx.fillStyle = dark ? "#f2c64d" : "#e66b55";
        ctx.fillRect(4 * SCALE, (eyeRow + 2) * SCALE, SCALE, SCALE);
        ctx.fillRect(9 * SCALE, (eyeRow + 2) * SCALE, SCALE, SCALE);
      } else if (isBlinking) {
        // Blinking flat eyes
        ctx.fillRect(leftEyeX * SCALE, (eyeRow + 1) * SCALE, SCALE, SCALE);
        ctx.fillRect(rightEyeX * SCALE, (eyeRow + 1) * SCALE, SCALE, SCALE);
      } else {
        // Normal glowing eyes
        ctx.fillRect(leftEyeX * SCALE, eyeRow * SCALE, SCALE, SCALE * 2);
        ctx.fillRect(rightEyeX * SCALE, eyeRow * SCALE, SCALE, SCALE * 2);
      }
    }
  }

  // Subtle eye tracking toward cursor
  window.addEventListener(
    "pointermove",
    (e) => {
      const rect = canvas.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const dx = e.clientX - cx;
      const nextOffset = dx < -140 ? -1 : dx > 40 ? 1 : 0;
      if (nextOffset !== eyeOffsetX) {
        eyeOffsetX = nextOffset;
        drawMascot();
      }
    },
    { passive: true }
  );

  // Interactive click: happy hop + YoRHa speech bubble
  btn.addEventListener("click", () => {
    happyUntil = performance.now() + 1300;
    frame = 0;
    drawMascot();

    if (bubble) {
      bubble.textContent = MESSAGES[msgIdx % MESSAGES.length];
      msgIdx += 1;
      bubble.hidden = false;
      clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(() => {
        bubble.hidden = true;
      }, 3400);
    }
  });

  // Low-frequency authentic retro pixel animation (only when tab visible)
  setInterval(() => {
    if (document.hidden) return;
    frame = (frame + 1) % 8;
    drawMascot();
  }, 240);

  drawMascot();
}

async function refreshAdminVisitsBadge() {
  if (!adminVisitsBadge || !adminVisitsText) return;
  if (!isAdminLoggedIn) {
    adminVisitsBadge.hidden = true;
    return;
  }
  adminVisitsBadge.hidden = false;
  const stats = await getPortfolioVisits();
  if (!stats) {
    adminVisitsText.textContent = "VISITS: --";
    adminVisitsBadge.title =
      "Chưa tạo bảng portfolio_visits trên Supabase (hãy chạy đoạn SQL trong supabase-setup.sql)";
    return;
  }
  adminVisitsText.textContent = `VISITS: ${stats.total.toLocaleString()} (${stats.unique.toLocaleString()})`;
  adminVisitsBadge.title = `Tổng lượt truy cập: ${stats.total.toLocaleString()} · Người duy nhất: ${stats.unique.toLocaleString()} (chỉ Admin thấy — bấm để làm mới)`;
}

adminVisitsBadge?.addEventListener("click", () => {
  if (adminVisitsText) adminVisitsText.textContent = "VISITS: ...";
  refreshAdminVisitsBadge();
});

/* ==========================================================================
   Bootstrap
   ========================================================================== */
async function bootstrap() {
  setLoaderProgress(18, "INITIALIZING INTERFACE...");
  initThemeSwitcher();
  initCustomCursor();
  initPixelMascot();
  initLanguageSwitcher();
  initProfile();
  initNavigation();
  initCvDownload();
  initHeroHoverGrid();

  setLoaderProgress(45, "SYNCING CLOUD DATA...");
  const state = await loadAllPortfolioState({
    projects: PROJECTS,
    profile: {
      about: ABOUT_INFO,
      journey: CAREER_JOURNEY,
    },
    playlist: BGM_PLAYLIST,
    tabOrder: PROJECT_TABS.map((tItem) => tItem.id),
  });

  currentProjects = state.projects;
  currentProfileData = state.profile;
  savedTabOrderIds = Array.isArray(state.tabOrder) ? state.tabOrder : [];
  buildDynamicTabsFromProjects();

  setLoaderProgress(75, "BUILDING ARCHIVE & AUDIO...");
  initBackgroundMusic(state.playlist);

  adminController = initAdminEditor({
    getProjects: () => currentProjects,
    onProjectsChange: async (updatedProjects) => {
      currentProjects = updatedProjects;
      await saveProjectsToDB(currentProjects);
      renderTabs();
      renderProjects();
    },
    getProfileData: () => currentProfileData,
    onProfileDataChange: async (updatedProfile) => {
      currentProfileData = updatedProfile;
      await saveProfileDataToDB(currentProfileData);
      applyLanguage();
    },
    onAuthChange: (loggedIn) => {
      isAdminLoggedIn = loggedIn;
      syncMusicAdminUI();
      renderTabs();
      renderProjects();
      refreshAdminVisitsBadge();
    },
  });

  // Record 1 visit per browser session (write-only RPC; visitors cannot read the count)
  recordPortfolioVisit().then(() => {
    if (isAdminLoggedIn) refreshAdminVisitsBadge();
  });

  applyLanguage();

  // Auto-open shared project if URL contains ?project=<id>
  try {
    const sharedProjectId = new URLSearchParams(window.location.search).get("project");
    if (sharedProjectId) {
      const targetProj = getVisibleProjects().find((p) => p.id === sharedProjectId);
      if (targetProj) openProjectModal(targetProj.id);
    }
  } catch {}

  setLoaderProgress(90, "LOADING VISUAL ASSETS...");
  await Promise.all([
    waitForImagesReady(1600),
    document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve(),
  ]);

  dismissLoader();
}

bootstrap();
