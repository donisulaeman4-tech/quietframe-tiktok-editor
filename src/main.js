// Mesin ekspor (FFmpeg) sengaja TIDAK di-import di sini. Modulnya baru dimuat saat
// tombol Ekspor ditekan, supaya upload dan editor tetap jalan walaupun mesin gagal dimuat.

async function fetchFile(file) {
  return new Uint8Array(await file.arrayBuffer());
}

function showFatalBanner(message) {
  try {
    let banner = document.getElementById("quietframeFatal");
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "quietframeFatal";
      banner.setAttribute("role", "alert");
      banner.style.cssText =
        "position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;padding:10px 12px;" +
        "border-radius:10px;background:#7f1d1d;color:#fff;font:12px/1.4 system-ui,sans-serif;" +
        "box-shadow:0 4px 16px rgba(0,0,0,.4);word-break:break-word";
      banner.addEventListener("click", () => banner.remove());
      document.body.appendChild(banner);
    }
    banner.textContent = `Terjadi kesalahan: ${message} (ketuk untuk menutup)`;
  } catch {}
}

window.addEventListener("error", (event) => {
  const message = event.message || "";
  if (!message || message.includes("ResizeObserver")) return;
  showFatalBanner(message);
});

window.addEventListener("unhandledrejection", (event) => {
  const reason = event.reason;
  const name = reason?.name || "";
  if (name === "AbortError" || name === "NotAllowedError") return;
  showFatalBanner(reason?.message || String(reason));
});

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const MAX_DURATION_SECONDS = 60;
const MAX_FILE_MB = 120;
const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;
const APP_VERSION = "1.0.9";
let inlineEditing = false;

const state = {
  file: null,
  mediaType: null,
  mediaExtension: "mp4",
  mediaURL: null,
  outputURL: null,
  sourceDuration: null,
  ffmpeg: null,
  ffmpegReady: false,
  exporting: false,
  stage: 1,
  duration: 15,
  resolution: 720,
  text: "",
  textSize: 32,
  textColor: "#ffffff",
  font: "serif",
  position: "center",
  alignment: "center",
  offset: 0,
  offsetX: 0,
  autoFit: true,
  paragraphGap: 12,
  blurEnabled: false,
  blurStrength: 8,
  filter: "normal",
  brightness: 100,
  contrast: 100,
  saturation: 100,
  temperature: 0,
  dim: 0,
  textShadow: "soft",
  textOutline: "none",
  textAnim: "none",
  trimStart: 0,
  speed: 1,
  loop: true,
  motion: true,
  isBackground: false,
  quotes: [],
  quoteIndex: 0,
  grain: 0,
  vignette: 0,
  fadeOut: true,
  quality: "fast",
  renderStartedAt: 0,
  renderFraction: 0,
  etaSmooth: 0,
  lastError: "",
  outputBlob: null
};

const SAFE_AREA = {
  left: 0.18,
  right: 0.18,
  top: 0.20,
  bottom: 0.20
};

const FONT_MAP = {
  serif: 'Georgia, "Times New Roman", serif',
  clean: "Arial, Helvetica, sans-serif",
  bold: "Arial, Helvetica, sans-serif",
  soft: '"Trebuchet MS", Arial, sans-serif',
  classic: '"Palatino Linotype", Palatino, serif',
  modern: "Arial, Helvetica, sans-serif",
  typewriter: '"Courier New", monospace',
  editorial: "Georgia, serif"
};

const FILTER_MAP = {
  normal: [],
  cinematic: ["eq=contrast=1.15:saturation=0.82:brightness=-0.025"],
  blue: ["colorbalance=bs=0.12:bm=0.04:rs=-0.04"],
  warm: ["colorbalance=rs=0.10:gs=0.035:bs=-0.10"],
  mono: ["hue=s=0", "eq=contrast=1.08"],
  soft: ["eq=contrast=0.92:saturation=0.85:brightness=0.025"],
  deep: ["eq=contrast=1.22:saturation=1.08:brightness=-0.035"],
  golden: ["colorbalance=rs=0.12:gs=0.05:bs=-0.13", "eq=saturation=1.12"],
  night: ["eq=brightness=-0.08:contrast=1.12:saturation=0.75"]
};

const FILTER_PREVIEW = {
  normal: "",
  cinematic: "contrast(1.15) saturate(.82) brightness(.97)",
  blue: "hue-rotate(8deg) saturate(.9)",
  warm: "sepia(.22) saturate(1.12)",
  mono: "grayscale(1) contrast(1.08)",
  soft: "contrast(.92) saturate(.85) brightness(1.025)",
  deep: "contrast(1.22) saturate(1.08) brightness(.965)",
  golden: "sepia(.3) saturate(1.2)",
  night: "brightness(.88) contrast(1.12) saturate(.75)"
};

const videoInput = $("#videoInput");
const uploadButton = $("#uploadButton");
const selectedVideo = $("#selectedVideo");
const videoFileName = $("#videoFileName");
const videoFileSize = $("#videoFileSize");
const fileTypeIcon = $("#fileTypeIcon");
const removeVideo = $("#removeVideo");

const quoteInput = $("#quoteInput");
const editorQuote = $("#editorQuote");
const characterCount = $("#characterCount");
const startEditing = $("#startEditing");
const backToUpload = $("#backToUpload");
const continueToExport = $("#continueToExport");
const backToEditor = $("#backToEditor");

const previewVideo = $("#previewVideo");
const previewImage = $("#previewImage");
const previewScreen = $("#previewScreen");
const previewQuote = $("#previewQuote");
const quotePanel = $("#quotePanel");
const quotePanelInner = $("#quotePanelInner");
const previewPlay = $("#previewPlay");
const playIcon = $("#playIcon");

const toggleTikTokUI = $("#toggleTikTokUI");
const mockTikTokUI = $("#mockTikTokUI");
const guideVertical = $("#guideVertical");
const guideHorizontal = $("#guideHorizontal");

const textColor = $("#textColor");
const customTextColor = $("#customTextColor");
const textSize = $("#textSize");
const textSizeValue = $("#textSizeValue");
const textOffset = $("#textOffset");
const textOffsetValue = $("#textOffsetValue");
const textOffsetX = $("#textOffsetX");
const textOffsetXValue = $("#textOffsetXValue");

const autoFit = $("#autoFit");
const paragraphGap = $("#paragraphGap");
const paragraphGapValue = $("#paragraphGapValue");

const blurEnabled = $("#blurEnabled");
const blurStrength = $("#blurStrength");
const blurStrengthValue = $("#blurStrengthValue");

const resolution = $("#resolution");
const durationHint = $("#durationHint");
const customDuration = $("#customDuration");

const exportButton = $("#exportButton");
const exportCard = $("#exportCard");
const reExportButton = $("#reExportButton");
const downloadButton = $("#downloadButton");
const shareButton = $("#shareButton");
const exportProgress = $("#exportProgress");
const progressLabel = $("#progressLabel");
const progressPercent = $("#progressPercent");
const progressBar = $("#progressBar");
const exportResult = $("#exportResult");
const exportError = $("#exportError");
const audioGroup = $("#audioGroup");

let fullscreenButton = null;

const SESSION_DB_NAME = "quietframe-session-db";
const SESSION_DB_VERSION = 1;
const SESSION_STORE_NAME = "sessions";
const SESSION_MAX_AGE_MS = 6 * 60 * 60 * 1000;
const TAB_ID_STORAGE_KEY = "quietframe-tab-id";

function createTabId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

// sessionStorage hanya hidup di satu tab: aman setelah refresh, kosong di tab baru.
function getTabId() {
  try {
    let id = sessionStorage.getItem(TAB_ID_STORAGE_KEY);
    if (!id) {
      id = createTabId();
      sessionStorage.setItem(TAB_ID_STORAGE_KEY, id);
    }
    return id;
  } catch {
    return createTabId();
  }
}

const TAB_ID = getTabId();
const SESSION_META_KEY = `meta:${TAB_ID}`;
const SESSION_FILE_KEY = `file:${TAB_ID}`;
let savedFileRef = null;

let sessionDBPromise = null;
let sessionSaveTimer = null;
let restoringSession = false;
let historyInitialized = false;

function openSessionDB() {
  if (sessionDBPromise) return sessionDBPromise;
  sessionDBPromise = new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("Browser tidak mendukung IndexedDB."));
      return;
    }
    const request = indexedDB.open(SESSION_DB_NAME, SESSION_DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(SESSION_STORE_NAME)) {
        database.createObjectStore(SESSION_STORE_NAME);
      }
    };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      resolve(database);
    };
    request.onerror = () => reject(request.error);
  });
  return sessionDBPromise;
}

function getSessionSnapshot() {
  const textValue = state.stage === 1
    ? (quoteInput?.value ?? state.text)
    : (editorQuote?.value ?? state.text);
  return {
    version: 1,
    savedAt: Date.now(),
    state: {
      stage: state.stage,
      duration: state.duration,
      resolution: state.resolution,
      text: textValue,
      textSize: state.textSize,
      textColor: state.textColor,
      font: state.font,
      position: state.position,
      alignment: state.alignment,
      offset: state.offset,
      offsetX: state.offsetX,
      autoFit: state.autoFit,
      paragraphGap: state.paragraphGap,
      blurEnabled: state.blurEnabled,
      blurStrength: state.blurStrength,
      filter: state.filter,
      brightness: state.brightness,
      contrast: state.contrast,
      saturation: state.saturation,
      temperature: state.temperature,
      dim: state.dim,
      textShadow: state.textShadow,
      textOutline: state.textOutline,
      textAnim: state.textAnim,
      trimStart: state.trimStart,
      speed: state.speed,
      loop: state.loop,
      motion: state.motion,
      isBackground: state.isBackground,
      quotes: state.quotes,
      quoteIndex: state.quoteIndex,
      grain: state.grain,
      vignette: state.vignette,
      fadeOut: state.fadeOut,
      quality: state.quality,
      mediaType: state.mediaType,
      mediaExtension: state.mediaExtension,
      fileName: state.file?.name || "",
      fileType: state.file?.type || "",
      fileLastModified: state.file?.lastModified || Date.now(),
      customDuration: customDuration?.value || "",
      audioMode: $('input[name="audioMode"]:checked')?.value || "original",
      activePanel: $(".settings-panel.active")?.id || "panel-text",
      activeTab: $(".tool-tab.active")?.dataset.panel || "text",
      tiktokHidden: Boolean(mockTikTokUI?.classList.contains("hidden"))
    }
  };
}

async function saveSessionNow() {
  if (restoringSession) return;
  try {
    const database = await openSessionDB();
    const snapshot = getSessionSnapshot();
    const file = state.file || null;
    const fileChanged = file !== savedFileRef;

    await new Promise((resolve, reject) => {
      const transaction = database.transaction(SESSION_STORE_NAME, "readwrite");
      const store = transaction.objectStore(SESSION_STORE_NAME);

      store.put(
        { version: 2, savedAt: snapshot.savedAt, state: snapshot.state },
        SESSION_META_KEY
      );

      // File video hanya ditulis ulang kalau file-nya berganti.
      if (fileChanged) {
        if (file) {
          store.put({ savedAt: snapshot.savedAt, blob: file }, SESSION_FILE_KEY);
        } else {
          store.delete(SESSION_FILE_KEY);
        }
      }

      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });

    savedFileRef = file;
  } catch (error) {
    console.warn("[QuietFrame] Sesi belum dapat disimpan:", error);
  }
}

function scheduleSessionSave() {
  if (restoringSession) return;
  clearTimeout(sessionSaveTimer);
  sessionSaveTimer = setTimeout(saveSessionNow, 350);
}

