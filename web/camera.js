// ブラウザのカメラ映像を左の枠に出し、MediaPipe で手と体の点を取り、gestures.js で11ポーズを判定する。
// MediaPipe の JS・WASM・モデルは同じドメインの vendor/ から読む（CDN を使わないので CORS の問題が起きない）。
import { classify, HoldGate, HOLD_MS } from "./gestures.js";
import { trigger, setCameraOn, COMMANDS, SLIDE_MEME } from "./app.js";

const $ = (id) => document.getElementById(id);
const video = $("cam");
const overlay = $("overlay");
const toggle = $("cam-toggle");

const MP_BASE = new URL("./vendor/mediapipe/", import.meta.url).href.replace(/\/$/, "");
const HAND_MODEL = new URL("./vendor/models/hand_landmarker.task", import.meta.url).href;
const POSE_MODEL = new URL("./vendor/models/pose_landmarker_lite.task", import.meta.url).href;

const HAND_EDGES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10],
  [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
const POSE_EDGES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16]];
const POSE_POINTS = [0, 2, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];

let stream = null;
let running = false;
let starting = false;
let handLandmarker = null;
let poseLandmarker = null;
let modelsReady = null;
let rafId = 0;
let lastVideoTime = -1;
let lastTs = 0;
let lastDetect = 0;
let typingUntil = 0;
const gate = new HoldGate();
let showOverlay = true;

// 本番検証や発表前の確認のために、状態を外から読めるようにしておく
const debug = (window.__memeCoderCamera = {
  state: "off", modelsReady: false, videoPlaying: false, frames: 0, lastLabel: null, lastFired: null, error: null,
});

function setState(text) { $("cam-state").textContent = text; }

async function loadModels() {
  if (modelsReady) return modelsReady;
  modelsReady = (async () => {
    setState("Loading pose detection…");
    const vision = await import("./vendor/mediapipe/vision_bundle.mjs");
    const fileset = await vision.FilesetResolver.forVisionTasks(MP_BASE + "/wasm");
    handLandmarker = await vision.HandLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: HAND_MODEL },
      runningMode: "VIDEO", numHands: 2,
      minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5,
    });
    poseLandmarker = await vision.PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: POSE_MODEL },
      runningMode: "VIDEO", numPoses: 1,
    });
    debug.modelsReady = true;
    document.documentElement.dataset.modelsReady = "true";
  })().catch((e) => {
    modelsReady = null;
    throw e;
  });
  return modelsReady;
}

function cameraErrorMessage(e) {
  const name = e && e.name;
  if (name === "NotAllowedError" || name === "SecurityError") return "Camera permission was denied. Allow the camera in the browser settings, or use the meme buttons and shortcuts.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "No camera was found. Use the meme buttons and shortcuts.";
  if (name === "NotReadableError") return "The camera could not be started (it may be used by another app). Use the meme buttons and shortcuts.";
  return "The camera could not be started. Use the meme buttons and shortcuts.";
}

async function startCamera() {
  if (starting || running) return;
  starting = true;
  toggle.disabled = true;
  debug.error = null;
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const err = new Error("unsupported");
      err.name = "NotSupportedError";
      throw err;
    }
    setState("Starting camera…");
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
    video.srcObject = stream;
    video.hidden = false;
    await video.play().catch(() => {});
    running = true;
    debug.state = "camera-on";
    toggle.textContent = "Stop Camera";
    toggle.setAttribute("aria-pressed", "true");
    setCameraOn(true);
    $("hud-label").textContent = "STRIKE A POSE!";
    try {
      await loadModels();
      setState("Camera on: hold a pose for 0.7 s");
      $("overlay-switch").hidden = false;
      overlay.hidden = !showOverlay;
    } catch (e) {
      console.error("Pose detection failed to load:", e);
      debug.error = "models: " + (e && e.message);
      setState("Camera on, but pose detection could not load. Use the meme buttons.");
    }
    lastVideoTime = -1;
    loop();
  } catch (e) {
    debug.error = (e && e.name) || String(e);
    debug.state = "error";
    const msg = (e && e.name === "NotSupportedError")
      ? "This browser cannot use the camera here. Use the meme buttons and shortcuts."
      : cameraErrorMessage(e);
    setState(msg);
    $("stage-sub").textContent = msg;
    stopTracks();
    video.hidden = true;
  } finally {
    starting = false;
    toggle.disabled = false;
  }
}

function stopTracks() {
  if (stream) for (const t of stream.getTracks()) t.stop();
  stream = null;
  video.srcObject = null;
}

function stopCamera() {
  running = false;
  cancelAnimationFrame(rafId);
  stopTracks();
  video.hidden = true;
  overlay.hidden = true;
  $("overlay-switch").hidden = true;
  toggle.textContent = "Start Camera";
  toggle.setAttribute("aria-pressed", "false");
  setCameraOn(false);
  gate.reset();
  debug.state = "off";
  debug.videoPlaying = false;
  setState("Camera is off");
  $("stage-sub").textContent = "Press Start Camera and copy a meme pose, or tap a meme below.";
}

