import {
  uploadMediaFile,
  fileToDataURL,
  extractYouTubeId,
  checkAdminSession,
  signInAdmin,
  signOutAdmin,
} from "./storage.js?v=17";
import { isSupabaseConfigured, isCloudinaryConfigured } from "./config.js";

const PRESET_TAGS = [
  "Blender",
  "ZBrush",
  "Substance 3D",
  "Unreal Engine 5",
  "Unity",
  "3D Character",
  "Hard-Surface",
  "Environment",
  "Gameplay",
  "Turntable",
  "Shader / VFX",
];

/**
 * Simple client-side sanitizer for rich-text HTML created in the editor.
 */
export function sanitizeRichHtml(dirtyHtml) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(dirtyHtml || "", "text/html");
  const allowedTags = new Set([
    "P", "BR", "DIV", "SPAN", "B", "STRONG", "I", "EM", "U", "FONT",
    "UL", "OL", "LI", "H3", "H4",
  ]);

  function cleanNode(node) {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) continue;
      if (child.nodeType !== Node.ELEMENT_NODE) {
        child.remove();
        continue;
      }
      if (!allowedTags.has(child.tagName)) {
        const frag = document.createDocumentFragment();
        while (child.firstChild) frag.appendChild(child.firstChild);
        child.replaceWith(frag);
        continue;
      }
      // Strip unsafe attributes (allow only color, size, style with color/font-size)
      for (const attr of Array.from(child.attributes)) {
        const name = attr.name.toLowerCase();
        if (name === "color" || name === "size") continue;
        if (name === "style") {
          const safeStyles = [];
          if (child.style.color) safeStyles.push(`color:${child.style.color}`);
          if (child.style.fontSize) safeStyles.push(`font-size:${child.style.fontSize}`);
          if (safeStyles.length) child.setAttribute("style", safeStyles.join(";"));
          else child.removeAttribute("style");
          continue;
        }
        child.removeAttribute(attr.name);
      }
      cleanNode(child);
    }
  }

  cleanNode(doc.body);
  return doc.body.innerHTML;
}