async function readSavedSession() {
  const database = await openSessionDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(SESSION_STORE_NAME, "readonly");
    const store = transaction.objectStore(SESSION_STORE_NAME);
    const metaRequest = store.get(SESSION_META_KEY);
    const fileRequest = store.get(SESSION_FILE_KEY);
    transaction.oncomplete = () => resolve({
      meta: metaRequest.result || null,
      fileRecord: fileRequest.result || null
    });
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

function idbRequest(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Hapus sesi tab lain yang sudah lama ditinggalkan dan sesi format lama (kunci "current").
async function pruneOldSessions() {
  try {
    const database = await openSessionDB();
    const transaction = database.transaction(SESSION_STORE_NAME, "readwrite");
    const store = transaction.objectStore(SESSION_STORE_NAME);
    const keys = (await idbRequest(store.getAllKeys())).map(String);
    const metaIds = new Set();

    for (const key of keys) {
      if (key === "current") {
        store.delete(key);
        continue;
      }

      if (!key.startsWith("meta:")) continue;

      const id = key.slice(5);
      metaIds.add(id);
      if (key === SESSION_META_KEY) continue;

      const meta = await idbRequest(store.get(key));
      const age = Date.now() - (Number(meta?.savedAt) || 0);
      if (age > SESSION_MAX_AGE_MS) {
        store.delete(key);
        store.delete(`file:${id}`);
        metaIds.delete(id);
      }
    }

    for (const key of keys) {
      if (key.startsWith("file:") && key !== SESSION_FILE_KEY && !metaIds.has(key.slice(5))) {
        store.delete(key);
      }
    }

    await new Promise((resolve, reject) => {
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } catch (error) {
    console.warn("[QuietFrame] Pembersihan sesi lama gagal:", error);
  }
}

function restoreMediaFile(file, mediaType, extension, displayName) {
  if (!file || !mediaType) return;
  revokeMediaURL();
  state.file = file;
  state.mediaType = mediaType;
  state.mediaExtension = extension || getFileExtension(file);
  state.sourceDuration = null;
  state.mediaURL = URL.createObjectURL(file);
  previewVideo?.pause();

  if (previewVideo) {
    previewVideo.removeAttribute("src");
    previewVideo.load();
    previewVideo.style.display = "none";
  }
  if (previewImage) {
    previewImage.removeAttribute("src");
    previewImage.style.display = "none";
  }

  if (mediaType === "video" && previewVideo) {
    previewVideo.src = state.mediaURL;
    previewVideo.style.display = "block";
    previewVideo.load();

    previewVideo.onerror = () => {
      showFatalBanner(
        "Pratinjau video tidak bisa ditampilkan di browser ini (kemungkinan format HEVC/MOV). Ekspor tetap bisa dicoba, atau ubah videonya ke MP4 (H.264)."
      );
    };

    previewVideo.onloadedmetadata = () => {
      state.sourceDuration = Number.isFinite(previewVideo.duration)
        ? previewVideo.duration
        : null;
      configureTrimSlider();
      applyPlaybackSettings();
      seekPreviewToTrim();
      updateDurationHint();
    };

    if (previewPlay) previewPlay.hidden = false;
    if (audioGroup) audioGroup.style.display = "";
  } else if (mediaType === "image" && previewImage) {
    previewImage.src = state.mediaURL;
    previewImage.style.display = "block";
    if (previewPlay) previewPlay.hidden = true;
    if (audioGroup) audioGroup.style.display = "none";
  }

  setText(videoFileName, displayName || file.name);
  setText(videoFileSize, formatFileSize(file.size));
  setText(fileTypeIcon, mediaType === "image" ? "FOTO" : "VIDEO");
  selectedVideo?.classList.add("visible");
  uploadButton?.classList.add("has-video");
  updateMediaControlsVisibility();
  updateCharacterCount();
  updateDurationHint();
}

function syncStyleControls() {
  const controlValues = {
    textSize: state.textSize,
    textOffset: state.offset,
    textOffsetX: state.offsetX,
    paragraphGap: state.paragraphGap,
    blurStrength: state.blurStrength,
    brightness: state.brightness,
    contrast: state.contrast,
    saturation: state.saturation,
    temperature: state.temperature,
    dim: state.dim,
    grain: state.grain,
    vignette: state.vignette
  };

  Object.entries(controlValues).forEach(([id, value]) => {
    const control = $("#" + id);
    if (control) control.value = String(value);
  });

  if (textColor) {
    const hasColor = [...textColor.options].some(
      (option) => option.value.toLowerCase() === state.textColor.toLowerCase()
    );
    textColor.value = hasColor ? state.textColor : "#ffffff";
  }

  if (customTextColor) customTextColor.value = state.textColor;
  if (autoFit) autoFit.checked = state.autoFit;
  if (blurEnabled) blurEnabled.checked = state.blurEnabled;

  $$(".position-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.position === state.position);
  });

  $$(".align-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.align === state.alignment);
  });

  $$(".font-option").forEach((button) => {
    button.classList.toggle("active", button.dataset.font === state.font);
  });

  $$(".filter-option").forEach((button) => {
    button.classList.toggle("active", button.dataset.filter === state.filter);
  });

  $$(".seg-group").forEach(syncSegGroup);

  const loopInput = $("#loopVideo");
  if (loopInput) loopInput.checked = state.loop;

  const motionInput = $("#motionZoom");
  if (motionInput) motionInput.checked = state.motion;

  const fadeOutInput = $("#fadeOut");
  if (fadeOutInput) fadeOutInput.checked = state.fadeOut;

  const trimInput = $("#trimStart");
  if (trimInput) trimInput.value = String(state.trimStart);

  setText(textSizeValue, String(state.textSize));
  setText(textOffsetValue, `${state.offset}%`);
  setText(textOffsetXValue, `${state.offsetX}%`);
  setText(paragraphGapValue, `${state.paragraphGap}px`);
  setText(blurStrengthValue, String(state.blurStrength));
  setText($("#brightnessValue"), `${state.brightness}%`);
  setText($("#contrastValue"), `${state.contrast}%`);
  setText($("#saturationValue"), `${state.saturation}%`);
  setText($("#temperatureValue"), String(state.temperature));
  setText($("#dimValue"), `${state.dim}%`);
  setText($("#grainValue"), String(state.grain));
  setText($("#vignetteValue"), `${state.vignette}%`);
  setText($("#trimStartValue"), `${Number(state.trimStart).toFixed(1)} dtk`);
}

async function restoreSession() {
  try {
    const saved = await readSavedSession();
    if (!saved?.meta?.state) return;
    restoringSession = true;
    const savedState = saved.meta.state;
    const savedBlob = saved.fileRecord?.blob;

    [
      "duration", "resolution", "textSize", "offset", "offsetX",
      "paragraphGap", "blurStrength", "brightness", "contrast",
      "saturation", "temperature", "dim", "trimStart", "grain", "vignette", "quoteIndex"
    ].forEach((key) => {
      if (savedState[key] !== undefined && Number.isFinite(Number(savedState[key]))) {
        state[key] = Number(savedState[key]);
      }
    });

    if ([0.5, 0.75, 1].includes(Number(savedState.speed))) {
      state.speed = Number(savedState.speed);
    }

    ["autoFit", "blurEnabled", "loop", "motion", "isBackground", "fadeOut"].forEach((key) => {
      if (typeof savedState[key] === "boolean") state[key] = savedState[key];
    });

    [
      "text", "textColor", "font", "position", "alignment", "filter",
      "textShadow", "textOutline", "textAnim", "quality"
    ].forEach((key) => {
      if (typeof savedState[key] === "string") state[key] = savedState[key];
    });

    if (savedState.fadeIn === true && typeof savedState.textAnim !== "string") {
      state.textAnim = "fade";
    }

    if (
      Array.isArray(savedState.quotes) &&
      savedState.quotes.length &&
      savedState.quotes.every((quote) => typeof quote === "string")
    ) {
      state.quotes = savedState.quotes.slice(0, 50);
    } else {
      state.quotes = [state.text];
    }

    state.quoteIndex = clamp(Math.round(state.quoteIndex) || 0, 0, state.quotes.length - 1);
    state.text = state.quotes[state.quoteIndex];

    if (savedBlob instanceof Blob && savedState.mediaType) {
      const restoredFile = new File(
        [savedBlob],
        savedState.fileName || "quietframe-media",
        {
          type: savedState.fileType || savedBlob.type || "",
          lastModified: savedState.fileLastModified || Date.now()
        }
      );
      restoreMediaFile(restoredFile, savedState.mediaType, savedState.mediaExtension);
      savedFileRef = restoredFile;
    }

    if (quoteInput) quoteInput.value = joinQuotes(state.quotes);
    if (editorQuote) editorQuote.value = state.text;
    if (resolution) resolution.value = String(state.resolution);
    if (customDuration) customDuration.value = savedState.customDuration || "";
    setDuration(state.duration, false);

    $$('input[name="audioMode"]').forEach((radio) => {
      radio.checked = radio.value === savedState.audioMode;
    });

    $$(".audio-option").forEach((option) => {
      option.classList.toggle("active", Boolean(option.querySelector("input")?.checked));
    });

    syncStyleControls();

    const activePanel = savedState.activePanel || "panel-text";
    const activeTab = savedState.activeTab || "text";

    $$(".settings-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === activePanel);
    });

    $$(".tool-tab").forEach((button) => {
      button.classList.toggle("active", button.dataset.panel === activeTab);
    });

    mockTikTokUI?.classList.toggle("hidden", Boolean(savedState.tiktokHidden));
    toggleTikTokUI?.classList.toggle("active", !savedState.tiktokHidden);

    updateCharacterCount();
    updateQuotePreview();
    updateMediaAppearance();
    updateMediaControlsVisibility();
    updateDurationHint();

    const restoredStage = savedBlob ? clamp(Number(savedState.stage) || 1, 1, 3) : 1;
    rebuildStageHistory(restoredStage);
    showStage(restoredStage, { skipHistory: true });

    console.info("[QuietFrame] Sesi terakhir berhasil dipulihkan.");
  } catch (error) {
    console.warn("[QuietFrame] Sesi sebelumnya tidak dapat dipulihkan:", error);
  } finally {
    restoringSession = false;
  }
}

document.addEventListener("input", scheduleSessionSave);
document.addEventListener("change", scheduleSessionSave);
document.addEventListener("click", scheduleSessionSave);
document.addEventListener("pointerup", scheduleSessionSave);

window.addEventListener("pagehide", () => {
  clearTimeout(sessionSaveTimer);
  saveSessionNow();
});

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function setText(element, value) {
  if (element) element.textContent = value;
}

function showError(message) {
  if (!exportError) return;
  exportError.textContent = message;
  exportError.classList.add("visible");
}

function setExportPhase(phase) {
  if (exportCard) exportCard.dataset.phase = phase;
}

function clearExportMessages() {
  setExportPhase("idle");
  exportError?.classList.remove("visible");
  exportResult?.classList.remove("visible");
  exportProgress?.classList.remove("visible");
  if (shareButton) shareButton.hidden = true;
  if (exportError) exportError.textContent = "";
}

function formatFileSize(bytes) {
  return bytes < 1024 * 1024
    ? `${(bytes / 1024).toFixed(1)} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function rebuildStageHistory(stage) {
  const target = clamp(Number(stage) || 1, 1, 3);
  try {
    history.replaceState({ quietFrame: true, stage: 1 }, "", location.href);
    for (let step = 2; step <= target; step++) {
      history.pushState({ quietFrame: true, stage: step }, "", location.href);
    }
    historyInitialized = true;
  } catch (error) {
    console.warn("[QuietFrame] Riwayat navigasi tidak tersedia:", error);
  }
}

function showStage(step, options = {}) {
  const target = clamp(Number(step) || 1, 1, 3);
  const previousStage = state.stage;

  if (previousStage === 3 && target !== 3 && state.exporting) {
    cancelExport();
  }

  if (!options.skipHistory && target !== previousStage) {
    try {
      const historyState = { quietFrame: true, stage: target };
      if (!historyInitialized || options.replaceHistory) {
        history.replaceState(historyState, "", location.href);
        historyInitialized = true;
      } else {
        history.pushState(historyState, "", location.href);
      }
    } catch (error) {
      console.warn("[QuietFrame] Riwayat navigasi tidak dapat diperbarui:", error);
    }
  }

  state.stage = target;

  $$(".stage").forEach((stage) => {
    stage.classList.toggle("active", Number(stage.dataset.step) === target);
  });

  endInlineEdit();
  document.body.dataset.stage = String(target);

  if (target === 3) {
    updateDurationHint();
    updateQuoteCounters();
  }

  if (target !== 2) exitPreviewFullscreen();

  if (target === 2) {
    requestAnimationFrame(() => {
      updateQuotePreview();
      updateMediaAppearance();
    });
  }

  scheduleSessionSave();
}

function navigateBackTo(target) {
  if (
    historyInitialized &&
    history.state?.quietFrame === true &&
    Number(history.state.stage) === state.stage &&
    state.stage > target
  ) {
    history.back();
    return;
  }

  showStage(target, { replaceHistory: true });
}

window.addEventListener("popstate", (event) => {
  const target = Number(event.state?.stage);
  if (event.state?.quietFrame !== true || ![1, 2, 3].includes(target)) return;

  showStage(target, { skipHistory: true });

  if (target === 2 && state.mediaType === "video") {
    previewVideo?.play().catch(() => {});
  } else {
    previewVideo?.pause();
  }
});

function updateCharacterCount() {
  const quotes = parseQuotes(quoteInput?.value || "");
  const longest = Math.max(...quotes.map((quote) => quote.length));
  setText(
    characterCount,
    `${longest}/500` + (quotes.length > 1 ? ` · ${quotes.length} kutipan` : "")
  );
  if (startEditing) startEditing.disabled = !state.file;
}

function fontString(size) {
  const weight = state.font === "bold" ? "900 " : "";
  return `${weight}${size}px ${FONT_MAP[state.font] || FONT_MAP.serif}`;
}

function getFileExtension(file) {
  const nameExtension = file.name.split(".").pop()?.toLowerCase() || "";
  const allowed = ["mp4", "mov", "m4v", "webm", "3gp", "jpg", "jpeg", "png", "webp"];

  if (allowed.includes(nameExtension)) return nameExtension;

  const mimeMap = {
    "video/mp4": "mp4",
    "video/quicktime": "mov",
    "video/x-m4v": "m4v",
    "video/webm": "webm",
    "video/3gpp": "3gp",
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp"
  };

  return mimeMap[file.type] || "";
}

function getMediaType(file, extension) {
  if (
    file.type.startsWith("image/") ||
    ["jpg", "jpeg", "png", "webp"].includes(extension)
  ) {
    return "image";
  }

  if (
    file.type.startsWith("video/") ||
    ["mp4", "mov", "m4v", "webm", "3gp"].includes(extension)
  ) {
    return "video";
  }

  return null;
}

function revokeMediaURL() {
  if (state.mediaURL) URL.revokeObjectURL(state.mediaURL);
  state.mediaURL = null;
}

uploadButton?.addEventListener("click", () => videoInput?.click());

function acceptMediaFile(file, options = {}) {
  if (!file) return false;

  const extension = getFileExtension(file);
  const mediaType = getMediaType(file, extension);

  if (!mediaType || !extension) {
    alert("Format tidak didukung. Gunakan MP4, MOV, WEBM, JPG, PNG, atau WEBP.");
    if (videoInput) videoInput.value = "";
    return false;
  }

  if (file.size > MAX_FILE_BYTES) {
    alert(
      `File terlalu besar (${formatFileSize(file.size)}). Maksimal ${MAX_FILE_MB} MB supaya HP tidak kehabisan memori. ` +
      "Coba pilih video yang lebih pendek atau kecilkan ukurannya dulu."
    );
    if (videoInput) videoInput.value = "";
    return false;
  }

  restoreMediaFile(file, mediaType, extension, options.displayName);

  state.trimStart = 0;
  state.speed = 1;
  state.loop = true;
  state.isBackground = Boolean(options.background);
  state.motion = mediaType === "image" && !options.background;

  configureTrimSlider();
  syncStyleControls();
  updateMediaControlsVisibility();
  updateMediaAppearance();
  updateDurationHint();
  scheduleSessionSave();
  return true;
}

videoInput?.addEventListener("change", (event) => {
  acceptMediaFile(event.target.files?.[0]);
});

removeVideo?.addEventListener("click", () => {
  revokeMediaURL();

  state.file = null;
  state.mediaType = null;
  state.sourceDuration = null;
  state.isBackground = false;
  state.trimStart = 0;
  updateMediaControlsVisibility();

  previewVideo?.pause();
  previewVideo?.removeAttribute("src");
  previewVideo?.load();
  previewImage?.removeAttribute("src");

  if (previewVideo) previewVideo.style.display = "none";
  if (previewImage) previewImage.style.display = "none";
  if (previewPlay) previewPlay.hidden = false;
  if (videoInput) videoInput.value = "";

  selectedVideo?.classList.remove("visible");
  uploadButton?.classList.remove("has-video");

  setText(videoFileName, "Media belum dipilih");
  setText(videoFileSize, "Pilih video atau foto dari perangkat");
  setText(fileTypeIcon, "MEDIA");

  if (audioGroup) audioGroup.style.display = "";

  updateCharacterCount();
  updateDurationHint();
});

quoteInput?.addEventListener("input", () => {
  state.quotes = parseQuotes(quoteInput.value);
  state.quoteIndex = clamp(state.quoteIndex, 0, state.quotes.length - 1);
  state.text = state.quotes[state.quoteIndex];
  updateCharacterCount();
});

startEditing?.addEventListener("click", () => {
  if (!state.file) {
    alert("Pilih video atau foto terlebih dahulu.");
    return;
  }

  state.quotes = parseQuotes(quoteInput?.value);
  state.quoteIndex = clamp(state.quoteIndex, 0, state.quotes.length - 1);
  state.text = state.quotes[state.quoteIndex];
  if (editorQuote) editorQuote.value = state.text;

  showStage(2);
  updateQuotePreview();
  updateMediaAppearance();

  if (state.mediaType === "video") previewVideo?.play().catch(() => {});
});

backToUpload?.addEventListener("click", () => {
  previewVideo?.pause();
  navigateBackTo(1);
});

continueToExport?.addEventListener("click", () => {
  state.text = editorQuote?.value ?? state.text;
  updateQuotePreview();
  updateDurationHint();
  previewVideo?.pause();
  clearExportMessages();
  showStage(3);
});

$(".brand")?.addEventListener("click", (event) => {
  event.preventDefault();

  if (
    state.exporting &&
    !window.confirm("Ekspor sedang berjalan. Muat ulang halaman dan batalkan ekspor?")
  ) {
    return;
  }

  window.location.reload();
});

backToEditor?.addEventListener("click", () => {
  navigateBackTo(2);
  if (state.mediaType === "video") previewVideo?.play().catch(() => {});
});

// ---- Tombol putar/jeda: hilang otomatis saat video diputar ----
let playHideTimer = null;

function setPlayButtonVisible(visible) {
  previewPlay?.classList.toggle("is-faded", !visible);
}

function schedulePlayButtonHide(delay) {
  clearTimeout(playHideTimer);
  playHideTimer = setTimeout(() => {
    if (previewVideo && !previewVideo.paused) setPlayButtonVisible(false);
  }, delay);
}

async function togglePreviewPlayback() {
  if (!previewVideo || state.mediaType !== "video") return;

  if (previewVideo.paused) {
    try {
      await previewVideo.play();
    } catch {
      setText(playIcon, "▶");
      setPlayButtonVisible(true);
    }
  } else {
    previewVideo.pause();
  }
}

previewPlay?.addEventListener("click", (event) => {
  event.stopPropagation();
  togglePreviewPlayback();
});

previewVideo?.addEventListener("play", () => {
  setText(playIcon, "Ⅱ");
  setPlayButtonVisible(true);
  schedulePlayButtonHide(900);
});

previewVideo?.addEventListener("pause", () => {
  clearTimeout(playHideTimer);
  setText(playIcon, "▶");
  setPlayButtonVisible(true);
});

// Ketuk layar: saat diputar -> tombol muncul sebentar lalu hilang lagi; saat dijeda -> lanjut putar.
previewScreen?.addEventListener("click", (event) => {
  if (state.mediaType !== "video" || !previewVideo) return;
  if (event.target.closest("#previewPlay, #quotePanel")) return;

  if (previewVideo.paused) {
    togglePreviewPlayback();
  } else {
    setPlayButtonVisible(true);
    schedulePlayButtonHide(1800);
  }
});

toggleTikTokUI?.addEventListener("click", () => {
  const hidden = mockTikTokUI?.classList.toggle("hidden");
  toggleTikTokUI.classList.toggle("active", !hidden);
});

$$(".tool-tab").forEach((button) => {
  button.addEventListener("click", () => {
    const panelName = button.dataset.panel;

    $$(".tool-tab").forEach((item) => {
      item.classList.toggle("active", item === button);
    });

    $$(".settings-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === `panel-${panelName}`);
    });
  });
});

function wrapText(context, text, maxWidth) {
  const lines = [];

  text.split("\n").forEach((paragraph) => {
    if (!paragraph.trim()) {
      lines.push("");
      return;
    }

    let line = "";

    for (const word of paragraph.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;

      if (context.measureText(candidate).width <= maxWidth) {
        line = candidate;
        continue;
      }

      if (line) lines.push(line);

      if (context.measureText(word).width <= maxWidth) {
        line = word;
        continue;
      }

      let fragment = "";

      for (const character of word) {
        const next = fragment + character;

        if (context.measureText(next).width > maxWidth && fragment) {
          lines.push(fragment);
          fragment = character;
        } else {
          fragment = next;
        }
      }

      line = fragment;
    }

    if (line) lines.push(line);
  });

  return lines;
}

function getSafePreviewDimensions() {
  const width = previewScreen?.clientWidth || 300;
  const height = previewScreen?.clientHeight || width * 16 / 9;

  return {
    width,
    height,
    maxWidth: width * (1 - SAFE_AREA.left - SAFE_AREA.right),
    maxHeight: height * (1 - SAFE_AREA.top - SAFE_AREA.bottom),
    left: width * SAFE_AREA.left,
    right: width * (1 - SAFE_AREA.right),
    top: height * SAFE_AREA.top,
    bottom: height * (1 - SAFE_AREA.bottom)
  };
}

function calculateAutoFitFontSize({
  text,
  requestedSize,
  maxWidth,
  maxHeight,
  paragraphGap
}) {
  const requested = Math.max(1, requestedSize);

  if (!state.autoFit || !text.trim()) {
    return requested;
  }

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  if (!context || maxWidth <= 0 || maxHeight <= 0) {
    return requested;
  }

  let size = requested;

  while (size > 1) {
    context.font = fontString(size);

    const lines = wrapText(context, text, maxWidth);
    const lineCount = Math.max(1, lines.length);
    const paragraphCount = text.split("\n").length;

    const totalHeight =
      lineCount * size * 1.25 +
      Math.max(0, paragraphCount - 1) * paragraphGap;

    if (totalHeight <= maxHeight) {
      break;
    }

    size = Math.max(1, size - 0.5);
  }

  return size;
}

function getPreviewFontSize() {
  const dimensions = getSafePreviewDimensions();
  const logicalScale = dimensions.width / 360;

  const requestedSize = Math.max(
    1,
    state.textSize * logicalScale
  );

  const gap = state.paragraphGap * logicalScale;

  return calculateAutoFitFontSize({
    text: state.text,
    requestedSize,
    maxWidth: dimensions.maxWidth,
    maxHeight: dimensions.maxHeight,
    paragraphGap: gap
  });
}

function applyPreviewSafeArea() {
  if (!quotePanel || !quotePanelInner) return;

  quotePanel.style.position = "absolute";
  quotePanel.style.left = `${SAFE_AREA.left * 100}%`;
  quotePanel.style.right = `${SAFE_AREA.right * 100}%`;
  quotePanel.style.top = `${SAFE_AREA.top * 100}%`;
  quotePanel.style.bottom = `${SAFE_AREA.bottom * 100}%`;

  quotePanel.style.width = "auto";
  quotePanel.style.height = "auto";
  quotePanel.style.minHeight = "0";
  quotePanel.style.padding = "0";
  quotePanel.style.boxSizing = "border-box";
  quotePanel.style.display = "flex";
  quotePanel.style.justifyContent = "center";
  quotePanel.style.transform = "none";

  if (state.position === "top") {
    quotePanel.style.alignItems = "flex-start";
  } else if (state.position === "bottom") {
    quotePanel.style.alignItems = "flex-end";
  } else {
    quotePanel.style.alignItems = "center";
  }

  quotePanelInner.style.width = "100%";
  quotePanelInner.style.maxWidth = "100%";
  quotePanelInner.style.boxSizing = "border-box";
}

function updateQuotePreview() {
  if (!previewQuote || !quotePanel || !quotePanelInner) return;

  state.text = editorQuote?.value ?? state.text;
  syncQuotesFromText();
  if (!inlineEditing) renderPreviewQuote();

  const dimensions = getSafePreviewDimensions();
  const logicalScale = dimensions.width / 360;

  applyPreviewSafeArea();

  previewQuote.style.width = "100%";
  previewQuote.style.maxWidth = "100%";
  previewQuote.style.boxSizing = "border-box";
  previewQuote.style.overflowWrap = "anywhere";
  previewQuote.style.whiteSpace = "pre-wrap";

  previewQuote.style.color = state.textColor;
  previewQuote.style.fontFamily = FONT_MAP[state.font] || FONT_MAP.serif;
  previewQuote.style.fontWeight = state.font === "bold" ? "900" : "normal";
  previewQuote.style.textAlign = state.alignment;
  previewQuote.style.lineHeight = "1.25";
  previewQuote.style.display = state.textSize === 0 ? "none" : "block";

  const fontSize = getPreviewFontSize();
  previewQuote.style.fontSize = `${fontSize}px`;

  quotePanelInner.style.setProperty(
    "--paragraph-gap",
    `${state.paragraphGap * logicalScale}px`
  );

  quotePanelInner.style.setProperty(
    "--quote-blur",
    `${state.blurStrength * logicalScale}px`
  );

  quotePanelInner.classList.toggle("blur-active", state.blurEnabled);

  quotePanel.style.setProperty(
    "--quote-offset",
    `${(state.offset / 100) * dimensions.height * 0.35}px`
  );

  quotePanelInner.style.setProperty(
    "--quote-offset-x",
    `${state.offsetX}%`
  );

  const shadowStyles = {
    none: "none",
    soft: `0 ${(fontSize * 0.04).toFixed(2)}px ${(fontSize * 0.12).toFixed(2)}px rgba(0,0,0,.38)`,
    strong: `0 ${(fontSize * 0.05).toFixed(2)}px ${(fontSize * 0.22).toFixed(2)}px rgba(0,0,0,.75)`
  };
  previewQuote.style.textShadow = shadowStyles[state.textShadow] || shadowStyles.soft;

  const outlineRatio = { none: 0, thin: 0.06, thick: 0.12 }[state.textOutline] || 0;
  previewQuote.style.webkitTextStroke = outlineRatio
    ? `${(fontSize * outlineRatio).toFixed(2)}px rgba(0,0,0,.85)`
    : "0";
  previewQuote.style.paintOrder = outlineRatio ? "stroke fill" : "normal";

  if (!inlineEditing) assignPreviewLineGroups();
}

editorQuote?.addEventListener("input", updateQuotePreview);

[
  ["textSize", "textSizeValue", (value) => {
    state.textSize = Number(value);
    return `${value}`;
  }],
  ["textOffset", "textOffsetValue", (value) => {
    state.offset = Number(value);
    return `${value}%`;
  }],
  ["textOffsetX", "textOffsetXValue", (value) => {
    state.offsetX = Number(value);
    return `${value}%`;
  }],
  ["paragraphGap", "paragraphGapValue", (value) => {
    state.paragraphGap = Number(value);
    return `${value}px`;
  }],
  ["blurStrength", "blurStrengthValue", (value) => {
    state.blurStrength = Number(value);
    return value;
  }]
].forEach(([inputId, outputId, update]) => {
  const input = $(`#${inputId}`);
  const output = $(`#${outputId}`);

  if (!input) return;

  input.addEventListener("input", () => {
    setText(output, update(input.value));
    updateQuotePreview();
  });
});