function drawOverlay(hands, pose, w, h) {
  const ctx = overlay.getContext("2d");
  if (overlay.width !== w || overlay.height !== h) { overlay.width = w; overlay.height = h; }
  ctx.clearRect(0, 0, w, h);
  if (!showOverlay) return;
  ctx.lineWidth = Math.max(2, w / 240);
  if (pose) {
    ctx.strokeStyle = "rgba(254, 241, 2, 0.85)";
    for (const [a, b] of POSE_EDGES) {
      if ((pose[a][2] ?? 1) < 0.5 || (pose[b][2] ?? 1) < 0.5) continue;
      ctx.beginPath(); ctx.moveTo(pose[a][0], pose[a][1]); ctx.lineTo(pose[b][0], pose[b][1]); ctx.stroke();
    }
    ctx.fillStyle = "rgba(254, 241, 2, 0.9)";
    for (const i of POSE_POINTS) {
      if ((pose[i][2] ?? 1) < 0.5) continue;
      ctx.beginPath(); ctx.arc(pose[i][0], pose[i][1], Math.max(2, w / 200), 0, Math.PI * 2); ctx.fill();
    }
  }
  for (const hand of hands) {
    ctx.strokeStyle = "rgba(177, 252, 255, 0.9)";
    for (const [a, b] of HAND_EDGES) {
      ctx.beginPath(); ctx.moveTo(hand[a][0], hand[a][1]); ctx.lineTo(hand[b][0], hand[b][1]); ctx.stroke();
    }
    ctx.fillStyle = "#ffffff";
    for (const p of hand) { ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(1.5, w / 300), 0, Math.PI * 2); ctx.fill(); }
  }
}

function updateHud(label, prog, cooling, paused) {
  const fill = $("gauge-fill");
  const name = label ? COMMANDS[label].name : null;
  let text;
  if (paused) text = "PAUSED WHILE TYPING";
  else if (cooling && !label) text = "NICE!";
  else if (label) text = "HOLD: " + name + (cooling ? " (wait)" : "");
  else text = "STRIKE A POSE!";
  $("hud-label").textContent = text;
  fill.style.width = Math.round((paused ? 0 : prog) * 100) + "%";
  $("gauge").setAttribute("aria-valuenow", String(Math.round(prog * 100)));
  $("gauge").classList.toggle("cooling", cooling);
}

function loop() {
  if (!running) return;
  rafId = requestAnimationFrame(loop);
  if (!handLandmarker || !poseLandmarker) return;
  if (video.readyState < 2 || video.currentTime === lastVideoTime) return;
  const now = performance.now();
  if (now - lastDetect < 50) return; // 1秒に約20回まで
  lastDetect = now;
  lastVideoTime = video.currentTime;
  const w = video.videoWidth, h = video.videoHeight;
  if (!w || !h) return;
  const ts = Math.max(Math.round(now), lastTs + 1);
  lastTs = ts;
  let hands = [], pose = null;
  try {
    const hr = handLandmarker.detectForVideo(video, ts);
    const pr = poseLandmarker.detectForVideo(video, ts);
    // 画面は左右反転して見せているので、判定と描画も反転した座標で行う（元アプリの cv2.flip と同じ）
    hands = (hr.landmarks || []).map((lm) => lm.map((p) => [(1 - p.x) * w, p.y * h]));
    if (pr.landmarks && pr.landmarks.length) pose = pr.landmarks[0].map((p) => [(1 - p.x) * w, p.y * h, p.visibility ?? 1]);
  } catch (e) {
    debug.error = "detect: " + (e && e.message);
    return;
  }
  debug.frames++;
  debug.videoPlaying = !video.paused && video.readyState >= 2;
  drawOverlay(hands, pose, w, h);

  const paused = now < typingUntil;
  let [label] = classify(hands, pose, w, h);
  if (paused) label = null;
  const { fired, cand, prog, cooling } = gate.update(label, now);
  debug.lastLabel = label;
  updateHud(cand, prog, cooling, paused);
  if (fired) {
    debug.lastFired = fired;
    trigger(fired);
  }
}

toggle.addEventListener("click", () => (running ? stopCamera() : startCamera()));
$("overlay-toggle").addEventListener("change", (e) => { showOverlay = e.target.checked; overlay.hidden = !showOverlay; });

// 入力中はポーズ判定を止める（元アプリ main.py の typing pause と同じ考え）
const editor = $("editor");
editor.addEventListener("keydown", () => { typingUntil = performance.now() + 1500; });
window.addEventListener("pagehide", () => { if (running) stopCamera(); });

// テスト用: 合成した点を直接流し込めるようにする
debug.classify = classify;
debug.HOLD_MS = HOLD_MS;
debug.memeName = (cmd) => SLIDE_MEME[cmd] || COMMANDS[cmd].meme;