export function initAdminEditor({
  getProjects,
  onProjectsChange,
  getProfileData,
  onProfileDataChange,
  onAuthChange,
}) {
  // Header Admin Buttons
  const openLoginBtn = document.getElementById("openLoginBtn");
  const openNewPostBtn = document.getElementById("openNewPostBtn");
  const logoutBtn = document.getElementById("logoutBtn");

  // Login Modal
  const loginModal = document.getElementById("loginModal");
  const closeLoginModalBtn = document.getElementById("closeLoginModalBtn");
  const loginForm = document.getElementById("loginForm");
  const loginUserInput = document.getElementById("loginUserInput");
  const loginPassInput = document.getElementById("loginPassInput");
  const loginError = document.getElementById("loginError");

  // Editor Modal
  const editorModal = document.getElementById("editorModal");
  const closeEditorModalBtn = document.getElementById("closeEditorModalBtn");
  const editorModeBadge = document.getElementById("editorModeBadge");
  const editorModalTitle = document.getElementById("editorModalTitle");
  const postEditorForm = document.getElementById("postEditorForm");
  const edTitle = document.getElementById("edTitle");
  const edCategoryGroup = document.getElementById("edCategoryGroup");
  const edNewCategoryInput = document.getElementById("edNewCategoryInput");
  const edAddCategoryBtn = document.getElementById("edAddCategoryBtn");
  const edSubtitle = document.getElementById("edSubtitle");

  // Tags
  const edTagPresets = document.getElementById("edTagPresets");
  const edCustomTagInput = document.getElementById("edCustomTagInput");
  const edAddTagBtn = document.getElementById("edAddTagBtn");
  const edSelectedTags = document.getElementById("edSelectedTags");

  // Media
  const edUploadImageBtn = document.getElementById("edUploadImageBtn");
  const edUploadVideoBtn = document.getElementById("edUploadVideoBtn");
  const edImageFileInput = document.getElementById("edImageFileInput");
  const edVideoFileInput = document.getElementById("edVideoFileInput");
  const edPosterFileInput = document.getElementById("edPosterFileInput");
  const edVideoUrlInput = document.getElementById("edVideoUrlInput");
  const edAddUrlBtn = document.getElementById("edAddUrlBtn");
  const edAddGameBtn = document.getElementById("edAddGameBtn");
  const edMediaDropzone = document.getElementById("edMediaDropzone");
  const edDropzoneText = document.getElementById("edDropzoneText");
  const edMediaList = document.getElementById("edMediaList");

  // Rich Text Editor
  const rteToolbar = document.getElementById("rteToolbar");
  const rteFontSize = document.getElementById("rteFontSize");
  const rteCustomColor = document.getElementById("rteCustomColor");
  const edRichContent = document.getElementById("edRichContent");

  // Specs & Related Projects
  const edAddSpecBtn = document.getElementById("edAddSpecBtn");
  const edSpecsList = document.getElementById("edSpecsList");
  const edRelatedList = document.getElementById("edRelatedList");

  // Actions
  const edCancelBtn = document.getElementById("edCancelBtn");
  const edExportJsonBtn = document.getElementById("edExportJsonBtn");
  const edToggleHideBtn = document.getElementById("edToggleHideBtn");

  // Profile & Journey Editor Modal
  const openHeroEditorBtn = document.getElementById("openHeroEditorBtn");
  const heroEditorModal = document.getElementById("heroEditorModal");
  const closeHeroEditorBtn = document.getElementById("closeHeroEditorBtn");
  const heroEditorForm = document.getElementById("heroEditorForm");
  const heEyebrowInput = document.getElementById("heEyebrowInput");
  const heGreetingInput = document.getElementById("heGreetingInput");
  const heNameInput = document.getElementById("heNameInput");
  const heSubtitleInput = document.getElementById("heSubtitleInput");
  const heCancelBtn = document.getElementById("heCancelBtn");

  const openProfileEditorBtn = document.getElementById("openProfileEditorBtn");
  const openJourneyEditorBtn = document.getElementById("openJourneyEditorBtn");
  const profileEditorModal = document.getElementById("profileEditorModal");
  const closeProfileEditorBtn = document.getElementById("closeProfileEditorBtn");
  const profileEditorForm = document.getElementById("profileEditorForm");
  const pfPhotoPreview = document.getElementById("pfPhotoPreview");
  const pfUploadPhotoBtn = document.getElementById("pfUploadPhotoBtn");
  const pfPhotoFileInput = document.getElementById("pfPhotoFileInput");
  const pfBioInput = document.getElementById("pfBioInput");
  const pfAddSkillGroupBtn = document.getElementById("pfAddSkillGroupBtn");
  const pfSkillGroupsList = document.getElementById("pfSkillGroupsList");
  const pfUploadCvBtn = document.getElementById("pfUploadCvBtn");
  const pfCvFileInput = document.getElementById("pfCvFileInput");
  const pfCvFileNameLabel = document.getElementById("pfCvFileNameLabel");
  const pfAddRowBtn = document.getElementById("pfAddRowBtn");
  const pfRowsList = document.getElementById("pfRowsList");
  const pfJourneyBlock = document.getElementById("pfJourneyBlock");
  const pfAddJourneyBtn = document.getElementById("pfAddJourneyBtn");
  const pfJourneyList = document.getElementById("pfJourneyList");
  const pfCancelBtn = document.getElementById("pfCancelBtn");

  // State
  let isAdmin = false;
  let editingProjectId = null;
  let editorIsHidden = false;

  function updateHideToggleUI() {
    if (!edToggleHideBtn) return;
    edToggleHideBtn.classList.toggle("is-hidden-state", editorIsHidden);
    edToggleHideBtn.setAttribute("aria-pressed", String(editorIsHidden));
    edToggleHideBtn.textContent = editorIsHidden
      ? "⊘ HIDDEN (CLICK TO SHOW)"
      : "👁 HIDE PROJECT";
  }

  edToggleHideBtn?.addEventListener("click", () => {
    editorIsHidden = !editorIsHidden;
    updateHideToggleUI();
  });
  let editorTags = [];
  let editorCategories = [];
  let editorSelectedCategories = [];
  let editorMedia = [];
  let editorCoverIndex = 0;
  let editorSpecs = [];
  let editorRelatedIds = [];
  let draggedMediaIdx = null;
  let pendingPosterMediaIdx = null;

  const DEFAULT_CATEGORIES = [
    { id: "3d-models", label: "3D Model" },
    { id: "3d-renders", label: "3D Render" },
    { id: "2d-art", label: "2D Art" },
    { id: "game-projects", label: "Game Project" },
  ];

  function getCategoryDisplayLabel(catId) {
    const found = DEFAULT_CATEGORIES.find((c) => c.id === catId);
    return found ? found.label : catId;
  }

  function collectAllKnownCategories() {
    const map = new Map(DEFAULT_CATEGORIES.map((c) => [c.id, c.label]));
    for (const p of getProjects() || []) {
      const cats =
        Array.isArray(p.categories) && p.categories.length > 0
          ? p.categories
          : p.category
          ? [p.category]
          : [];
      for (const c of cats) {
        if (c && !map.has(c)) map.set(c, getCategoryDisplayLabel(c));
      }
    }
    for (const c of editorSelectedCategories) {
      if (c && !map.has(c)) map.set(c, getCategoryDisplayLabel(c));
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }

  function renderCategoryCheckboxes() {
    if (!edCategoryGroup) return;
    editorCategories = collectAllKnownCategories();
    edCategoryGroup.innerHTML = editorCategories
      .map((cat) => {
        const checked = editorSelectedCategories.includes(cat.id);
        return `
          <label class="cat-check-chip">
            <input type="checkbox" name="edCategory" value="${cat.id.replace(/"/g, "&quot;")}" ${checked ? "checked" : ""} />
            <span>${cat.label}</span>
          </label>
        `;
      })
      .join("");
  }

  edCategoryGroup?.addEventListener("change", () => {
    editorSelectedCategories = Array.from(
      edCategoryGroup.querySelectorAll('input[name="edCategory"]:checked')
    ).map((cb) => cb.value);
  });

  function addNewCategoryFromInput() {
    const raw = (edNewCategoryInput?.value || "").trim();
    if (!raw) return;
    // Match existing category case-insensitively to avoid duplicates
    const existing = collectAllKnownCategories().find(
      (c) => c.label.toLowerCase() === raw.toLowerCase() || c.id.toLowerCase() === raw.toLowerCase()
    );
    const targetId = existing ? existing.id : raw;
    if (!editorSelectedCategories.includes(targetId)) {
      editorSelectedCategories.push(targetId);
    }
    edNewCategoryInput.value = "";
    renderCategoryCheckboxes();
  }

  edAddCategoryBtn?.addEventListener("click", addNewCategoryFromInput);
  edNewCategoryInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addNewCategoryFromInput();
    }
  });

  // Profile Editor Draft State
  let pfDraftPhoto = "";
  let pfDraftCvUrl = "";
  let pfDraftCvFileName = "Huynh-Thinh-CV.pdf";
  let pfDraftRows = [];
  let pfDraftSkillGroups = [];
  let pfDraftJourney = [];

  /* ---------- Auth UI ---------- */
  function syncAuthUI() {
    if (openLoginBtn) openLoginBtn.hidden = isAdmin;
    if (openNewPostBtn) openNewPostBtn.hidden = !isAdmin;
    if (logoutBtn) logoutBtn.hidden = !isAdmin;
    if (openProfileEditorBtn) openProfileEditorBtn.hidden = !isAdmin;
    if (openJourneyEditorBtn) openJourneyEditorBtn.hidden = !isAdmin;
    if (openHeroEditorBtn) openHeroEditorBtn.hidden = !isAdmin;
    onAuthChange(isAdmin);
  }

  function openLoginModal() {
    if (!loginModal) return;
    if (loginError) loginError.hidden = true;
    loginForm?.reset();

    // Adapt login hint & input placeholder based on Cloud vs Local mode
    const hintBox = loginForm?.querySelector(".form-hint-box");
    const firstLabel = loginForm?.querySelector(".form-label");
    if (isSupabaseConfigured()) {
      if (firstLabel) firstLabel.textContent = "ADMIN EMAIL";
      if (loginUserInput) {
        loginUserInput.type = "email";
        loginUserInput.placeholder = "admin@example.com";
      }
      if (hintBox) hintBox.hidden = true;
    } else {
      if (hintBox) hintBox.hidden = false;
      if (loginUserInput) {
        loginUserInput.type = "text";
        loginUserInput.placeholder = "admin";
      }
    }

    loginModal.hidden = false;
    document.body.style.overflow = "hidden";
    setTimeout(() => loginUserInput?.focus(), 40);
  }

  function closeLoginModal() {
    if (!loginModal) return;
    loginModal.hidden = true;
    document.body.style.overflow = "";
  }

  openLoginBtn?.addEventListener("click", openLoginModal);
  closeLoginModalBtn?.addEventListener("click", closeLoginModal);
  loginModal?.addEventListener("click", (e) => {
    if (e.target === loginModal) closeLoginModal();
  });

  loginForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const u = (loginUserInput?.value || "").trim();
    const p = (loginPassInput?.value || "").trim();
    const submitBtn = loginForm.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    const result = await signInAdmin(u, p);
    if (submitBtn) submitBtn.disabled = false;

    if (result.ok) {
      isAdmin = true;
      closeLoginModal();
      syncAuthUI();
    } else if (loginError) {
      loginError.textContent = result.error || "Invalid credentials.";
      loginError.hidden = false;
    }
  });

  logoutBtn?.addEventListener("click", async () => {
    await signOutAdmin();
    isAdmin = false;
    syncAuthUI();
  });

  /* ---------- Tags UI ---------- */
  function renderTagsUI() {
    if (edTagPresets) {
      edTagPresets.innerHTML = PRESET_TAGS.map((tag) => {
        const selected = editorTags.includes(tag);
        return `<button type="button" class="tag-preset-btn ${selected ? "is-selected" : ""}" data-preset-tag="${tag}">${selected ? "✓ " : "+ "}${tag}</button>`;
      }).join("");
    }

    if (edSelectedTags) {
      edSelectedTags.innerHTML = editorTags
        .map(
          (tag, idx) => `
            <span class="selected-tag-chip">
              <span>${tag}</span>
              <button type="button" data-remove-tag="${idx}" aria-label="Xóa tag ${tag}">×</button>
            </span>
          `
        )
        .join("");
    }
  }

  edTagPresets?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-preset-tag]");
    if (!btn) return;
    const tag = btn.dataset.presetTag;
    if (editorTags.includes(tag)) {
      editorTags = editorTags.filter((t) => t !== tag);
    } else {
      editorTags.push(tag);
    }
    renderTagsUI();
  });

  function addCustomTag() {
    const raw = (edCustomTagInput?.value || "").trim();
    if (!raw) return;
    if (!editorTags.includes(raw)) {
      editorTags.push(raw);
      renderTagsUI();
    }
    edCustomTagInput.value = "";
  }

  edAddTagBtn?.addEventListener("click", addCustomTag);
  edCustomTagInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addCustomTag();
    }
  });

  edSelectedTags?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-remove-tag]");
    if (!btn) return;
    editorTags.splice(Number(btn.dataset.removeTag), 1);
    renderTagsUI();
  });

  /* ---------- Media Uploader UI ---------- */
  function renderMediaList() {
    if (!edMediaList) return;
    if (editorMedia.length === 0) {
      edMediaList.innerHTML = `<div class="form-hint-box">Chưa có ảnh hoặc video nào. Hãy bấm <strong>+ TẢI ẢNH TỪ MÁY</strong> hoặc <strong>+ TẢI VIDEO</strong> ở trên.</div>`;
      return;
    }

    if (editorCoverIndex >= editorMedia.length) editorCoverIndex = 0;

    edMediaList.innerHTML = editorMedia
      .map((item, idx) => {
        const isCover = idx === editorCoverIndex;
        let previewHtml = "";
        if (item.type === "image") {
          previewHtml = `<img src="${item.src}" alt="" />`;
        } else if (item.poster) {
          previewHtml = `<img src="${item.poster}" alt="" />`;
        } else if (item.type === "video") {
          previewHtml = `<video src="${item.src}" muted playsinline></video>`;
        } else if (item.type === "youtube") {
          previewHtml = `<img src="https://img.youtube.com/vi/${item.youtubeId}/hqdefault.jpg" alt="" />`;
        } else if (item.type === "game") {
          previewHtml = `<div style="color:#d5cfb9;font-family:monospace;font-size:11px;letter-spacing:0.08em;text-align:center;padding:8px">▶ PLAYABLE WEB GAME</div>`;
        } else {
          previewHtml = `<img src="./assets/images/project-mech.svg" alt="" />`;
        }

        const typeLabel =
          item.type === "image"
            ? "IMG"
            : item.type === "youtube"
            ? "YOUTUBE"
            : item.type === "game"
            ? "GAME"
            : "VIDEO";

        const canSetPoster = item.type !== "image";

        return `
          <div class="editor-media-item ${isCover ? "is-cover" : ""}" data-media-row="${idx}" draggable="true">
            <div class="editor-media-dragbar">
              <span>⋮⋮ KÉO ĐỔI VỊ TRÍ</span>
              <span>#${String(idx + 1).padStart(2, "0")}</span>
            </div>
            <div class="editor-media-preview">
              ${previewHtml}
              <span class="editor-media-badge">${typeLabel}${isCover ? " · COVER" : ""}</span>
            </div>
            <input
              type="text"
              class="form-input editor-media-caption"
              data-caption-idx="${idx}"
              value="${(item.caption || "").replace(/"/g, "&quot;")}"
              placeholder="Thêm mô tả (tùy chọn, để trống sẽ ẩn)..."
            />
            ${
              canSetPoster
                ? `<button type="button" class="grid-hud-btn" data-set-poster="${idx}">
                    ${item.poster ? "✎ ĐỔI ẢNH XEM TRƯỚC" : "+ CHỌN ẢNH XEM TRƯỚC"}
                  </button>`
                : ""
            }
            <div class="editor-media-actions">
              <button type="button" class="grid-hud-btn ${isCover ? "is-active" : ""}" data-set-cover="${idx}">
                ${isCover ? "✓ ẢNH BÌA" : "ĐẶT BÌA"}
              </button>
              <button type="button" class="grid-hud-btn" data-remove-media="${idx}">XÓA</button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  edUploadImageBtn?.addEventListener("click", () => edImageFileInput?.click());
  edUploadVideoBtn?.addEventListener("click", () => edVideoFileInput?.click());

  edImageFileInput?.addEventListener("change", async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const origText = edUploadImageBtn?.textContent;
    if (edUploadImageBtn) {
      edUploadImageBtn.disabled = true;
      edUploadImageBtn.textContent = "UPLOADING...";
    }
    try {
      for (const file of files) {
        const uploadedUrl = await uploadMediaFile(file, "image");
        editorMedia.push({
          type: "image",
          src: uploadedUrl,
          caption: "",
        });
      }
      renderMediaList();
    } catch (err) {
      alert(err.message || "Lỗi tải ảnh lên.");
    } finally {
      if (edUploadImageBtn) {
        edUploadImageBtn.disabled = false;
        edUploadImageBtn.textContent = origText;
      }
      edImageFileInput.value = "";
    }
  });

  edVideoFileInput?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const origText = edUploadVideoBtn?.textContent;
    if (edUploadVideoBtn) {
      edUploadVideoBtn.disabled = true;
      edUploadVideoBtn.textContent = "UPLOADING VIDEO...";
    }
    try {
      const uploadedUrl = await uploadMediaFile(file, "video");
      editorMedia.push({
        type: "video",
        src: uploadedUrl,
        caption: "",
      });
      renderMediaList();
    } catch (err) {
      alert(err.message || "Lỗi tải video lên.");
    } finally {
      if (edUploadVideoBtn) {
        edUploadVideoBtn.disabled = false;
        edUploadVideoBtn.textContent = origText;
      }
      edVideoFileInput.value = "";
    }
  });

  function extractEmbedUrl(rawInput) {
    const raw = (rawInput || "").trim();
    if (!raw) return "";
    // Automatically extract src="..." if user pastes full <iframe ...> embed snippet from itch.io
    const iframeMatch = raw.match(/src=["']([^"']+)["']/i);
    const url = iframeMatch ? iframeMatch[1].trim() : raw;
    return url.replace(/&amp;/g, "&");
  }

  edAddUrlBtn?.addEventListener("click", () => {
    const raw = (edVideoUrlInput?.value || "").trim();
    if (!raw) return;
    const ytId = extractYouTubeId(raw);
    if (ytId) {
      editorMedia.push({
        type: "youtube",
        youtubeId: ytId,
        poster: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`,
        caption: "",
      });
    } else if (/itch\.io\/embed-upload/i.test(raw) || /<iframe/i.test(raw)) {
      const embedUrl = extractEmbedUrl(raw);
      editorMedia.push({
        type: "game",
        src: embedUrl,
        caption: "",
      });
    } else {
      editorMedia.push({
        type: "video",
        src: raw,
        caption: "",
      });
    }
    edVideoUrlInput.value = "";
    renderMediaList();
  });

  edAddGameBtn?.addEventListener("click", () => {
    const embedUrl = extractEmbedUrl(edVideoUrlInput?.value || "");
    if (!embedUrl) {
      alert("Hãy dán link nhúng game itch.io (hoặc nguyên thẻ <iframe> copy từ itch.io) vào ô nhập trước rồi bấm + GẮN GAME.");
      return;
    }
    editorMedia.push({
      type: "game",
      src: embedUrl,
      caption: "",
    });
    edVideoUrlInput.value = "";
    renderMediaList();
  });

  async function handleDroppedFiles(fileList) {
    const files = Array.from(fileList || []).filter(
      (f) => f.type.startsWith("image/") || f.type.startsWith("video/")
    );
    if (!files.length) return;

    const defaultMsg = "↓ KÉO THẢ ẢNH HOẶC VIDEO TỪ THƯ MỤC VÀO ĐÂY ĐỂ TẢI LÊN";
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const isVideo = file.type.startsWith("video/");
        if (edDropzoneText) {
          edDropzoneText.textContent = `ĐANG TẢI LÊN ${i + 1} / ${files.length}: ${file.name}...`;
        }
        const uploadedUrl = await uploadMediaFile(file, isVideo ? "video" : "image");
        editorMedia.push({
          type: isVideo ? "video" : "image",
          src: uploadedUrl,
          caption: "",
        });
        renderMediaList();
      }
    } catch (err) {
      alert(err.message || "Lỗi tải tệp lên.");
    } finally {
      if (edDropzoneText) edDropzoneText.textContent = defaultMsg;
    }
  }

  // Clicking dropzone opens image picker too
  edMediaDropzone?.addEventListener("click", () => edImageFileInput?.click());

  // Drag & Drop external files from Windows Explorer into dropzone or media list
  const fileDropTargets = [edMediaDropzone, edMediaList].filter(Boolean);
  fileDropTargets.forEach((zone) => {
    zone.addEventListener("dragover", (e) => {
      if (draggedMediaIdx !== null) return;
      if (!e.dataTransfer?.types?.includes("Files")) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      edMediaDropzone?.classList.add("is-file-dragover");
    });

    zone.addEventListener("dragleave", (e) => {
      if (draggedMediaIdx !== null) return;
      if (!zone.contains(e.relatedTarget)) {
        edMediaDropzone?.classList.remove("is-file-dragover");
      }
    });

    zone.addEventListener("drop", async (e) => {
      if (draggedMediaIdx !== null) return;
      if (!e.dataTransfer?.files?.length) return;
      e.preventDefault();
      edMediaDropzone?.classList.remove("is-file-dragover");
      await handleDroppedFiles(e.dataTransfer.files);
    });
  });

  // Prevent browser from navigating away if file is dropped anywhere inside open editor modal
  editorModal?.addEventListener("dragover", (e) => {
    if (draggedMediaIdx === null && e.dataTransfer?.types?.includes("Files")) {
      e.preventDefault();
    }
  });
  editorModal?.addEventListener("drop", (e) => {
    if (draggedMediaIdx === null && e.dataTransfer?.files?.length) {
      e.preventDefault();
    }
  });

  // Drag & Drop Reordering for Media Items
  edMediaList?.addEventListener("dragstart", (e) => {
    if (e.target.closest("input, button")) {
      e.preventDefault();
      return;
    }
    const row = e.target.closest("[data-media-row]");
    if (!row) return;
    draggedMediaIdx = Number(row.dataset.mediaRow);
    row.classList.add("is-dragging");
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", String(draggedMediaIdx));
    }
  });

  edMediaList?.addEventListener("dragover", (e) => {
    if (draggedMediaIdx === null) return;
    const row = e.target.closest("[data-media-row]");
    if (!row) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "move";

    edMediaList
      .querySelectorAll(".editor-media-item.is-drag-over")
      .forEach((el) => {
        if (el !== row) el.classList.remove("is-drag-over");
      });

    if (Number(row.dataset.mediaRow) !== draggedMediaIdx) {
      row.classList.add("is-drag-over");
    }
  });

  edMediaList?.addEventListener("dragleave", (e) => {
    const row = e.target.closest("[data-media-row]");
    if (row && !row.contains(e.relatedTarget)) {
      row.classList.remove("is-drag-over");
    }
  });

  edMediaList?.addEventListener("drop", (e) => {
    if (draggedMediaIdx === null) return;
    const targetRow = e.target.closest("[data-media-row]");
    if (!targetRow) return;
    e.preventDefault();
    const targetIdx = Number(targetRow.dataset.mediaRow);
    if (targetIdx === draggedMediaIdx) return;

    const currentCoverItem = editorMedia[editorCoverIndex];
    const [moved] = editorMedia.splice(draggedMediaIdx, 1);
    editorMedia.splice(targetIdx, 0, moved);
    editorCoverIndex = Math.max(0, editorMedia.indexOf(currentCoverItem));
    draggedMediaIdx = null;
    renderMediaList();
  });

  edMediaList?.addEventListener("dragend", () => {
    draggedMediaIdx = null;
    edMediaList
      .querySelectorAll(".editor-media-item.is-dragging, .editor-media-item.is-drag-over")
      .forEach((el) => el.classList.remove("is-dragging", "is-drag-over"));
  });

  edPosterFileInput?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file || pendingPosterMediaIdx === null) return;
    const targetIdx = pendingPosterMediaIdx;
    const posterBtn = edMediaList?.querySelector(`[data-set-poster="${targetIdx}"]`);
    const origText = posterBtn?.textContent;
    if (posterBtn) {
      posterBtn.disabled = true;
      posterBtn.textContent = "UPLOADING...";
    }
    try {
      const uploadedUrl = await uploadMediaFile(file, "image");
      if (editorMedia[targetIdx]) {
        editorMedia[targetIdx].poster = uploadedUrl;
        renderMediaList();
      }
    } catch (err) {
      alert(err.message || "Lỗi tải ảnh xem trước.");
      if (posterBtn) {
        posterBtn.disabled = false;
        posterBtn.textContent = origText;
      }
    } finally {
      pendingPosterMediaIdx = null;
      edPosterFileInput.value = "";
    }
  });

  edMediaList?.addEventListener("click", (e) => {
    const posterBtn = e.target.closest("[data-set-poster]");
    if (posterBtn) {
      pendingPosterMediaIdx = Number(posterBtn.dataset.setPoster);
      edPosterFileInput?.click();
      return;
    }
    const coverBtn = e.target.closest("[data-set-cover]");
    if (coverBtn) {
      editorCoverIndex = Number(coverBtn.dataset.setCover);
      renderMediaList();
      return;
    }
    const removeBtn = e.target.closest("[data-remove-media]");
    if (removeBtn) {
      const idx = Number(removeBtn.dataset.removeMedia);
      editorMedia.splice(idx, 1);
      if (editorCoverIndex >= editorMedia.length) editorCoverIndex = 0;
      renderMediaList();
    }
  });

  edMediaList?.addEventListener("input", (e) => {
    const capInput = e.target.closest("[data-caption-idx]");
    if (!capInput) return;
    const idx = Number(capInput.dataset.captionIdx);
    if (editorMedia[idx]) editorMedia[idx].caption = capInput.value;
  });

  /* ---------- Rich Text Editor Toolbar ---------- */
  rteToolbar?.addEventListener("mousedown", (e) => {
    // Keep text selection active when clicking toolbar buttons
    if (e.target.closest("button")) e.preventDefault();
  });

  rteToolbar?.addEventListener("click", (e) => {
    const cmdBtn = e.target.closest("[data-cmd]");
    if (cmdBtn) {
      edRichContent?.focus();
      document.execCommand(cmdBtn.dataset.cmd, false, null);
      return;
    }
    const colorBtn = e.target.closest("[data-forecolor]");
    if (colorBtn) {
      edRichContent?.focus();
      document.execCommand("foreColor", false, colorBtn.dataset.forecolor);
    }
  });

  rteFontSize?.addEventListener("change", () => {
    edRichContent?.focus();
    document.execCommand("fontSize", false, rteFontSize.value);
  });

  rteCustomColor?.addEventListener("input", () => {
    edRichContent?.focus();
    document.execCommand("foreColor", false, rteCustomColor.value);
  });

  /* ---------- Software & Technical Specs UI ---------- */
  function renderSpecsUI() {
    if (!edSpecsList) return;
    edSpecsList.innerHTML = editorSpecs
      .map(
        (spec, idx) => `
          <div class="editor-spec-row">
            <input type="text" class="form-input" data-spec-label="${idx}" value="${(spec.label || "").replace(/"/g, "&quot;")}" placeholder="VD: Phần mềm" />
            <input type="text" class="form-input" data-spec-value="${idx}" value="${(spec.value || "").replace(/"/g, "&quot;")}" placeholder="VD: Blender, Substance 3D" />
            <button type="button" class="grid-hud-btn" data-remove-spec="${idx}" aria-label="Xóa thông số">×</button>
          </div>
        `
      )
      .join("");
  }

  edAddSpecBtn?.addEventListener("click", () => {
    editorSpecs.push({ label: "", value: "" });
    renderSpecsUI();
  });

  edSpecsList?.addEventListener("input", (e) => {
    const labelInput = e.target.closest("[data-spec-label]");
    if (labelInput) {
      editorSpecs[Number(labelInput.dataset.specLabel)].label = labelInput.value;
      return;
    }
    const valInput = e.target.closest("[data-spec-value]");
    if (valInput) {
      editorSpecs[Number(valInput.dataset.specValue)].value = valInput.value;
    }
  });

  edSpecsList?.addEventListener("click", (e) => {
    const removeBtn = e.target.closest("[data-remove-spec]");
    if (!removeBtn) return;
    editorSpecs.splice(Number(removeBtn.dataset.removeSpec), 1);
    renderSpecsUI();
  });

  /* ---------- Related Projects Picker (2-Way Bidirectional) ---------- */
  function renderRelatedPicker() {
    if (!edRelatedList) return;
    const allProjects = getProjects() || [];
    const others = allProjects.filter((p) => p.id !== editingProjectId);

    if (others.length === 0) {
      edRelatedList.innerHTML = `<div class="form-hint-box" style="grid-column:1/-1">Chưa có dự án nào khác để liên kết.</div>`;
      return;
    }

    edRelatedList.innerHTML = others
      .map((p) => {
        const checked = editorRelatedIds.includes(p.id);
        const catText = (
          Array.isArray(p.categories) && p.categories.length
            ? p.categories
            : [p.category || "3d-models"]
        ).join(" · ");
        return `
          <label class="ed-related-option">
            <input type="checkbox" name="edRelated" value="${p.id}" ${checked ? "checked" : ""} />
            <img src="${p.cover || "./assets/images/project-mech.svg"}" alt="" />
            <span class="ed-related-option-info">
              <span class="ed-related-option-title">${p.title}</span>
              <span class="ed-related-option-cat">${catText}</span>
            </span>
          </label>
        `;
      })
      .join("");
  }

  /* ---------- Open / Close Editor ---------- */
  function openEditor(project = null) {
    if (!editorModal) return;
    editingProjectId = project ? project.id : null;
    editorIsHidden = Boolean(project?.hidden);
    updateHideToggleUI();

    if (editorModeBadge) {
      editorModeBadge.textContent = project
        ? "EDITOR // CHỈNH SỬA BÀI VIẾT"
        : "EDITOR // TẠO BÀI VIẾT MỚI";
    }
    if (editorModalTitle) {
      editorModalTitle.textContent = project ? project.title.toUpperCase() : "ĐĂNG DỰ ÁN MỚI";
    }

    edTitle.value = project?.title || "";
    editorSelectedCategories =
      Array.isArray(project?.categories) && project.categories.length > 0
        ? [...project.categories]
        : project?.category
        ? [project.category]
        : ["3d-models"];
    if (edNewCategoryInput) edNewCategoryInput.value = "";
    renderCategoryCheckboxes();
    edSubtitle.value = project?.subtitle || "";

    // Tags
    if (project?.tags && Array.isArray(project.tags)) {
      editorTags = [...project.tags];
    } else if (project?.tag) {
      editorTags = project.tag
        .split("·")
        .map((s) => s.trim())
        .filter(Boolean);
    } else {
      editorTags = ["Blender"];
    }
    renderTagsUI();

    // Media
    editorMedia = project?.media ? structuredClone(project.media) : [];
    editorCoverIndex = 0;
    if (project?.cover) {
      const foundCoverIdx = editorMedia.findIndex(
        (m) => m.src === project.cover || m.poster === project.cover
      );
      if (foundCoverIdx >= 0) editorCoverIndex = foundCoverIdx;
    }
    renderMediaList();

    // Rich Content
    if (project?.descriptionHtml) {
      edRichContent.innerHTML = project.descriptionHtml;
    } else if (Array.isArray(project?.description)) {
      edRichContent.innerHTML = project.description.map((p) => `<p>${p}</p>`).join("");
    } else {
      edRichContent.innerHTML = "";
    }

    // Specs
    editorSpecs = project?.specs
      ? structuredClone(project.specs)
      : [
          { label: "Phần mềm", value: "Blender, Substance 3D" },
          { label: "Polycount / Engine", value: "" },
          { label: "Năm", value: String(new Date().getFullYear()) },
        ];
    renderSpecsUI();

    // Related Projects (include both direct relatedIds & reverse links)
    const allProjects = getProjects() || [];
    const directIds = Array.isArray(project?.relatedIds) ? project.relatedIds : [];
    const reverseIds = project
      ? allProjects
          .filter((p) => p.id !== project.id && Array.isArray(p.relatedIds) && p.relatedIds.includes(project.id))
          .map((p) => p.id)
      : [];
    editorRelatedIds = Array.from(new Set([...directIds, ...reverseIds]));
    renderRelatedPicker();

    editorModal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeEditor() {
    if (!editorModal) return;
    editorModal.hidden = true;
    document.body.style.overflow = "";
  }

  openNewPostBtn?.addEventListener("click", () => openEditor(null));
  closeEditorModalBtn?.addEventListener("click", closeEditor);
  edCancelBtn?.addEventListener("click", closeEditor);
  editorModal?.addEventListener("click", (e) => {
    if (e.target === editorModal) closeEditor();
  });

  // Save Post (Create or Update)
  postEditorForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = edTitle.value.trim();
    if (!title) return;

    const cleanSpecs = editorSpecs
      .map((s) => ({ label: s.label.trim(), value: s.value.trim() }))
      .filter((s) => s.label && s.value);

    const mediaToSave =
      editorMedia.length > 0
        ? editorMedia
        : [
            {
              type: "image",
              src: "./assets/images/project-mech.svg",
              caption: "",
            },
          ];

    const coverItem = mediaToSave[editorCoverIndex] || mediaToSave[0];
    const coverSrc =
      coverItem.type === "image"
        ? coverItem.src
        : coverItem.poster ||
          (coverItem.youtubeId
            ? `https://img.youtube.com/vi/${coverItem.youtubeId}/hqdefault.jpg`
            : "./assets/images/project-mech.svg");

    const selectedCategories = edCategoryGroup
      ? Array.from(edCategoryGroup.querySelectorAll('input[name="edCategory"]:checked')).map(
          (cb) => cb.value
        )
      : ["3d-models"];

    if (selectedCategories.length === 0) {
      alert("Vui lòng chọn hoặc tạo ít nhất 1 danh mục.");
      return;
    }

    const tagLine =
      editorTags.length > 0
        ? editorTags.join(" · ")
        : selectedCategories.map((c) => getCategoryDisplayLabel(c)).join(" · ");

    const cleanHtml = sanitizeRichHtml(edRichContent.innerHTML);

    const selectedRelatedIds = edRelatedList
      ? Array.from(edRelatedList.querySelectorAll('input[name="edRelated"]:checked')).map(
          (cb) => cb.value
        )
      : [];

    const projectId = editingProjectId || `proj-${Date.now()}`;

    const newProject = {
      id: projectId,
      title,
      tag: tagLine,
      tags: [...editorTags],
      category: selectedCategories[0],
      categories: selectedCategories,
      relatedIds: selectedRelatedIds,
      cover: coverSrc,
      subtitle: edSubtitle.value.trim() || "Dự án 3D & Game cá nhân.",
      descriptionHtml: cleanHtml || "<p>Chưa có mô tả chi tiết.</p>",
      description: [edRichContent.textContent.trim() || "Chưa có mô tả chi tiết."],
      specs: cleanSpecs.length ? cleanSpecs : [{ label: "Năm", value: String(new Date().getFullYear()) }],
      media: mediaToSave,
      hidden: editorIsHidden,
    };

    const list = [...getProjects()];
    if (editingProjectId) {
      const idx = list.findIndex((p) => p.id === editingProjectId);
      if (idx >= 0) list[idx] = newProject;
    } else {
      list.unshift(newProject);
    }

    // Sync 2-way (bidirectional) links on all other projects
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (p.id === projectId) continue;
      const prevLinks = Array.isArray(p.relatedIds) ? p.relatedIds : [];
      const shouldLink = selectedRelatedIds.includes(p.id);
      if (shouldLink && !prevLinks.includes(projectId)) {
        list[i] = { ...p, relatedIds: [...prevLinks, projectId] };
      } else if (!shouldLink && prevLinks.includes(projectId)) {
        list[i] = { ...p, relatedIds: prevLinks.filter((rid) => rid !== projectId) };
      }
    }

    await onProjectsChange(list);
    closeEditor();
  });

  // Export JSON Backup
  edExportJsonBtn?.addEventListener("click", () => {
    const dataStr = JSON.stringify(getProjects(), null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "portfolio-projects-backup.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  /* ---------- Profile & Career Journey Editor ---------- */
  function renderProfileSkillGroups() {
    if (!pfSkillGroupsList) return;
    if (pfDraftSkillGroups.length === 0) {
      pfSkillGroupsList.innerHTML = `<div class="form-hint-box">Chưa có nhóm kỹ năng nào. Bấm <strong>+ THÊM NHÓM</strong> ở trên.</div>`;
      return;
    }
    pfSkillGroupsList.innerHTML = pfDraftSkillGroups
      .map(
        (group, idx) => `
          <div class="pf-skill-group-card" data-pf-sg-idx="${idx}">
            <div class="pf-skill-group-head">
              <input
                type="text"
                class="form-input"
                data-pf-sg-title="${idx}"
                value="${(group.title || "").replace(/"/g, "&quot;")}"
                placeholder="Tên nhóm (VD: GAME DEVELOPMENT, 3D ART & MODELING...)"
              />
              <div class="pf-journey-btns">
                <button type="button" class="grid-hud-btn" data-pf-sg-up="${idx}" ${idx === 0 ? "disabled" : ""}>↑</button>
                <button type="button" class="grid-hud-btn" data-pf-sg-down="${idx}" ${idx === pfDraftSkillGroups.length - 1 ? "disabled" : ""}>↓</button>
                <button type="button" class="grid-hud-btn" data-pf-sg-del="${idx}">×</button>
              </div>
            </div>
            <input
              type="text"
              class="form-input"
              data-pf-sg-items="${idx}"
              value="${(group.itemsText ?? (group.items || []).join(", ")).replace(/"/g, "&quot;")}"
              placeholder="Các kỹ năng cách nhau bởi dấu phẩy (VD: Unity, C#, NavMesh AI, Git...)"
            />
          </div>
        `
      )
      .join("");
  }

  function renderProfileRows() {
    if (!pfRowsList) return;
    pfRowsList.innerHTML = pfDraftRows
      .map(
        (row, idx) => `
          <div class="editor-spec-row">
            <input type="text" class="form-input" data-pf-row-label="${idx}" value="${(row.label || "").replace(/"/g, "&quot;")}" placeholder="VD: Học vấn" />
            <input type="text" class="form-input" data-pf-row-value="${idx}" value="${(row.value || "").replace(/"/g, "&quot;")}" placeholder="VD: Đại học ..." />
            <button type="button" class="grid-hud-btn" data-pf-row-del="${idx}" aria-label="Xóa dòng">×</button>
          </div>
        `
      )
      .join("");
  }

  function renderProfileJourney() {
    if (!pfJourneyList) return;
    pfJourneyList.innerHTML = pfDraftJourney
      .map(
        (item, idx) => `
          <div class="pf-journey-card" data-pf-j-idx="${idx}">
            <div class="pf-journey-top">
              <input type="text" class="form-input" data-pf-j-field="period" value="${(item.period || "").replace(/"/g, "&quot;")}" placeholder="Giai đoạn (VD: 2025 — HIỆN TẠI)" />
              <input type="text" class="form-input" data-pf-j-field="role" value="${(item.role || "").replace(/"/g, "&quot;")}" placeholder="Vị trí / Vai trò" />
              <input type="text" class="form-input" data-pf-j-field="org" value="${(item.org || "").replace(/"/g, "&quot;")}" placeholder="Công ty / Dự án / Trường" />
            </div>
            <textarea class="form-input form-textarea" rows="2" data-pf-j-field="description" placeholder="Mô tả công việc...">${item.description || ""}</textarea>
            <div class="pf-journey-foot">
              <label class="pf-checkbox-label">
                <input type="checkbox" data-pf-j-current="${idx}" ${item.current ? "checked" : ""} />
                <span>Mốc hiện tại (tô đậm nút timeline)</span>
              </label>
              <div class="pf-journey-btns">
                <button type="button" class="grid-hud-btn" data-pf-j-up="${idx}" ${idx === 0 ? "disabled" : ""}>↑</button>
                <button type="button" class="grid-hud-btn" data-pf-j-down="${idx}" ${idx === pfDraftJourney.length - 1 ? "disabled" : ""}>↓</button>
                <button type="button" class="grid-hud-btn" data-pf-j-del="${idx}">× XÓA</button>
              </div>
            </div>
          </div>
        `
      )
      .join("");
  }

  function openProfileEditor(focusJourney = false) {
    if (!profileEditorModal || !getProfileData) return;
    const data = getProfileData();
    pfDraftPhoto = data.about.photo || "./assets/images/avatar-placeholder.svg";
    pfDraftCvUrl = data.about.cvUrl || "";
    pfDraftCvFileName = data.about.cvFileName || "Huynh-Thinh-CV.pdf";
    pfDraftRows = structuredClone(data.about.rows || []);
    if (Array.isArray(data.about.skillGroups) && data.about.skillGroups.length > 0) {
      pfDraftSkillGroups = data.about.skillGroups.map((g) => ({
        title: g.title || "",
        items: [...(g.items || [])],
        itemsText: (g.items || []).join(", "),
      }));
    } else if (Array.isArray(data.about.skills) && data.about.skills.length > 0) {
      pfDraftSkillGroups = [
        {
          title: "TOOLS & SKILLS",
          items: [...data.about.skills],
          itemsText: data.about.skills.join(", "),
        },
      ];
    } else {
      pfDraftSkillGroups = [];
    }
    pfDraftJourney = structuredClone(data.journey || []);

    if (pfPhotoPreview) pfPhotoPreview.src = pfDraftPhoto;
    if (pfBioInput) pfBioInput.value = data.about.bio || "";
    if (pfCvFileNameLabel) {
      pfCvFileNameLabel.textContent = pfDraftCvUrl
        ? `✓ ${pfDraftCvFileName}`
        : "Chưa tải file CV";
    }

    renderProfileSkillGroups();
    renderProfileRows();
    renderProfileJourney();

    profileEditorModal.hidden = false;
    document.body.style.overflow = "hidden";

    if (focusJourney && pfJourneyBlock) {
      setTimeout(() => pfJourneyBlock.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    }
  }

  function closeProfileEditor() {
    if (!profileEditorModal) return;
    profileEditorModal.hidden = true;
    document.body.style.overflow = "";
  }

  openProfileEditorBtn?.addEventListener("click", () => openProfileEditor(false));
  openJourneyEditorBtn?.addEventListener("click", () => openProfileEditor(true));
  closeProfileEditorBtn?.addEventListener("click", closeProfileEditor);
  pfCancelBtn?.addEventListener("click", closeProfileEditor);
  profileEditorModal?.addEventListener("click", (e) => {
    if (e.target === profileEditorModal) closeProfileEditor();
  });

  pfUploadPhotoBtn?.addEventListener("click", () => pfPhotoFileInput?.click());
  pfPhotoFileInput?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const origText = pfUploadPhotoBtn?.textContent;
    if (pfUploadPhotoBtn) {
      pfUploadPhotoBtn.disabled = true;
      pfUploadPhotoBtn.textContent = "UPLOADING...";
    }
    try {
      pfDraftPhoto = await uploadMediaFile(file, "image");
      if (pfPhotoPreview) pfPhotoPreview.src = pfDraftPhoto;
    } catch (err) {
      alert(err.message || "Lỗi tải ảnh chân dung.");
    } finally {
      if (pfUploadPhotoBtn) {
        pfUploadPhotoBtn.disabled = false;
        pfUploadPhotoBtn.textContent = origText;
      }
      pfPhotoFileInput.value = "";
    }
  });

  pfUploadCvBtn?.addEventListener("click", () => pfCvFileInput?.click());
  pfCvFileInput?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const origText = pfUploadCvBtn?.textContent;
    if (pfUploadCvBtn) {
      pfUploadCvBtn.disabled = true;
      pfUploadCvBtn.textContent = "UPLOADING PDF...";
    }
    try {
      // Lưu trực tiếp PDF (<= 5MB) dạng DataURL trong Supabase để tránh lỗi 401 ACL chặn PDF của Cloudinary
      if (file.size <= 5 * 1024 * 1024) {
        pfDraftCvUrl = await fileToDataURL(file);
      } else {
        pfDraftCvUrl = await uploadMediaFile(file, "raw");
      }
      pfDraftCvFileName = file.name || "Huynh-Thinh-CV.pdf";
      if (pfCvFileNameLabel) pfCvFileNameLabel.textContent = `✓ ${pfDraftCvFileName}`;
    } catch (err) {
      alert(err.message || "Lỗi tải file CV.");
    } finally {
      if (pfUploadCvBtn) {
        pfUploadCvBtn.disabled = false;
        pfUploadCvBtn.textContent = origText;
      }
      pfCvFileInput.value = "";
    }
  });

  pfAddSkillGroupBtn?.addEventListener("click", () => {
    pfDraftSkillGroups.push({ title: "", items: [], itemsText: "" });
    renderProfileSkillGroups();
  });

  pfSkillGroupsList?.addEventListener("input", (e) => {
    const tInput = e.target.closest("[data-pf-sg-title]");
    if (tInput) {
      pfDraftSkillGroups[Number(tInput.dataset.pfSgTitle)].title = tInput.value;
      return;
    }
    const iInput = e.target.closest("[data-pf-sg-items]");
    if (iInput) {
      pfDraftSkillGroups[Number(iInput.dataset.pfSgItems)].itemsText = iInput.value;
    }
  });

  pfSkillGroupsList?.addEventListener("click", (e) => {
    const up = e.target.closest("[data-pf-sg-up]");
    if (up) {
      const i = Number(up.dataset.pfSgUp);
      if (i > 0) {
        [pfDraftSkillGroups[i - 1], pfDraftSkillGroups[i]] = [
          pfDraftSkillGroups[i],
          pfDraftSkillGroups[i - 1],
        ];
        renderProfileSkillGroups();
      }
      return;
    }
    const down = e.target.closest("[data-pf-sg-down]");
    if (down) {
      const i = Number(down.dataset.pfSgDown);
      if (i < pfDraftSkillGroups.length - 1) {
        [pfDraftSkillGroups[i], pfDraftSkillGroups[i + 1]] = [
          pfDraftSkillGroups[i + 1],
          pfDraftSkillGroups[i],
        ];
        renderProfileSkillGroups();
      }
      return;
    }
    const del = e.target.closest("[data-pf-sg-del]");
    if (del) {
      pfDraftSkillGroups.splice(Number(del.dataset.pfSgDel), 1);
      renderProfileSkillGroups();
    }
  });

  pfAddRowBtn?.addEventListener("click", () => {
    pfDraftRows.push({ label: "", value: "" });
    renderProfileRows();
  });

  pfRowsList?.addEventListener("input", (e) => {
    const l = e.target.closest("[data-pf-row-label]");
    if (l) {
      pfDraftRows[Number(l.dataset.pfRowLabel)].label = l.value;
      return;
    }
    const v = e.target.closest("[data-pf-row-value]");
    if (v) pfDraftRows[Number(v.dataset.pfRowValue)].value = v.value;
  });

  pfRowsList?.addEventListener("click", (e) => {
    const del = e.target.closest("[data-pf-row-del]");
    if (!del) return;
    pfDraftRows.splice(Number(del.dataset.pfRowDel), 1);
    renderProfileRows();
  });

  pfAddJourneyBtn?.addEventListener("click", () => {
    pfDraftJourney.unshift({
      period: "2026 — HIỆN TẠI",
      role: "",
      org: "",
      description: "",
      current: false,
    });
    renderProfileJourney();
  });

  pfJourneyList?.addEventListener("input", (e) => {
    const card = e.target.closest("[data-pf-j-idx]");
    if (!card) return;
    const idx = Number(card.dataset.pfJIdx);
    const field = e.target.dataset.pfJField;
    if (field && pfDraftJourney[idx]) {
      pfDraftJourney[idx][field] = e.target.value;
    }
  });

  pfJourneyList?.addEventListener("change", (e) => {
    const cb = e.target.closest("[data-pf-j-current]");
    if (!cb) return;
    pfDraftJourney[Number(cb.dataset.pfJCurrent)].current = cb.checked;
  });

  pfJourneyList?.addEventListener("click", (e) => {
    const up = e.target.closest("[data-pf-j-up]");
    if (up) {
      const i = Number(up.dataset.pfJUp);
      if (i > 0) {
        [pfDraftJourney[i - 1], pfDraftJourney[i]] = [pfDraftJourney[i], pfDraftJourney[i - 1]];
        renderProfileJourney();
      }
      return;
    }
    const down = e.target.closest("[data-pf-j-down]");
    if (down) {
      const i = Number(down.dataset.pfJDown);
      if (i < pfDraftJourney.length - 1) {
        [pfDraftJourney[i], pfDraftJourney[i + 1]] = [pfDraftJourney[i + 1], pfDraftJourney[i]];
        renderProfileJourney();
      }
      return;
    }
    const del = e.target.closest("[data-pf-j-del]");
    if (del) {
      pfDraftJourney.splice(Number(del.dataset.pfJDel), 1);
      renderProfileJourney();
    }
  });

  profileEditorForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const cleanRows = pfDraftRows
      .map((r) => ({ label: r.label.trim(), value: r.value.trim() }))
      .filter((r) => r.label && r.value);

    const cleanSkillGroups = pfDraftSkillGroups
      .map((g) => ({
        title: (g.title || "").trim(),
        items: (g.itemsText ?? (g.items || []).join(", "))
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      }))
      .filter((g) => g.title || g.items.length > 0);

    const flatSkills = cleanSkillGroups.flatMap((g) => g.items);

    const cleanJourney = pfDraftJourney
      .map((j) => ({
        period: j.period.trim(),
        role: j.role.trim(),
        org: j.org.trim(),
        description: j.description.trim(),
        current: Boolean(j.current),
      }))
      .filter((j) => j.period || j.role);

    if (onProfileDataChange) {
      const prev = getProfileData ? getProfileData() : {};
      await onProfileDataChange({
        ...prev,
        about: {
          photo: pfDraftPhoto,
          cvUrl: pfDraftCvUrl,
          cvFileName: pfDraftCvFileName,
          rows: cleanRows,
          bio: (pfBioInput?.value || "").trim(),
          skillGroups: cleanSkillGroups,
          skills: flatSkills,
        },
        journey: cleanJourney,
      });
    }
    closeProfileEditor();
  });

  /* ---------- Hero Editor Modal ---------- */
  function openHeroEditor() {
    if (!heroEditorModal || !getProfileData) return;
    const data = getProfileData();
    const hero = data.hero || {};
    const curEyebrow = document.getElementById("heroEyebrowText")?.textContent?.trim() || "";
    const curGreeting = document.querySelector("#heroTitle .hero-greeting-invert")?.textContent?.trim() || "HELLO";
    const curName = document.querySelector("#heroTitle .hero-name-line")?.textContent?.trim() || "I'M THINH";
    const curSubtitle = document.getElementById("heroSubtitle")?.textContent?.trim() || "";

    if (heEyebrowInput) heEyebrowInput.value = hero.eyebrow || curEyebrow;
    if (heGreetingInput) heGreetingInput.value = hero.greeting || curGreeting;
    if (heNameInput) heNameInput.value = hero.name || curName;
    if (heSubtitleInput) heSubtitleInput.value = hero.subtitle || curSubtitle;

    heroEditorModal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeHeroEditor() {
    if (!heroEditorModal) return;
    heroEditorModal.hidden = true;
    document.body.style.overflow = "";
  }

  openHeroEditorBtn?.addEventListener("click", openHeroEditor);
  closeHeroEditorBtn?.addEventListener("click", closeHeroEditor);
  heCancelBtn?.addEventListener("click", closeHeroEditor);
  heroEditorModal?.addEventListener("click", (e) => {
    if (e.target === heroEditorModal) closeHeroEditor();
  });

  heroEditorForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!onProfileDataChange || !getProfileData) return;
    const prev = getProfileData();
    await onProfileDataChange({
      ...prev,
      hero: {
        eyebrow: (heEyebrowInput?.value || "").trim(),
        greeting: (heGreetingInput?.value || "").trim() || "HELLO",
        name: (heNameInput?.value || "").trim() || "I'M THINH",
        subtitle: (heSubtitleInput?.value || "").trim(),
      },
    });
    closeHeroEditor();
  });

  // Escape closes login/editor/profile/hero modals
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (heroEditorModal && !heroEditorModal.hidden) closeHeroEditor();
    else if (profileEditorModal && !profileEditorModal.hidden) closeProfileEditor();
    else if (editorModal && !editorModal.hidden) closeEditor();
    else if (loginModal && !loginModal.hidden) closeLoginModal();
  });

  checkAdminSession().then((loggedIn) => {
    isAdmin = loggedIn;
    syncAuthUI();
  });

  return {
    isAdmin: () => isAdmin,
    openEditProject: (project) => openEditor(project),
  };
}