textColor?.addEventListener("change", () => {
  state.textColor = textColor.value;

  if (customTextColor) {
    customTextColor.value = textColor.value;
  }

  updateQuotePreview();
});

customTextColor?.addEventListener("input", () => {
  state.textColor = customTextColor.value;

  if (textColor) {
    textColor.value = customTextColor.value;
  }

  updateQuotePreview();
});

$$(".position-button").forEach((button) => {
  button.addEventListener("click", () => {
    state.position = button.dataset.position;

    $$(".position-button").forEach((item) => {
      item.classList.toggle("active", item === button);
    });

    updateQuotePreview();
  });
});

$$(".align-button").forEach((button) => {
  button.addEventListener("click", () => {
    state.alignment = button.dataset.align;

    $$(".align-button").forEach((item) => {
      item.classList.toggle("active", item === button);
    });

    updateQuotePreview();
  });
});

autoFit?.addEventListener("change", () => {
  state.autoFit = autoFit.checked;
  updateQuotePreview();
});

blurEnabled?.addEventListener("change", () => {
  state.blurEnabled = blurEnabled.checked;
  updateQuotePreview();
});

if (quotePanel && previewScreen) {
  let dragging = false;
  let startX = 0;
  let startY = 0;
  let initialX = 0;
  let initialY = 0;
  let moved = false;
  let downTime = 0;

  quotePanel.style.touchAction = "none";

  quotePanel.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, input, textarea")) return;
    if (inlineEditing) return;
    if (!state.text.trim() || state.textSize === 0) return;

    dragging = true;
    moved = false;
    downTime = performance.now();
    startX = event.clientX;
    startY = event.clientY;
    initialX = state.offsetX;
    initialY = state.offset;

    quotePanel.setPointerCapture?.(event.pointerId);

    guideVertical?.classList.add("visible");
    previewScreen?.classList.add("show-safe-zone");
    guideHorizontal?.classList.add("visible");
  });

  quotePanel.addEventListener("pointermove", (event) => {
    if (!dragging) return;

    if (!moved) {
      if (Math.hypot(event.clientX - startX, event.clientY - startY) < 6) return;
      moved = true;
    }

    const rect = previewScreen.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    let nextX =
      initialX + ((event.clientX - startX) / rect.width) * 100;

    let nextY =
      initialY + ((event.clientY - startY) / (rect.height * 0.35)) * 100;

    if (Math.abs(nextX) < 2.5) nextX = 0;
    if (Math.abs(nextY) < 2.5) nextY = 0;

    state.offsetX = clamp(nextX, -18, 18);
    state.offset = clamp(nextY, -60, 60);

    if (textOffsetX) textOffsetX.value = state.offsetX;
    if (textOffset) textOffset.value = state.offset;

    setText(textOffsetXValue, `${Math.round(state.offsetX)}%`);
    setText(textOffsetValue, `${Math.round(state.offset)}%`);

    updateQuotePreview();
  });

  const stopDragging = () => {
    dragging = false;
    guideVertical?.classList.remove("visible");
    previewScreen?.classList.remove("show-safe-zone");
    guideHorizontal?.classList.remove("visible");
  };

  quotePanel.addEventListener("pointerup", (event) => {
    const wasTap = dragging && !moved && performance.now() - downTime < 500;
    stopDragging();
    if (wasTap) startInlineEdit(event);
  });

  // Kutipan kosong: ketuk tempat tulisan untuk mulai menulis
  quotePanel.addEventListener("click", (event) => {
    if (!state.text.trim() && state.textSize !== 0) startInlineEdit(event);
  });
  quotePanel.addEventListener("pointercancel", stopDragging);
  quotePanel.addEventListener("lostpointercapture", stopDragging);
}

$$(".font-option").forEach((button) => {
  button.addEventListener("click", () => {
    state.font = button.dataset.font;

    $$(".font-option").forEach((item) => {
      item.classList.toggle("active", item === button);
    });

    updateQuotePreview();
  });
});

function updateMediaAppearance() {
  const filter = FILTER_PREVIEW[state.filter] || "";

  const temperature = state.temperature
    ? `sepia(${Math.abs(state.temperature) / 180}) hue-rotate(${state.temperature * 0.35}deg)`
    : "";

  const styleFilter = [
    `brightness(${state.brightness}%)`,
    `contrast(${state.contrast}%)`,
    `saturate(${state.saturation}%)`,
    filter,
    temperature
  ].filter(Boolean).join(" ");

  if (previewVideo) previewVideo.style.filter = styleFilter;
  if (previewImage) previewImage.style.filter = styleFilter;

  const dimLayer = $("#previewDim");
  if (dimLayer) {
    dimLayer.style.background = `rgba(0,0,0,${(state.dim / 100).toFixed(2)})`;
  }

  const vignetteLayer = $("#previewVignette");
  if (vignetteLayer) {
    vignetteLayer.style.setProperty("--v", ((state.vignette / 60) * 0.75).toFixed(2));
  }

  const grainLayer = $("#previewGrain");
  if (grainLayer) {
    grainLayer.style.setProperty("--g", ((state.grain / 40) * 0.6).toFixed(2));
  }
}

$$(".filter-option").forEach((button) => {
  button.addEventListener("click", () => {
    state.filter = button.dataset.filter;

    $$(".filter-option").forEach((item) => {
      item.classList.toggle("active", item === button);
    });

    updateMediaAppearance();
  });
});

[
  ["brightness", "brightnessValue", "brightness", "%"],
  ["contrast", "contrastValue", "contrast", "%"],
  ["saturation", "saturationValue", "saturation", "%"],
  ["temperature", "temperatureValue", "temperature", ""],
  ["dim", "dimValue", "dim", "%"],
  ["grain", "grainValue", "grain", ""],
  ["vignette", "vignetteValue", "vignette", "%"]
].forEach(([id, outputId, key, suffix]) => {
  const input = $(`#${id}`);

  if (!input) return;

  input.addEventListener("input", () => {
    state[key] = Number(input.value);
    setText($(`#${outputId}`), `${input.value}${suffix}`);
    updateMediaAppearance();
  });
});

$("#autoAdjust")?.addEventListener("click", () => {
  state.brightness = 105;
  state.contrast = 108;
  state.saturation = 106;
  state.temperature = 5;

  [
    ["brightness", 105, "105%"],
    ["contrast", 108, "108%"],
    ["saturation", 106, "106%"],
    ["temperature", 5, "5"]
  ].forEach(([id, value, label]) => {
    const input = $(`#${id}`);

    if (input) input.value = value;

    setText($(`#${id}Value`), label);
  });

  updateMediaAppearance();
});

$("#resetAdjustments")?.addEventListener("click", () => {
  state.brightness = 100;
  state.contrast = 100;
  state.saturation = 100;
  state.temperature = 0;
  state.dim = 0;
  state.grain = 0;
  state.vignette = 0;
  state.filter = "normal";

  [
    ["brightness", 100, "100%"],
    ["contrast", 100, "100%"],
    ["saturation", 100, "100%"],
    ["temperature", 0, "0"],
    ["dim", 0, "0%"],
    ["grain", 0, "0"],
    ["vignette", 0, "0%"]
  ].forEach(([id, value, label]) => {
    const input = $(`#${id}`);

    if (input) input.value = value;

    setText($(`#${id}Value`), label);
  });

  $$(".filter-option").forEach((button) => {
    button.classList.toggle("active", button.dataset.filter === "normal");
  });

  updateMediaAppearance();
});

function setDuration(value, updateInput = true) {
  const duration = Number(value);

  if (!Number.isInteger(duration) || duration < 1 || duration > MAX_DURATION_SECONDS) {
    return false;
  }

  state.duration = duration;

  $$("[data-duration]").forEach((button) => {
    button.classList.toggle(
      "active",
      Number(button.dataset.duration) === duration
    );
  });

  if (customDuration && updateInput) {
    customDuration.value = [12, 15, 17, 20].includes(duration)
      ? ""
      : String(duration);
  }

  updateDurationHint();

  return true;
}

$$("[data-duration]").forEach((button) => {
  button.addEventListener("click", () => {
    setDuration(button.dataset.duration);
  });
});

customDuration?.addEventListener("input", () => {
  const raw = customDuration.value.trim();

  if (!raw) {
    $$("[data-duration]").forEach((button) => {
      button.classList.remove("active");
    });

    return;
  }

  const value = Number(raw);

  if (!Number.isInteger(value) || value < 1 || value > MAX_DURATION_SECONDS) {
    return;
  }

  setDuration(value, false);
});

customDuration?.addEventListener("change", () => {
  if (!customDuration.value.trim()) return;

  const value = Number(customDuration.value);

  if (!setDuration(value, false)) {
    customDuration.value = String(state.duration);
    showError("Durasi harus bilangan bulat antara 1 sampai 60 detik.");
    return;
  }

  customDuration.value = String(state.duration);
});

function updateDurationHint() {
  updateDurationHintText();
  updateDurationSuggestion();
}

function updateDurationHintText() {
  if (!durationHint) return;

  if (!state.file) {
    durationHint.textContent = "Pilih preset atau isi durasi sendiri.";
    return;
  }

  if (state.mediaType === "image") {
    durationHint.textContent =
      `Foto akan dijadikan video selama ${state.duration} detik.` +
      (state.motion ? " Gerak pelan membuat ekspor lebih lama." : "");
    return;
  }

  const available = Number.isFinite(state.sourceDuration)
    ? Math.max(0, state.sourceDuration - state.trimStart) / state.speed
    : null;

  if (available !== null && available < state.duration) {
    durationHint.textContent = state.loop
      ? `Video ${available.toFixed(1)} detik akan diulang sampai ${state.duration} detik.`
      : `Video ${available.toFixed(1)} detik. Hasil mengikuti durasi aslinya.`;
  } else {
    durationHint.textContent =
      `Video akan dipotong maksimal ${state.duration} detik.`;
  }
}

resolution?.addEventListener("change", () => {
  state.resolution = Number(resolution.value);
});

$$('input[name="audioMode"]').forEach((radio) => {
  radio.addEventListener("change", () => {
    $$(".audio-option").forEach((option) => {
      option.classList.toggle(
        "active",
        Boolean(option.querySelector("input")?.checked)
      );
    });
  });
});

function boldFontString(size) {
  const weight = state.font === "bold" ? "900" : "700";
  return `${weight} ${size}px ${FONT_MAP[state.font] || FONT_MAP.serif}`;
}

// "*kata*" = tebal. Jumlah tanda * harus genap; kalau ganjil dianggap teks biasa.
function tokenizeParagraph(paragraph) {
  const marks = (paragraph.match(/\*/g) || []).length;
  const useMarkup = marks > 0 && marks % 2 === 0;
  const parts = useMarkup ? paragraph.split("*") : [paragraph];
  const tokens = [];
  let pendingSpace = false;

  parts.forEach((part, index) => {
    const bold = useMarkup && index % 2 === 1;

    part.split(/(\s+)/).forEach((piece) => {
      if (!piece) return;

      if (/^\s+$/.test(piece)) {
        pendingSpace = true;
        return;
      }

      tokens.push({ text: piece, bold, space: pendingSpace && tokens.length > 0 });
      pendingSpace = false;
    });
  });

  return { tokens, hasBold: useMarkup && tokens.some((token) => token.bold) };
}

function wrapRichParagraph(context, tokens, maxWidth, fontSize) {
  const normalFont = fontString(fontSize);
  const boldFont = boldFontString(fontSize);

  context.font = normalFont;
  const spaceWidth = context.measureText(" ").width;

  const units = [];

  tokens.forEach((token, index) => {
    context.font = token.bold ? boldFont : normalFont;
    const measured = { ...token, width: context.measureText(token.text).width };

    if (index === 0 || token.space) {
      units.push([measured]);
    } else {
      units[units.length - 1].push(measured);
    }
  });

  const lines = [];
  let current = [];
  let currentWidth = 0;

  const pushLine = () => {
    if (!current.length) return;
    lines.push({
      tokens: current,
      width: currentWidth,
      spaceWidth,
      text: current.map((token) => token.text).join(" ")
    });
    current = [];
    currentWidth = 0;
  };

  units.forEach((unit) => {
    const unitWidth = unit.reduce((sum, token) => sum + token.width, 0);
    const extra = current.length ? spaceWidth + unitWidth : unitWidth;

    if (current.length && currentWidth + extra > maxWidth) pushLine();

    const startsLine = current.length === 0;
    unit.forEach((token, index) => {
      current.push({ ...token, space: !startsLine && index === 0 });
    });
    currentWidth += startsLine ? unitWidth : spaceWidth + unitWidth;
  });

  pushLine();
  context.font = normalFont;

  return lines;
}

function createTextOverlay(width, height, options = {}) {
  const { lineFrom = 0, lineTo = Infinity, drawBox = true } = options;
  const canvas = document.createElement("canvas");

  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");

  canvas.lineCount = 0;

  if (!context || !state.text.trim() || state.textSize === 0) {
    return canvas;
  }

  const logicalScale = width / 360;

  const safeWidth =
    width * (1 - SAFE_AREA.left - SAFE_AREA.right);

  const safeHeight =
    height * (1 - SAFE_AREA.top - SAFE_AREA.bottom);

  const safeLeft = width * SAFE_AREA.left;
  const safeRight = width * (1 - SAFE_AREA.right);
  const safeTop = height * SAFE_AREA.top;
  const safeBottom = height * (1 - SAFE_AREA.bottom);

  const fontSize = getExportFontSize(
    width,
    height,
    logicalScale
  );

  const maxWidth = safeWidth;
  const gap = state.paragraphGap * logicalScale;
  const normalFont = fontString(fontSize);
  const boldFont = boldFontString(fontSize);

  context.font = normalFont;
  context.textAlign = state.alignment;
  context.textBaseline = "middle";

  const paragraphs = state.text.split("\n").map((paragraph) => {
    const parsed = tokenizeParagraph(paragraph);

    if (!parsed.hasBold) {
      return wrapText(context, paragraph, maxWidth).map((text) => ({ text }));
    }

    const lines = wrapRichParagraph(context, parsed.tokens, maxWidth, fontSize);
    context.font = normalFont;
    return lines;
  });

  const getLineWidth = (line) =>
    line.tokens ? line.width : context.measureText(line.text).width;

  const lineHeight = fontSize * 1.25;

  const lineCount = paragraphs.reduce(
    (total, lines) => total + Math.max(1, lines.length),
    0
  );

  const totalHeight =
    lineCount * lineHeight +
    Math.max(0, paragraphs.length - 1) * gap;

  canvas.lineCount = lineCount;

  let centerY;

  if (state.position === "top") {
    centerY = safeTop + totalHeight / 2;
  } else if (state.position === "bottom") {
    centerY = safeBottom - totalHeight / 2;
  } else {
    centerY = safeTop + safeHeight / 2;
  }

  centerY += (state.offset / 100) * height * 0.35;

  let x;

  if (state.alignment === "left") {
    x = safeLeft;
  } else if (state.alignment === "right") {
    x = safeRight;
  } else {
    x = width / 2;
  }

  x += (state.offsetX / 100) * safeWidth;

  if (state.blurEnabled && drawBox) {
    let widest = 0;

    paragraphs.flat().forEach((line) => {
      widest = Math.max(widest, getLineWidth(line));
    });

    const padX = fontSize * 0.55;
    const padY = fontSize * 0.32;

    const boxWidth = Math.min(
      widest + padX * 2,
      safeWidth
    );

    const boxHeight = totalHeight + padY * 2;

    let boxX = x - boxWidth / 2;

    if (state.alignment === "left") {
      boxX = x - padX;
    }

    if (state.alignment === "right") {
      boxX = x - boxWidth + padX;
    }

    boxX = clamp(
      boxX,
      safeLeft,
      safeRight - boxWidth
    );

    context.save();

    context.fillStyle =
      `rgba(0,0,0,${clamp(state.blurStrength / 70, 0.04, 0.38)})`;

    context.beginPath();

    context.roundRect(
      boxX,
      centerY - boxHeight / 2,
      boxWidth,
      boxHeight,
      fontSize * 0.35
    );

    context.fill();
    context.restore();
  }

  const shadowStyles = {
    none: null,
    soft: ["rgba(0,0,0,.38)", fontSize * 0.12, fontSize * 0.04],
    strong: ["rgba(0,0,0,.75)", fontSize * 0.22, fontSize * 0.05]
  };
  const shadow = state.textShadow in shadowStyles
    ? shadowStyles[state.textShadow]
    : shadowStyles.soft;
  const outlineWidth =
    ({ none: 0, thin: 0.06, thick: 0.12 }[state.textOutline] || 0) * fontSize;

  context.fillStyle = state.textColor;
  context.lineJoin = "round";
  context.miterLimit = 2;

  // Menggambar satu potongan teks (stroke lalu isi) dengan bayangan sesuai pilihan.
  const paint = (text, px, py, limit) => {
    if (outlineWidth > 0) {
      context.save();
      context.shadowColor = "transparent";
      context.shadowBlur = 0;
      context.shadowOffsetY = 0;
      context.lineWidth = outlineWidth;
      context.strokeStyle = "rgba(0,0,0,.85)";
      context.strokeText(text, px, py, limit);
      context.restore();
    }

    context.save();
    if (shadow) {
      context.shadowColor = shadow[0];
      context.shadowBlur = shadow[1];
      context.shadowOffsetY = shadow[2];
    }
    context.fillText(text, px, py, limit);
    context.restore();
  };

  let lineIndex = 0;
  let y = centerY - totalHeight / 2 + lineHeight / 2;

  paragraphs.forEach((lines, index) => {
    (lines.length ? lines : [{ text: "" }]).forEach((line) => {
      if (lineIndex >= lineFrom && lineIndex < lineTo) {
        if (line.tokens) {
          let tx = state.alignment === "left"
            ? x
            : state.alignment === "right"
              ? x - line.width
              : x - line.width / 2;

          context.textAlign = "left";

          line.tokens.forEach((token, tokenIndex) => {
            if (tokenIndex > 0 && token.space) tx += line.spaceWidth;
            context.font = token.bold ? boldFont : normalFont;
            paint(token.text, tx, y);
            tx += token.width;
          });

          context.font = normalFont;
          context.textAlign = state.alignment;
        } else {
          paint(line.text, x, y, maxWidth);
        }
      }

      lineIndex += 1;
      y += lineHeight;
    });

    if (index < paragraphs.length - 1) {
      y += gap;
    }
  });

  return canvas;
}

function cropCanvasToContent(canvas) {
  const context = canvas.getContext("2d");
  if (!context) return null;

  const { width, height } = canvas;
  const pixels = new Uint32Array(context.getImageData(0, 0, width, height).data.buffer);

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if ((pixels[row + x] >>> 24) !== 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < 0) return null;

  minX = Math.max(0, minX - 2);
  minY = Math.max(0, minY - 2);
  maxX = Math.min(width - 1, maxX + 2);
  maxY = Math.min(height - 1, maxY + 2);

  minX -= minX % 2;
  minY -= minY % 2;

  let cropWidth = maxX - minX + 1;
  let cropHeight = maxY - minY + 1;
  cropWidth += cropWidth % 2;
  cropHeight += cropHeight % 2;
  cropWidth = Math.min(cropWidth, width - minX);
  cropHeight = Math.min(cropHeight, height - minY);

  const output = document.createElement("canvas");
  output.width = cropWidth;
  output.height = cropHeight;
  output.getContext("2d").drawImage(
    canvas, minX, minY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight
  );

  return { canvas: output, x: minX, y: minY };
}

function buildTextLayers(width, height) {
  const full = createTextOverlay(width, height);
  const lineCount = full.lineCount || 0;
  if (!lineCount) return [];

  if (state.textAnim !== "lines" || lineCount < 2) {
    const cropped = cropCanvasToContent(full);
    return cropped ? [cropped] : [];
  }

  const steps = Math.min(lineCount, 5);
  const layers = [];

  for (let step = 0; step < steps; step++) {
    const from = Math.floor((step * lineCount) / steps);
    const to = Math.floor(((step + 1) * lineCount) / steps);
    const canvas = createTextOverlay(width, height, {
      lineFrom: from,
      lineTo: to,
      drawBox: step === 0
    });
    const cropped = cropCanvasToContent(canvas);
    if (cropped) layers.push(cropped);
  }

  return layers;
}

function canvasToBlob(canvas) {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

function getTextTiming(count) {
  if (!count || state.textAnim === "none") return [];

  if (state.textAnim === "fade" || count === 1) {
    return Array.from({ length: count }, () => ({ start: 0.4, fade: 0.9 }));
  }

  const gap = clamp((state.duration * 0.5) / count, 0.5, 1.0);
  return Array.from({ length: count }, (_, index) => ({
    start: 0.4 + index * gap,
    fade: Math.min(0.5, gap)
  }));
}

function buildConcatList(inputName) {
  const needed = state.duration * state.speed;
  const available = Number.isFinite(state.sourceDuration)
    ? Math.max(0.2, state.sourceDuration - state.trimStart)
    : 2;
  const repeats = state.loop
    ? clamp(Math.ceil(needed / available) + 1, 1, 100)
    : 1;

  const lines = ["ffconcat version 1.0"];

  for (let index = 0; index < repeats; index++) {
    lines.push(`file '${inputName}'`);
    if (state.trimStart > 0) lines.push(`inpoint ${state.trimStart.toFixed(3)}`);
  }

  return lines.join("\n") + "\n";
}

function getEffectiveDuration() {
  let duration = state.duration;

  if (state.mediaType === "video" && !state.loop && Number.isFinite(state.sourceDuration)) {
    const available = Math.max(0.5, state.sourceDuration - state.trimStart) / state.speed;
    duration = Math.min(duration, available);
  }

  return duration;
}

function getOutputFileName() {
  return state.quotes.length > 1
    ? `quietframe-kutipan-${state.quoteIndex + 1}.mp4`
    : "quietframe-video.mp4";
}

function buildFFmpegCommand({ inputName, listName, layers, selectedAudio, outputName }) {
  const command = [];

  if (state.mediaType === "image") {
    command.push("-loop", "1", "-framerate", "30", "-i", inputName);
  } else {
    command.push("-f", "concat", "-safe", "0", "-i", listName);
  }

  layers.forEach((layer) => {
    command.push("-loop", "1", "-framerate", "30", "-i", layer.name);
  });

  const timing = getTextTiming(layers.length);
  const videoFilter = getFFmpegVideoFilter();

  const effective = getEffectiveDuration();
  const fadeLength = Math.min(0.8, effective / 3);
  const fadeStart = Math.max(0, effective - fadeLength);
  const useFadeOut = state.fadeOut && effective >= 1.5;
  const finalLabel = useFadeOut ? "vpre" : "vout";

  let graph;

  if (!layers.length) {
    graph = `[0:v]${videoFilter}[${finalLabel}]`;
  } else {
    graph = `[0:v]${videoFilter}[base]`;

    layers.forEach((layer, index) => {
      let chain = `[${index + 1}:v]format=rgba`;
      const step = timing[index];
      if (step) {
        chain += `,fade=t=in:st=${step.start.toFixed(2)}:d=${step.fade.toFixed(2)}:alpha=1`;
      }
      graph += `;${chain}[o${index}]`;
    });

    let last = "base";
    layers.forEach((layer, index) => {
      const out = index === layers.length - 1 ? finalLabel : `b${index}`;
      graph += `;[${last}][o${index}]overlay=${layer.x}:${layer.y}:format=auto:shortest=1[${out}]`;
      last = out;
    });
  }

  if (useFadeOut) {
    graph += `;[vpre]fade=t=out:st=${fadeStart.toFixed(2)}:d=${fadeLength.toFixed(2)}[vout]`;
  }

  command.push("-filter_complex", graph, "-map", "[vout]");

  if (state.mediaType === "video" && selectedAudio === "original") {
    command.push("-map", "0:a?");

    const audioFilters = [];
    if (state.speed !== 1) audioFilters.push(`atempo=${state.speed}`);
    if (useFadeOut) {
      audioFilters.push(`afade=t=out:st=${fadeStart.toFixed(2)}:d=${fadeLength.toFixed(2)}`);
    }
    if (audioFilters.length) command.push("-af", audioFilters.join(","));

    command.push("-c:a", "aac", "-b:a", "128k");
  } else {
    command.push("-an");
  }

  const quality = state.quality === "good"
    ? ["-preset", "veryfast", "-crf", "20"]
    : ["-preset", "ultrafast", "-crf", "24"];

  command.push(
    "-c:v", "libx264",
    ...quality,
    "-pix_fmt", "yuv420p",
    "-r", "30",
    "-t", String(state.duration),
    "-movflags", "+faststart",
    outputName
  );

  return command;
}

function getExportFontSize(width, height, logicalScale) {
  const requestedSize = Math.max(
    1,
    state.textSize * logicalScale
  );

  const maxWidth =
    width * (1 - SAFE_AREA.left - SAFE_AREA.right);

  const maxHeight =
    height * (1 - SAFE_AREA.top - SAFE_AREA.bottom);

  const gap = state.paragraphGap * logicalScale;

  return calculateAutoFitFontSize({
    text: state.text,
    requestedSize,
    maxWidth,
    maxHeight,
    paragraphGap: gap
  });
}

let ffmpegLoadPromise = null;
let ffmpegLoadController = null;
let exportRunId = 0;

const FFMPEG_CDN_SOURCES = [
  {
    label: "unpkg",
    core: "https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.js",
    wasm: "https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.wasm"
  },
  {
    label: "jsDelivr",
    core: "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.js",
    wasm: "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.wasm"
  }
];

let FFmpegClass = null;

async function getFFmpegClass() {
  if (FFmpegClass) return FFmpegClass;
  try {
    const module = await import("@ffmpeg/ffmpeg");
    FFmpegClass = module.FFmpeg;
  } catch (error) {
    throw new Error(
      `Modul mesin ekspor gagal dimuat (${error?.message || error}). Muat ulang halaman lalu coba lagi.`
    );
  }
  return FFmpegClass;
}

async function getFFmpegSources() {
  // Berkas disalin ke public/ffmpeg saat build (lihat scripts/copy-ffmpeg.mjs).
  const baseURL = import.meta.env?.BASE_URL || "./";
  const localBase = new URL(`${baseURL}ffmpeg/`, document.baseURI).href;

  return [
    {
      label: "server situs",
      core: `${localBase}ffmpeg-core.js`,
      wasm: `${localBase}ffmpeg-core.wasm`
    },
    ...FFMPEG_CDN_SOURCES
  ];
}

const FFMPEG_APPROX_WASM_BYTES = 32 * 1024 * 1024;
const FFMPEG_IDLE_TIMEOUT_MS = 30000;
const FFMPEG_LOAD_TIMEOUT_MS = 90000;

function formatMegabytes(bytes) {
  return (bytes / (1024 * 1024)).toFixed(1);
}

async function fetchFFmpegAsset(url, mimeType, controller, onProgress) {
  let idleTimer = null;

  const resetIdleTimer = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => controller.abort(), FFMPEG_IDLE_TIMEOUT_MS);
  };

  resetIdleTimer();

  try {
    const response = await fetch(url, { signal: controller.signal });

    if (!response.ok) {
      throw new Error(`Gagal mengunduh mesin ekspor (HTTP ${response.status}).`);
    }

    const total = Number(response.headers.get("Content-Length")) || 0;

    if (!response.body || !response.body.getReader) {
      const data = await response.arrayBuffer();
      onProgress?.(data.byteLength, total || data.byteLength);
      return URL.createObjectURL(new Blob([data], { type: mimeType }));
    }

    const reader = response.body.getReader();
    const chunks = [];
    let received = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      chunks.push(value);
      received += value.length;
      resetIdleTimer();
      onProgress?.(received, total);
    }

    return URL.createObjectURL(new Blob(chunks, { type: mimeType }));
  } finally {
    clearTimeout(idleTimer);
  }
}

function createFFmpegInstance(FFmpegConstructor) {
  const ffmpeg = new FFmpegConstructor();

  ffmpeg.on("progress", ({ progress }) => {
    if (Number.isFinite(progress)) reportRenderProgress(progress);
  });

  ffmpeg.on("log", ({ message }) => {
    console.log("[QuietFrame FFmpeg]", message);

    const match = /time=(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(message || "");
    if (match) {
      const seconds = Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
      reportRenderProgress(seconds / Math.max(0.5, getEffectiveDuration()));
    }
  });

  return ffmpeg;
}

async function loadFFmpeg() {
  if (state.ffmpegReady) return;
  if (ffmpegLoadPromise) return ffmpegLoadPromise;

  ffmpegLoadPromise = (async () => {
    updateProgress(2, "Memuat mesin ekspor...");

    const FFmpegConstructor = await getFFmpegClass();
    const sources = await getFFmpegSources();
    const errors = [];

    for (const source of sources) {
      if (!state.exporting) throw new Error("Proses ekspor dibatalkan.");

      let coreURL = null;
      let wasmURL = null;
      const controller = new AbortController();
      ffmpegLoadController = controller;

      try {
        state.ffmpeg = createFFmpegInstance(FFmpegConstructor);

        let coreBytes = 0;
        let wasmBytes = 0;
        let wasmTotal = 0;

        const showDownload = () => {
          const total = wasmTotal || FFMPEG_APPROX_WASM_BYTES;
          const received = coreBytes + wasmBytes;
          const fraction = clamp(received / total, 0, 1);
          const percent = 3 + Math.round(fraction * 4);
          updateProgress(
            percent,
            `Mengunduh mesin ekspor (${formatMegabytes(received)} MB)...`
          );
        };

        updateProgress(3, `Mengunduh mesin ekspor (${source.label})...`);

        [coreURL, wasmURL] = await Promise.all([
          fetchFFmpegAsset(source.core, "text/javascript", controller, (received) => {
            coreBytes = received;
            showDownload();
          }),
          fetchFFmpegAsset(source.wasm, "application/wasm", controller, (received, total) => {
            wasmBytes = received;
            wasmTotal = total;
            showDownload();
          })
        ]);

        if (!state.exporting) throw new Error("Proses ekspor dibatalkan.");

        updateProgress(7, "Menyalakan mesin ekspor...");

        let loadTimer;

        await Promise.race([
          state.ffmpeg.load({ coreURL, wasmURL }),
          new Promise((_, reject) => {
            loadTimer = setTimeout(() => {
              reject(new Error("Waktu pemuatan mesin ekspor habis."));
            }, FFMPEG_LOAD_TIMEOUT_MS);
          })
        ]).finally(() => clearTimeout(loadTimer));

        state.ffmpegReady = true;
        return;
      } catch (error) {
        if (!state.exporting) throw new Error("Proses ekspor dibatalkan.");

        const message = controller.signal.aborted
          ? "unduhan terhenti terlalu lama"
          : error?.message || String(error);

        errors.push(`${source.label}: ${message}`);
        console.warn("[QuietFrame] Sumber FFmpeg gagal:", source.label, error);

        try {
          await state.ffmpeg?.terminate();
        } catch {}

        state.ffmpeg = null;
        state.ffmpegReady = false;
      } finally {
        if (coreURL) URL.revokeObjectURL(coreURL);
        if (wasmURL) URL.revokeObjectURL(wasmURL);
        if (ffmpegLoadController === controller) ffmpegLoadController = null;
      }
    }

    throw new Error(
      `Mesin ekspor gagal dimuat. Periksa koneksi internet lalu coba lagi. (${errors.join(" | ")})`
    );
  })();

  try {
    await ffmpegLoadPromise;
  } finally {
    ffmpegLoadPromise = null;
  }
}

function getOutputDimensions() {
  const height = state.resolution === 720 ? 1280 : 1920;

  return {
    width: Math.round(height * 9 / 16),
    height
  };
}

function getFFmpegVideoFilter() {
  const { width, height } = getOutputDimensions();

  const filters = [];

  if (state.mediaType === "video" && state.speed !== 1) {
    filters.push(`setpts=PTS/${state.speed}`);
  }

  if (state.mediaType === "image" && state.motion) {
    const factor = width <= 720 ? 2 : 1.5;
    const bigWidth = Math.round((width * factor) / 2) * 2;
    const bigHeight = Math.round((height * factor) / 2) * 2;
    const frames = Math.max(30, state.duration * 30);

    filters.push(
      `scale=${bigWidth}:${bigHeight}:force_original_aspect_ratio=increase`,
      `crop=${bigWidth}:${bigHeight}`,
      `zoompan=z='1+0.12*on/${frames}':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d=1:s=${width}x${height}:fps=30`,
      "setsar=1"
    );
  } else {
    filters.push(
      `scale=${width}:${height}:force_original_aspect_ratio=increase`,
      `crop=${width}:${height}`,
      "setsar=1"
    );
  }

  filters.push(...(FILTER_MAP[state.filter] || []));

  filters.push(
    `eq=brightness=${(state.brightness - 100) / 100}:contrast=${state.contrast / 100}:saturation=${state.saturation / 100}`
  );

  if (state.temperature !== 0) {
    const amount = state.temperature / 100;
    filters.push(`colorbalance=rs=${amount}:bs=${-amount}`);
  }

  if (state.vignette > 0) {
    const angle = (1.25 - (state.vignette / 60) * 0.85).toFixed(3);
    filters.push(`vignette=angle=${angle}:eval=init`);
  }

  if (state.grain > 0) {
    filters.push(`noise=alls=${state.grain}:allf=t+u`);
  }

  if (state.dim > 0) {
    const factor = (1 - state.dim / 100).toFixed(3);
    filters.push(`colorchannelmixer=rr=${factor}:gg=${factor}:bb=${factor}`);
  }

  return filters.join(",");
}

function updateProgress(percent, label) {
  setText(progressPercent, `${percent}%`);
  setText(progressLabel, label);

  if (progressBar) {
    progressBar.style.width = `${percent}%`;
  }
}

function validateExport() {
  if (!state.file) {
    showError("Pilih video atau foto terlebih dahulu.");
    return false;
  }

  if (
    !Number.isInteger(state.duration) ||
    state.duration < 1 ||
    state.duration > MAX_DURATION_SECONDS
  ) {
    showError("Durasi harus bilangan bulat antara 1 sampai 60 detik.");
    return false;
  }

  if (!state.mediaType) {
    showError("Jenis media tidak dikenali.");
    return false;
  }

  return true;
}

function cancelExport() {
  if (!state.exporting) return;

  exportRunId++;
  state.exporting = false;
  ffmpegLoadController?.abort();

  const activeFFmpeg = state.ffmpeg;
  state.ffmpeg = null;
  state.ffmpegReady = false;
  ffmpegLoadPromise = null;

  try {
    activeFFmpeg?.terminate();
  } catch {}

  if (exportButton) {
    exportButton.disabled = false;
    exportButton.classList.remove("loading");
  }

  setExportPhase("idle");
  updateProgress(0, "Ekspor dibatalkan.");
}

async function exportVideo() {
  if (state.exporting) return;

  clearExportMessages();

  if (!validateExport()) return;

  state.exporting = true;
  const thisExportRun = ++exportRunId;
  setExportPhase("working");

  if (exportButton) {
    exportButton.disabled = true;
    exportButton.classList.add("loading");
  }

  exportProgress?.classList.add("visible");

  updateProgress(0, "Menyiapkan media...");

  const inputName = `quietframe-input.${state.mediaExtension}`;
  const listName = "quietframe-list.txt";
  const outputName = "quietframe-output.mp4";
  const writtenFiles = [inputName, listName, outputName];

  try {
    await loadFFmpeg();
    if (thisExportRun !== exportRunId) return;

    const ffmpeg = state.ffmpeg;

    updateProgress(8, "Membaca media...");

    for (const name of writtenFiles) {
      try {
        await ffmpeg.deleteFile(name);
      } catch {}
    }

    await ffmpeg.writeFile(inputName, await fetchFile(state.file));
    if (thisExportRun !== exportRunId) return;

    updateProgress(20, "Membuat teks...");

    const dimensions = getOutputDimensions();
    const layers = buildTextLayers(dimensions.width, dimensions.height);

    for (let index = 0; index < layers.length; index++) {
      const blob = await canvasToBlob(layers[index].canvas);

      if (!blob) {
        throw new Error("Gagal membuat lapisan teks.");
      }

      layers[index].name = `quietframe-text-${index}.png`;
      writtenFiles.push(layers[index].name);

      try {
        await ffmpeg.deleteFile(layers[index].name);
      } catch {}

      await ffmpeg.writeFile(layers[index].name, await fetchFile(blob));
    }

    if (thisExportRun !== exportRunId) return;

    updateProgress(30, "Menyiapkan ekspor...");

    const selectedAudio =
      $('input[name="audioMode"]:checked')?.value || "original";

    if (state.mediaType === "video") {
      await ffmpeg.writeFile(
        listName,
        new TextEncoder().encode(buildConcatList(inputName))
      );
    }

    const command = buildFFmpegCommand({
      inputName,
      listName,
      layers,
      selectedAudio,
      outputName
    });

    updateProgress(40, "Merender video...");

    state.renderFraction = 0;
    state.etaSmooth = 0;
    state.renderStartedAt = performance.now();

    const exitCode = await ffmpeg.exec(command);
    state.renderStartedAt = 0;
    if (thisExportRun !== exportRunId) return;

    if (exitCode !== 0) {
      throw new Error(
        "Proses ekspor gagal. Coba gunakan resolusi 720p atau file media lain."
      );
    }

    updateProgress(94, "Menyiapkan hasil...");

    const outputData = await ffmpeg.readFile(outputName);
    if (thisExportRun !== exportRunId) return;

    const outputBlob = new Blob([outputData], { type: "video/mp4" });

    if (state.outputURL) {
      URL.revokeObjectURL(state.outputURL);
    }

    state.outputBlob = outputBlob;
    state.outputURL = URL.createObjectURL(outputBlob);

    if (downloadButton) {
      downloadButton.href = state.outputURL;
      downloadButton.download = getOutputFileName();
      downloadButton.classList.add("visible");
    }

    updateShareButton(outputBlob);

    updateProgress(100, "Video selesai dibuat.");

    exportResult?.classList.add("visible");
    setExportPhase("done");

    setText(progressLabel, "Ekspor berhasil");

    for (const name of writtenFiles) {
      try {
        await ffmpeg.deleteFile(name);
      } catch {}
    }
  } catch (error) {
    if (thisExportRun !== exportRunId) return;

    console.error("QuietFrame export error:", error);

    showError(
      `Gagal memproses media: ${error.message || "Terjadi kesalahan."}`
    );

    state.lastError = error.message || String(error);
    state.renderStartedAt = 0;
    setText(progressLabel, "Ekspor gagal");
    setExportPhase("error");
  } finally {
    if (thisExportRun === exportRunId) {
      state.exporting = false;

      if (exportButton) {
        exportButton.disabled = false;
        exportButton.classList.remove("loading");
      }
    }
  }
}

exportButton?.addEventListener("click", exportVideo);
reExportButton?.addEventListener("click", exportVideo);

downloadButton?.addEventListener("click", (event) => {
  if (!state.outputURL) {
    event.preventDefault();
    showError("Video belum berhasil dibuat.");
  }
});

function createPreviewFullscreenButton() {
  const topline = $(".preview-topline");

  if (!topline || $("#previewFullscreen")) return;

  fullscreenButton = document.createElement("button");

  fullscreenButton.type = "button";
  fullscreenButton.id = "previewFullscreen";
  fullscreenButton.className = "preview-fullscreen-button";
  fullscreenButton.textContent = "Perbesar";

  fullscreenButton.setAttribute("aria-pressed", "false");

  fullscreenButton.addEventListener("click", () => {
    document.body.classList.contains("preview-expanded")
      ? exitPreviewFullscreen()
      : enterPreviewFullscreen();
  });

  topline.appendChild(fullscreenButton);
}

function enterPreviewFullscreen() {
  if (state.stage !== 2) return;

  document.body.classList.add("preview-expanded");

  if (fullscreenButton) {
    fullscreenButton.textContent = "Tutup";
    fullscreenButton.setAttribute("aria-pressed", "true");
  }

  requestAnimationFrame(() => {
    updateQuotePreview();
    updateMediaAppearance();
  });
}

function exitPreviewFullscreen() {
  document.body.classList.remove("preview-expanded");

  if (fullscreenButton) {
    fullscreenButton.textContent = "Perbesar";
    fullscreenButton.setAttribute("aria-pressed", "false");
  }

  requestAnimationFrame(() => {
    updateQuotePreview();
    updateMediaAppearance();
  });
}

document.addEventListener("keydown", (event) => {
  if (
    event.key === "Escape" &&
    document.body.classList.contains("preview-expanded")
  ) {
    exitPreviewFullscreen();
  }
});

createPreviewFullscreenButton();

if ("ResizeObserver" in window && previewScreen) {
  const observer = new ResizeObserver(() => {
    if (state.stage === 2) {
      updateQuotePreview();
    }
  });

  observer.observe(previewScreen);
} else {
  window.addEventListener("resize", updateQuotePreview);
}

function initialize() {
  rebuildStageHistory(1);
  showStage(1, { skipHistory: true });

  updateCharacterCount();
  updateQuotePreview();
  updateMediaAppearance();

  setText(textSizeValue, `${state.textSize}`);
  setText(textOffsetValue, "0%");
  setText(textOffsetXValue, "0%");
  setText(paragraphGapValue, `${state.paragraphGap}px`);
  setText(blurStrengthValue, state.blurStrength);

  setText($("#brightnessValue"), "100%");
  setText($("#contrastValue"), "100%");
  setText($("#saturationValue"), "100%");
  setText($("#temperatureValue"), "0");

  if (textSize) {
    textSize.min = "0";
    textSize.max = "120";
  }

  if (textOffsetX) {
    textOffsetX.min = "-18";
    textOffsetX.max = "18";
  }

  if (customDuration) {
    customDuration.value = "";
  }

  if (previewVideo) {
    previewVideo.style.display = "none";
  }

  if (previewImage) {
    previewImage.style.display = "none";
  }
}

initialize();
// ---- Bagikan / simpan ke Galeri ----
function updateShareButton(blob) {
  if (!shareButton) return;

  try {
    const testFile = new File([blob], getOutputFileName(), { type: "video/mp4" });
    shareButton.hidden = !(navigator.canShare && navigator.canShare({ files: [testFile] }));
  } catch {
    shareButton.hidden = true;
  }
}

shareButton?.addEventListener("click", async () => {
  if (!state.outputBlob) return;

  const file = new File([state.outputBlob], getOutputFileName(), { type: "video/mp4" });

  try {
    await navigator.share({ files: [file], title: "QuietFrame" });
  } catch (error) {
    if (error?.name === "AbortError") return;
    // Cadangan: unduh biasa
    if (downloadButton && state.outputURL) downloadButton.click();
  }
});

// ---- Animasi teks muncul perlahan (pratinjau) ----
function replayQuoteFade() {
  if (!previewQuote) return;
  previewQuote.classList.remove("fade-in-demo", "lines-demo");
  void previewQuote.offsetWidth;
  if (state.textAnim === "fade") previewQuote.classList.add("fade-in-demo");
  else if (state.textAnim === "lines") previewQuote.classList.add("lines-demo");
}
let lastPreviewTime = 0;
previewVideo?.addEventListener("timeupdate", () => {
  if (state.textAnim !== "none" && previewVideo.currentTime < lastPreviewTime - 0.5) {
    replayQuoteFade();
  }
  lastPreviewTime = previewVideo.currentTime;
});

// ---- Peringatan browser di dalam aplikasi ----
function isInAppBrowser() {
  const ua = navigator.userAgent || "";
  return (
    /FBAN|FBAV|FB_IAB|Instagram|Line\/|TikTok|musical_ly|BytedanceWebview|Snapchat|MicroMessenger|Twitter|Telegram/i.test(ua) ||
    (/Android/i.test(ua) && /; wv\)/.test(ua))
  );
}

(function setupInAppWarning() {
  const banner = $("#inappWarning");
  if (!banner || !isInAppBrowser()) return;

  try {
    if (sessionStorage.getItem("quietframe-inapp-dismissed") === "1") return;
  } catch {}

  banner.hidden = false;

  $("#inappClose")?.addEventListener("click", () => {
    banner.hidden = true;
    try {
      sessionStorage.setItem("quietframe-inapp-dismissed", "1");
    } catch {}
  });
})();

// =========================================================
// Kontrol segmented (bayangan, garis tepi, animasi, kecepatan)
// =========================================================
function syncSegGroup(group) {
  const key = group.dataset.key;
  group.querySelectorAll(".seg-option").forEach((button) => {
    button.classList.toggle("active", button.dataset.value === String(state[key]));
  });
}

$$(".seg-group").forEach((group) => {
  group.addEventListener("click", (event) => {
    const button = event.target.closest(".seg-option");
    if (!button || !group.contains(button)) return;

    const key = group.dataset.key;
    state[key] = group.dataset.type === "number"
      ? Number(button.dataset.value)
      : button.dataset.value;

    syncSegGroup(group);

    if (key === "speed") {
      applyPlaybackSettings();
      updateDurationHint();
    } else if (key === "textAnim") {
      replayQuoteFade();
    }

    updateQuotePreview();
    scheduleSessionSave();
  });
});

// =========================================================
// Media: mulai dari, kecepatan, ulangi, gerak pelan
// =========================================================
function updateMediaControlsVisibility() {
  const panel = $("#panel-media");
  if (panel) panel.dataset.type = state.mediaType || "";
}

function getTrimMax() {
  const duration = state.sourceDuration;
  return Number.isFinite(duration)
    ? Math.max(0, Math.floor((duration - 0.5) * 10) / 10)
    : 0;
}

function configureTrimSlider() {
  const slider = $("#trimStart");
  if (!slider) return;

  const max = getTrimMax();
  slider.max = String(max);
  slider.disabled = max <= 0;
  state.trimStart = clamp(Number(state.trimStart) || 0, 0, max);
  slider.value = String(state.trimStart);
  setText($("#trimStartValue"), `${state.trimStart.toFixed(1)} dtk`);
}

function applyPlaybackSettings() {
  if (!previewVideo || state.mediaType !== "video") return;
  previewVideo.playbackRate = state.speed;
}

function seekPreviewToTrim() {
  if (!previewVideo || state.mediaType !== "video") return;
  try {
    previewVideo.currentTime = state.trimStart;
  } catch {}
}

$("#trimStart")?.addEventListener("input", (event) => {
  state.trimStart = Number(event.target.value) || 0;
  setText($("#trimStartValue"), `${state.trimStart.toFixed(1)} dtk`);
  seekPreviewToTrim();
  updateDurationHint();
  scheduleSessionSave();
});

$("#loopVideo")?.addEventListener("change", (event) => {
  state.loop = event.target.checked;
  updateDurationHint();
  scheduleSessionSave();
});

$("#motionZoom")?.addEventListener("change", (event) => {
  state.motion = event.target.checked;
  updateDurationHint();
  scheduleSessionSave();
});

previewVideo?.addEventListener("play", applyPlaybackSettings);

// Pratinjau mengulang dari titik "Mulai dari", bukan dari detik 0.
previewVideo?.addEventListener("timeupdate", () => {
  if (state.mediaType !== "video") return;

  const consumed = state.duration * state.speed;
  const naturalEnd = state.trimStart + consumed;
  const end = Number.isFinite(state.sourceDuration)
    ? Math.min(state.sourceDuration, naturalEnd)
    : naturalEnd;
  const time = previewVideo.currentTime;

  if (time >= end - 0.08 || time < state.trimStart - 0.25) {
    previewVideo.currentTime = state.trimStart;
  }
});

// =========================================================
// Latar polos / gradasi tanpa upload
// =========================================================
const BACKGROUNDS = {
  midnight: { name: "Tengah malam", stops: ["#070b1f", "#1d2b5a"] },
  dusk: { name: "Senja", stops: ["#2a1450", "#e0775a"] },
  forest: { name: "Hutan", stops: ["#06140f", "#34624b"] },
  rose: { name: "Mawar", stops: ["#240c1b", "#a35670"] },
  sand: { name: "Pasir", stops: ["#2b2218", "#b09468"] },
  black: { name: "Hitam", stops: ["#000000", "#14141a"] }
};

async function createBackgroundFile(key) {
  const definition = BACKGROUNDS[key];
  if (!definition) return null;

  const width = 720;
  const height = 1280;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return null;

  const gradient = context.createLinearGradient(width * 0.28, 0, width * 0.72, height);
  gradient.addColorStop(0, definition.stops[0]);
  gradient.addColorStop(1, definition.stops[1]);
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);

  const glow = context.createRadialGradient(
    width / 2, height * 0.43, width * 0.11,
    width / 2, height / 2, height * 0.78
  );
  glow.addColorStop(0, "rgba(255,255,255,.07)");
  glow.addColorStop(1, "rgba(0,0,0,.35)");
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);

  const blob = await canvasToBlob(canvas);
  if (!blob) return null;

  return new File([blob], `latar-${key}.png`, { type: "image/png" });
}

$$(".bg-swatch").forEach((button) => {
  const definition = BACKGROUNDS[button.dataset.bg];
  if (!definition) return;

  button.style.background =
    `linear-gradient(160deg, ${definition.stops[0]}, ${definition.stops[1]})`;
  button.title = definition.name;

  button.addEventListener("click", async () => {
    const file = await createBackgroundFile(button.dataset.bg);
    if (!file) {
      showFatalBanner("Latar gagal dibuat di browser ini. Coba pilih foto atau video.");
      return;
    }
    acceptMediaFile(file, {
      background: true,
      displayName: `Latar: ${definition.name}`
    });
  });
});

// =========================================================
// Gaya cepat (preset)
// =========================================================
const STYLE_PRESETS = {
  minimal: {
    font: "clean", textColor: "#ffffff", textSize: 30,
    position: "center", alignment: "center", offset: 0, offsetX: 0,
    filter: "normal", brightness: 100, contrast: 100, saturation: 100, temperature: 0,
    dim: 15, vignette: 0, grain: 0, textShadow: "soft", textOutline: "none", textAnim: "fade", blurEnabled: false
  },
  cinematic: {
    font: "serif", textColor: "#f2e6d5", textSize: 32,
    position: "center", alignment: "center", offset: 0, offsetX: 0,
    filter: "cinematic", brightness: 100, contrast: 105, saturation: 90, temperature: 0,
    dim: 25, vignette: 30, grain: 8, textShadow: "soft", textOutline: "none", textAnim: "fade", blurEnabled: false
  },
  galau: {
    font: "typewriter", textColor: "#b8d8e8", textSize: 28,
    position: "center", alignment: "center", offset: 0, offsetX: 0,
    filter: "blue", brightness: 100, contrast: 100, saturation: 85, temperature: 0,
    dim: 30, vignette: 35, grain: 10, textShadow: "strong", textOutline: "none", textAnim: "lines", blurEnabled: false
  },
  hangat: {
    font: "classic", textColor: "#f4d06f", textSize: 32,
    position: "center", alignment: "center", offset: 0, offsetX: 0,
    filter: "warm", brightness: 100, contrast: 100, saturation: 100, temperature: 8,
    dim: 20, vignette: 15, grain: 4, textShadow: "soft", textOutline: "none", textAnim: "fade", blurEnabled: false
  },
  tegas: {
    font: "bold", textColor: "#ffffff", textSize: 38,
    position: "center", alignment: "center", offset: 0, offsetX: 0,
    filter: "deep", brightness: 100, contrast: 100, saturation: 100, temperature: 0,
    dim: 20, vignette: 0, grain: 0, textShadow: "strong", textOutline: "thin", textAnim: "none", blurEnabled: false
  }
};

function applyStylePreset(key) {
  const preset = STYLE_PRESETS[key];
  if (!preset) return;

  Object.assign(state, preset);
  syncStyleControls();
  updateQuotePreview();
  updateMediaAppearance();
  replayQuoteFade();
  scheduleSessionSave();
}

$$(".preset-chip").forEach((chip) => {
  chip.addEventListener("click", () => applyStylePreset(chip.dataset.preset));
});

// =========================================================
// Saran durasi dari panjang kutipan
// =========================================================
function getSuggestedDuration() {
  const text = (state.text || "").trim();
  if (!text) return null;

  const words = text.split(/\s+/).filter(Boolean).length;
  return clamp(Math.ceil(words / 2.8 + 4), 6, MAX_DURATION_SECONDS);
}

function updateDurationSuggestion() {
  const chip = $("#suggestDuration");
  if (!chip) return;

  const suggested = getSuggestedDuration();

  if (!suggested || suggested === state.duration) {
    chip.hidden = true;
    return;
  }

  chip.hidden = false;
  chip.textContent = `Saran: ${suggested} dtk`;
  chip.dataset.value = String(suggested);
}

$("#suggestDuration")?.addEventListener("click", (event) => {
  const value = Number(event.currentTarget.dataset.value);
  if (setDuration(value, true)) scheduleSessionSave();
});

// =========================================================
// Putar hasil sebelum disimpan
// =========================================================
const resultPlayer = $("#resultPlayer");
const resultVideo = $("#resultVideo");

function closeResultPlayer() {
  if (!resultPlayer || !resultVideo) return;
  resultVideo.pause();
  resultVideo.removeAttribute("src");
  resultVideo.load();
  resultPlayer.hidden = true;
}

$("#playResultButton")?.addEventListener("click", () => {
  if (!state.outputURL || !resultPlayer || !resultVideo) return;
  resultVideo.src = state.outputURL;
  resultPlayer.hidden = false;
  resultVideo.play().catch(() => {});
});

$("#closeResult")?.addEventListener("click", closeResultPlayer);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && resultPlayer && !resultPlayer.hidden) {
    closeResultPlayer();
  }
});

// =========================================================
// Garis zona aman TikTok (muncul saat menggeser teks)
// =========================================================
(function setupSafeZoneGuide() {
  const guide = $("#safeZoneGuide");
  if (!guide) return;

  guide.style.left = `${SAFE_AREA.left * 100}%`;
  guide.style.right = `${SAFE_AREA.right * 100}%`;
  guide.style.top = `${SAFE_AREA.top * 100}%`;
  guide.style.bottom = `${SAFE_AREA.bottom * 100}%`;
})();

// =========================================================
// Pasang di layar utama HP (PWA) + cache mesin ekspor
// =========================================================
(function setupPWA() {
  try {
    const baseURL = import.meta.env?.BASE_URL || "./";
    const base = new URL(baseURL, document.baseURI).href;

    const manifest = document.createElement("link");
    manifest.rel = "manifest";
    manifest.href = `${base}manifest.webmanifest`;
    document.head.appendChild(manifest);

    const touchIcon = document.createElement("link");
    touchIcon.rel = "apple-touch-icon";
    touchIcon.href = `${base}icons/apple-touch-icon.png`;
    document.head.appendChild(touchIcon);

    const secure = location.protocol === "https:" || location.hostname === "localhost";

    if ("serviceWorker" in navigator && secure) {
      navigator.serviceWorker
        .register(`${base}sw.js`, { scope: base })
        .catch((error) => console.warn("[QuietFrame] Service worker gagal:", error));
    }
  } catch (error) {
    console.warn("[QuietFrame] Pengaturan PWA dilewati:", error);
  }
})();

// =========================================================
// Notifikasi kecil
// =========================================================
function showToast(message, duration = 2400) {
  let toast = document.getElementById("quietframeToast");

  if (!toast) {
    toast = document.createElement("div");
    toast.id = "quietframeToast";
    toast.className = "toast";
    toast.setAttribute("role", "status");
    document.body.appendChild(toast);
  }

  toast.textContent = message;
  toast.classList.add("visible");

  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("visible"), duration);
}

// =========================================================
// Beberapa kutipan
// =========================================================
function parseQuotes(raw) {
  const parts = String(raw || "")
    .split(/^\s*-{3,}\s*$/m)
    .map((part) => part.trim().slice(0, 500))
    .filter((part) => part.length);

  return parts.length ? parts : [""];
}

function joinQuotes(list) {
  return list.join("\n---\n");
}

function syncQuotesFromText() {
  // Di halaman awal editor belum aktif, jadi jangan menimpa isian pengguna.
  if (document.body.dataset.stage === "1") return;

  if (!Array.isArray(state.quotes) || !state.quotes.length) {
    state.quotes = [state.text];
  }

  state.quoteIndex = clamp(state.quoteIndex, 0, state.quotes.length - 1);
  state.quotes[state.quoteIndex] = state.text;

  if (quoteInput) quoteInput.value = joinQuotes(state.quotes);

  updateCharacterCount();
  updateQuoteCounters();
}

function updateQuoteCounters() {
  const total = Math.max(1, state.quotes.length);
  const position = state.quoteIndex + 1;

  setText($("#quoteCounter"), `Kutipan ${position}/${total}`);
  setText($("#exportQuoteLabel"), `Kutipan ${position} dari ${total}`);

  const pick = $("#exportQuotePick");
  if (pick) pick.hidden = total < 2;

  ["#quotePrev", "#exportQuotePrev"].forEach((selector) => {
    const button = $(selector);
    if (button) button.disabled = state.quoteIndex <= 0;
  });

  ["#quoteNext", "#exportQuoteNext"].forEach((selector) => {
    const button = $(selector);
    if (button) button.disabled = state.quoteIndex >= total - 1;
  });

  const deleteButton = $("#quoteDelete");
  if (deleteButton) deleteButton.disabled = total < 2;
}

function selectQuote(index) {
  if (state.exporting || !state.quotes.length) return;

  endInlineEdit();
  if (editorQuote) state.quotes[state.quoteIndex] = editorQuote.value;

  state.quoteIndex = clamp(index, 0, state.quotes.length - 1);
  state.text = state.quotes[state.quoteIndex];
  if (editorQuote) editorQuote.value = state.text;

  updateQuotePreview();

  if (document.body.dataset.stage === "3") clearExportMessages();

  replayQuoteFade();
  scheduleSessionSave();
}

function addQuote(text = "") {
  if (state.quotes.length >= 50) {
    showToast("Maksimal 50 kutipan.");
    return;
  }

  if (editorQuote) state.quotes[state.quoteIndex] = editorQuote.value;
  state.quotes.splice(state.quoteIndex + 1, 0, text);
  selectQuote(state.quoteIndex + 1);

  if (!text) setTimeout(() => startInlineEdit(), 80);
}

$("#quotePrev")?.addEventListener("click", () => selectQuote(state.quoteIndex - 1));
$("#quoteNext")?.addEventListener("click", () => selectQuote(state.quoteIndex + 1));
$("#exportQuotePrev")?.addEventListener("click", () => selectQuote(state.quoteIndex - 1));
$("#exportQuoteNext")?.addEventListener("click", () => selectQuote(state.quoteIndex + 1));
$("#quoteAdd")?.addEventListener("click", () => addQuote(""));

$("#quoteDelete")?.addEventListener("click", () => {
  if (state.quotes.length < 2) return;
  if (!window.confirm("Hapus kutipan ini?")) return;

  state.quotes.splice(state.quoteIndex, 1);
  state.quoteIndex = clamp(state.quoteIndex, 0, state.quotes.length - 1);
  state.text = state.quotes[state.quoteIndex];
  if (editorQuote) editorQuote.value = state.text;

  updateQuotePreview();
  scheduleSessionSave();
});

// =========================================================
// Kutipan tersimpan (tersimpan di browser, lintas tab)
// =========================================================
const SAVED_QUOTES_KEY = "quietframe-saved-quotes";

function loadSavedQuotes() {
  try {
    const list = JSON.parse(localStorage.getItem(SAVED_QUOTES_KEY) || "[]");
    return Array.isArray(list) ? list.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function persistSavedQuotes(list) {
  try {
    localStorage.setItem(SAVED_QUOTES_KEY, JSON.stringify(list.slice(0, 40)));
    return true;
  } catch {
    return false;
  }
}

function renderLibrary() {
  const container = $("#libraryList");
  if (!container) return;

  const quotes = loadSavedQuotes();
  container.replaceChildren();

  if (!quotes.length) {
    const empty = document.createElement("p");
    empty.className = "sheet-empty";
    empty.textContent = "Belum ada kutipan tersimpan. Ketuk Simpan untuk menyimpan kutipan yang sedang dibuka.";
    container.appendChild(empty);
    return;
  }

  const makeButton = (label, handler) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip-btn";
    button.textContent = label;
    button.addEventListener("click", handler);
    return button;
  };

  quotes.forEach((quote, index) => {
    const item = document.createElement("div");
    item.className = "sheet-item";

    const text = document.createElement("p");
    text.textContent = quote;

    const actions = document.createElement("div");
    actions.className = "sheet-item-actions";

    actions.appendChild(makeButton("Pakai", () => {
      if (editorQuote) editorQuote.value = quote;
      updateQuotePreview();
      scheduleSessionSave();
      closeLibrary();
    }));

    actions.appendChild(makeButton("＋ Tambah", () => {
      closeLibrary();
      addQuote(quote);
    }));

    actions.appendChild(makeButton("Hapus", () => {
      const next = loadSavedQuotes();
      next.splice(index, 1);
      persistSavedQuotes(next);
      renderLibrary();
    }));

    item.append(text, actions);
    container.appendChild(item);
  });
}

function openLibrary() {
  renderLibrary();
  const sheet = $("#librarySheet");
  if (sheet) sheet.hidden = false;
}

function closeLibrary() {
  const sheet = $("#librarySheet");
  if (sheet) sheet.hidden = true;
}

$("#quoteLibrary")?.addEventListener("click", openLibrary);
$("#libraryClose")?.addEventListener("click", closeLibrary);

$("#quoteSave")?.addEventListener("click", () => {
  const text = (editorQuote?.value || "").trim();

  if (!text) {
    showToast("Tulis kutipan dulu sebelum menyimpan.");
    return;
  }

  const list = loadSavedQuotes().filter((item) => item !== text);
  list.unshift(text);

  showToast(persistSavedQuotes(list) ? "Kutipan disimpan." : "Penyimpanan browser penuh atau dimatikan.");
});

// =========================================================
// Mulai ulang
// =========================================================
async function deleteTabSession() {
  const database = await openSessionDB();

  await new Promise((resolve, reject) => {
    const transaction = database.transaction(SESSION_STORE_NAME, "readwrite");
    const store = transaction.objectStore(SESSION_STORE_NAME);
    store.delete(SESSION_META_KEY);
    store.delete(SESSION_FILE_KEY);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

$("#resetAll")?.addEventListener("click", async () => {
  if (!window.confirm("Mulai dari awal? Video, teks, dan semua pengaturan di tab ini akan dihapus.")) {
    return;
  }

  cancelExport();

  // Hentikan penyimpanan otomatis supaya data lama tidak tertulis ulang saat halaman dimuat ulang.
  restoringSession = true;
  clearTimeout(sessionSaveTimer);

  try {
    await deleteTabSession();
  } catch (error) {
    console.warn("[QuietFrame] Sesi tab belum dapat dihapus:", error);
  }

  try {
    sessionStorage.removeItem(TAB_ID_STORAGE_KEY);
  } catch {}

  window.location.reload();
});

// =========================================================
// Saran gelapkan latar jika terlalu terang
// =========================================================
let brightDismissedFor = null;
let brightCheckTimer = null;

function hexLuma(hex) {
  const match = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || "");
  if (!match) return 1;
  const [r, g, b] = [match[1], match[2], match[3]].map((part) => parseInt(part, 16));
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function measureBackgroundLuma() {
  const isVideo = state.mediaType === "video";
  const source = isVideo ? previewVideo : previewImage;
  if (!source) return null;

  const sourceWidth = isVideo ? previewVideo.videoWidth : previewImage.naturalWidth;
  const sourceHeight = isVideo ? previewVideo.videoHeight : previewImage.naturalHeight;
  if (!sourceWidth || !sourceHeight) return null;
  if (isVideo && previewVideo.readyState < 2) return null;

  const ratio = 9 / 16;
  let cropWidth = sourceWidth;
  let cropHeight = sourceHeight;

  if (sourceWidth / sourceHeight > ratio) cropWidth = sourceHeight * ratio;
  else cropHeight = sourceWidth / ratio;

  const canvas = document.createElement("canvas");
  canvas.width = 24;
  canvas.height = 42;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;

  try {
    context.drawImage(
      source,
      (sourceWidth - cropWidth) / 2, (sourceHeight - cropHeight) / 2,
      cropWidth, cropHeight,
      0, 0, 24, 42
    );

    // Pita tengah, tempat teks biasanya berada.
    const data = context.getImageData(2, 12, 20, 18).data;
    let total = 0;

    for (let index = 0; index < data.length; index += 4) {
      total += 0.2126 * data[index] + 0.7152 * data[index + 1] + 0.0722 * data[index + 2];
    }

    return total / (data.length / 4) / 255;
  } catch {
    return null;
  }
}

function hideBrightToast() {
  const toast = $("#brightToast");
  if (toast) toast.hidden = true;
}

function checkBackgroundBrightness() {
  const toast = $("#brightToast");
  if (!toast) return;

  if (document.body.dataset.stage !== "2" || !state.file) {
    toast.hidden = true;
    return;
  }

  const luma = measureBackgroundLuma();
  if (luma === null) return;

  const shouldSuggest =
    luma >= 0.58 &&
    hexLuma(state.textColor) >= 0.6 &&
    state.dim < 20 &&
    brightDismissedFor !== state.mediaURL;

  toast.hidden = !shouldSuggest;
}

function scheduleBrightnessCheck(delay = 250) {
  clearTimeout(brightCheckTimer);
  brightCheckTimer = setTimeout(checkBackgroundBrightness, delay);
}

previewVideo?.addEventListener("loadeddata", () => scheduleBrightnessCheck());
previewVideo?.addEventListener("seeked", () => scheduleBrightnessCheck());
previewImage?.addEventListener("load", () => scheduleBrightnessCheck());
startEditing?.addEventListener("click", () => scheduleBrightnessCheck(500));

$("#brightApply")?.addEventListener("click", () => {
  state.dim = Math.max(state.dim, 25);
  syncStyleControls();
  updateMediaAppearance();
  scheduleSessionSave();
  hideBrightToast();
});

$("#brightClose")?.addEventListener("click", () => {
  brightDismissedFor = state.mediaURL;
  hideBrightToast();
});

// =========================================================
// Batalkan ekspor, perkiraan sisa waktu, salin info error
// =========================================================
function formatEta(seconds) {
  const total = Math.max(1, Math.round(seconds));
  if (total < 60) return `${total} dtk`;
  return `${Math.floor(total / 60)} mnt ${total % 60} dtk`;
}

function reportRenderProgress(fraction) {
  if (!state.exporting || !state.renderStartedAt || !Number.isFinite(fraction)) return;

  state.renderFraction = Math.max(state.renderFraction, clamp(fraction, 0, 1));
  const done = state.renderFraction;
  const percent = clamp(40 + Math.round(done * 53), 40, 93);

  setText(progressPercent, `${percent}%`);
  if (progressBar) progressBar.style.width = `${percent}%`;

  if (done > 0.04 && done < 0.98) {
    const elapsed = (performance.now() - state.renderStartedAt) / 1000;

    if (elapsed > 2) {
      const remaining = (elapsed * (1 - done)) / done;
      state.etaSmooth = state.etaSmooth ? state.etaSmooth * 0.7 + remaining * 0.3 : remaining;
      setText(progressLabel, `Merender video... sisa ±${formatEta(state.etaSmooth)}`);
    }
  }
}

$("#cancelExportButton")?.addEventListener("click", () => {
  state.renderStartedAt = 0;
  cancelExport();
});

function buildErrorReport() {
  const lines = [
    `QuietFrame v${APP_VERSION}`,
    `Browser: ${navigator.userAgent}`,
    `Layar: ${window.innerWidth}x${window.innerHeight} (DPR ${window.devicePixelRatio})`,
    `Media: ${state.mediaType || "-"} .${state.mediaExtension || "-"} ${state.file ? formatFileSize(state.file.size) : "-"}` +
      ` durasi ${Number.isFinite(state.sourceDuration) ? state.sourceDuration.toFixed(1) : "-"} dtk`,
    `Pengaturan: ${state.resolution}p, ${state.duration} dtk, mulai ${state.trimStart.toFixed(1)}, ` +
      `kecepatan ${state.speed}x, ulang ${state.loop}, zoom ${state.motion}, animasi ${state.textAnim}, ` +
      `kualitas ${state.quality}, butiran ${state.grain}, vinyet ${state.vignette}, redup ${state.fadeOut}`,
    `Error: ${state.lastError || "-"}`
  ];

  return lines.join("\n");
}

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}

  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.cssText = "position:fixed;top:0;left:0;opacity:0";
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    return copied;
  } catch {
    return false;
  }
}

$("#copyErrorButton")?.addEventListener("click", async () => {
  const copied = await copyText(buildErrorReport());
  showToast(copied ? "Info error disalin. Tempel di chat." : "Gagal menyalin. Coba lagi.");
});

// =========================================================
// Redup di akhir, butiran film
// =========================================================
$("#fadeOut")?.addEventListener("change", (event) => {
  state.fadeOut = event.target.checked;
  scheduleSessionSave();
});

(function setupGrainTexture() {
  try {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    const image = context.createImageData(size, size);

    for (let index = 0; index < image.data.length; index += 4) {
      const value = Math.random() * 255;
      image.data[index] = value;
      image.data[index + 1] = value;
      image.data[index + 2] = value;
      image.data[index + 3] = 255;
    }

    context.putImageData(image, 0, 0);
    document.documentElement.style.setProperty("--grain-url", `url(${canvas.toDataURL("image/png")})`);
  } catch {}
})();

// =========================================================
// Pratinjau teks: tebal per kata dan muncul baris demi baris
// =========================================================
function renderPreviewQuote() {
  if (!previewQuote) return;

  previewQuote.replaceChildren();

  if (!String(state.text).trim()) {
    const placeholder = document.createElement("span");
    placeholder.className = "qph";
    placeholder.textContent = "Ketuk untuk menulis kutipan…";
    previewQuote.appendChild(placeholder);
    return;
  }

  const paragraphs = String(state.text).split("\n");

  paragraphs.forEach((paragraph, paragraphIndex) => {
    tokenizeParagraph(paragraph).tokens.forEach((token, index) => {
      if (token.space && index > 0) previewQuote.appendChild(document.createTextNode(" "));

      const word = document.createElement("span");
      word.className = token.bold ? "qw qb" : "qw";
      word.textContent = token.text;
      previewQuote.appendChild(word);
    });

    if (paragraphIndex < paragraphs.length - 1) {
      previewQuote.appendChild(document.createTextNode("\n"));
    }
  });
}

function assignPreviewLineGroups() {
  if (!previewQuote) return;

  const words = [...previewQuote.querySelectorAll(".qw")];
  if (!words.length) return;

  if (state.textAnim !== "lines") {
    words.forEach((word) => word.classList.remove("qw-anim"));
    return;
  }

  const tops = [];
  const wordLine = words.map((word) => {
    const top = Math.round(word.offsetTop);
    let index = tops.findIndex((value) => Math.abs(value - top) < 3);

    if (index === -1) {
      tops.push(top);
      index = tops.length - 1;
    }

    return index;
  });

  const order = tops.map((_, index) => index).sort((a, b) => tops[a] - tops[b]);
  const rank = new Map(order.map((index, position) => [index, position]));
  const lineCount = tops.length;
  const steps = Math.min(lineCount, 5);
  const gap = clamp((state.duration * 0.5) / Math.max(1, steps), 0.5, 1.0);

  words.forEach((word, index) => {
    const line = rank.get(wordLine[index]);
    const step = lineCount < 2 ? 0 : Math.floor((line * steps) / lineCount);
    word.style.setProperty("--d", `${(0.4 + step * gap).toFixed(2)}s`);
    word.classList.add("qw-anim");
  });
}

// =========================================================
// Edit teks langsung di pratinjau
// =========================================================
function placeCaretAtPoint(x, y) {
  let range = null;

  if (document.caretRangeFromPoint) {
    range = document.caretRangeFromPoint(x, y);
  } else if (document.caretPositionFromPoint) {
    const position = document.caretPositionFromPoint(x, y);
    if (position) {
      range = document.createRange();
      range.setStart(position.offsetNode, position.offset);
      range.collapse(true);
    }
  }

  const selection = window.getSelection();
  if (!selection) return;
  selection.removeAllRanges();

  if (range && previewQuote.contains(range.startContainer)) {
    selection.addRange(range);
  } else {
    const end = document.createRange();
    end.selectNodeContents(previewQuote);
    end.collapse(false);
    selection.addRange(end);
  }
}

function startInlineEdit(event) {
  if (inlineEditing || !previewQuote || document.body.dataset.stage !== "2") return;

  inlineEditing = true;

  const x = event?.clientX;
  const y = event?.clientY;

  previewQuote.classList.remove("fade-in-demo", "lines-demo");
  previewQuote.textContent = state.text;
  previewQuote.setAttribute("contenteditable", "plaintext-only");

  if (previewQuote.contentEditable !== "plaintext-only") {
    previewQuote.setAttribute("contenteditable", "true");
  }

  previewQuote.setAttribute("spellcheck", "false");
  previewScreen?.classList.add("editing-text");
  if (quotePanel) quotePanel.style.touchAction = "auto";

  const bar = $("#inlineEditBar");
  if (bar) bar.hidden = false;

  previewQuote.focus({ preventScroll: true });

  if (Number.isFinite(x) && Number.isFinite(y) && state.text) {
    placeCaretAtPoint(x, y);
  } else {
    const end = document.createRange();
    end.selectNodeContents(previewQuote);
    end.collapse(false);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(end);
  }
}

function endInlineEdit() {
  if (!inlineEditing) return;

  inlineEditing = false;
  previewQuote.removeAttribute("contenteditable");
  previewQuote.blur();
  previewScreen?.classList.remove("editing-text");
  if (quotePanel) quotePanel.style.touchAction = "none";

  const bar = $("#inlineEditBar");
  if (bar) bar.hidden = true;

  window.getSelection()?.removeAllRanges();
  updateQuotePreview();
  scheduleSessionSave();
}

previewQuote?.addEventListener("input", () => {
  if (!inlineEditing || !editorQuote) return;

  const value = previewQuote.innerText.replace(/\u00a0/g, " ").replace(/\n$/, "");
  editorQuote.value = value.slice(0, 500);
  updateQuotePreview();
  scheduleSessionSave();
});

previewQuote?.addEventListener("paste", (event) => {
  if (!inlineEditing) return;
  event.preventDefault();
  const text = (event.clipboardData || window.clipboardData)?.getData("text/plain") || "";
  document.execCommand("insertText", false, text);
});

previewQuote?.addEventListener("blur", () => {
  setTimeout(endInlineEdit, 150);
});

["#inlineBold", "#inlineDone"].forEach((selector) => {
  // Cegah fokus berpindah dari teks saat tombol ditekan.
  $(selector)?.addEventListener("pointerdown", (event) => event.preventDefault());
  $(selector)?.addEventListener("mousedown", (event) => event.preventDefault());
});

$("#inlineBold")?.addEventListener("click", () => {
  if (!inlineEditing) return;

  const selection = window.getSelection();
  const picked = selection ? selection.toString() : "";

  if (picked) {
    document.execCommand("insertText", false, `*${picked}*`);
  } else {
    document.execCommand("insertText", false, "**");
    selection?.modify?.("move", "backward", "character");
  }
});

$("#inlineDone")?.addEventListener("click", endInlineEdit);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && inlineEditing) endInlineEdit();
});

// =========================================================
// Ketuk tab yang sedang aktif untuk menciutkan / membuka panel
// =========================================================
$$(".tool-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    const column = tab.closest(".controls-column");
    if (!column) return;

    if (tab.classList.contains("active")) {
      column.classList.toggle("collapsed");
    } else {
      column.classList.remove("collapsed");
    }
  }, true);
});

restoreSession().finally(pruneOldSessions);
