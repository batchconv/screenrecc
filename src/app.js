'use strict';
// screenrecc: screen, camera and voice recorder that runs entirely in the browser.
// Video is encoded by the browser's own encoder (WebCodecs, driven by Mediabunny) into MP4 and
// written straight to the browser's private disk storage (OPFS), so long recordings don't fill memory.
// The page's Content-Security-Policy blocks every connection to other hosts: nothing is uploaded.
const $ = (id) => document.getElementById(id);
const LIB = { mediabunny: new URL('/vendor/mediabunny/mediabunny.min.mjs', location.origin).href };
let M = null;
const mb = async () => M || (M = await import(LIB.mediabunny));

// ---------- what this browser can do ----------
const CAN_SCREEN = !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);
const CAN_MEDIA = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
const IS_SAFARI = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
// Live encoding needs MediaStreamTrackProcessor (Chrome, Edge; Safari runs it in a worker). Firefox
// doesn't have it, so Firefox uses the browser's own MediaRecorder instead (WebM files).
const CAN_ENCODE_LIVE = typeof VideoEncoder !== 'undefined' && (typeof MediaStreamTrackProcessor !== 'undefined' || IS_SAFARI);
// The camera bubble is drawn onto the screen video frame by frame; that needs a track generator.
const CAN_BUBBLE = typeof MediaStreamTrackProcessor !== 'undefined' && typeof MediaStreamTrackGenerator !== 'undefined';
const CAN_OPFS = !!(navigator.storage && navigator.storage.getDirectory) && typeof FileSystemFileHandle !== 'undefined' && 'createWritable' in FileSystemFileHandle.prototype;

// ---------- helpers ----------
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function fmtSize(b) {
  if (b < 1024) return b + ' B';
  const u = ['KB', 'MB', 'GB']; let i = -1;
  do { b /= 1024; i++; } while (b >= 1024 && i < u.length - 1);
  return b.toFixed(b < 10 ? 1 : 0) + ' ' + u[i];
}
function fmtClock(t) {
  t = Math.max(0, t); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = Math.floor(t % 60);
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
}
function fmtT(t) { // clock with tenths when needed: 1:02.5
  t = Math.round(Math.max(0, t) * 10) / 10; const whole = Math.floor(t), d = Math.round((t - whole) * 10);
  return fmtClock(whole) + (d ? '.' + d : '');
}
function parseClock(v) { // "90", "1:30", "1:02:30.5" -> seconds; empty -> null; invalid -> NaN
  v = String(v || '').trim().replace(',', '.');
  if (!v) return null;
  if (!/^\d+(\.\d+)?$|^\d+:[0-5]?\d(\.\d+)?$|^\d+:[0-5]?\d:[0-5]?\d(\.\d+)?$/.test(v)) return NaN;
  return v.split(':').reduce((t, x) => t * 60 + parseFloat(x), 0);
}
const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()); };
const evenDown = (n) => Math.max(2, Math.floor(n / 2) * 2);
function capSize(w, h, maxH) { // keep the shape, cap the shorter side's height at maxH (0 = original)
  if (!maxH || Math.min(w, h) <= maxH) return { w: evenDown(w), h: evenDown(h) };
  const k = maxH / Math.min(w, h); return { w: evenDown(w * k), h: evenDown(h * k) };
}
const SVGNS = 'http://www.w3.org/2000/svg';
function icon(id) { const s = document.createElementNS(SVGNS, 'svg'), u = document.createElementNS(SVGNS, 'use'); u.setAttribute('href', '#' + id); s.appendChild(u); s.setAttribute('aria-hidden', 'true'); return s; }
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
const isAudioName = (name, file) => /\.(m4a|ogg)$/i.test(name) || ((file && file.type) || '').startsWith('audio/');

// ---------- toasts ----------
function toast(msg, kind) {
  const t = el('div', 'toast' + (kind ? ' ' + kind : ''));
  t.append(icon(kind === 'err' ? 'i-nomark' : 'i-check'), el('span', '', msg));
  $('toasts').appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 350); }, 3400);
}

// ---------- settings ----------
let mode = 'screen';
const settings = () => ({
  mode, system: $('o-system').checked, mic: $('o-mic').checked, micDev: $('o-mic-dev').value, camDev: $('o-cam-dev').value,
  pos: $('o-pos').value, size: +$('o-size').value, maxH: +$('o-res').value, fps: +$('o-fps').value, q: $('o-q').value, countdown: $('o-count').checked,
});
const MODE_TEXT = {
  screen: ['Your screen appears here', 'Press record and choose the whole screen, a window or a browser tab.'],
  screencam: ['Your screen, with you in a bubble', 'Pick the corner and size on the right. Press record, then choose what to share.'],
  cam: ['Your camera', 'Allow the camera to see yourself here.'],
  voice: ['Voice recorder', 'Allow the microphone and the wave moves as you talk. Saves an M4A file.'],
};
function setMode(m) {
  if (state.phase !== 'idle') return;
  if ((m === 'screen' || m === 'screencam') && !CAN_SCREEN) m = 'cam';
  mode = m;
  document.body.dataset.mode = m;
  document.querySelectorAll('.modes button').forEach((b) => { const on = b.dataset.mode === m; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  const screen = m === 'screen' || m === 'screencam', cam = m === 'cam' || m === 'screencam';
  $('row-system').hidden = !screen;
  $('row-cam').hidden = !cam;
  $('row-bubble').hidden = m !== 'screencam';
  document.querySelectorAll('.v-only').forEach((e) => { e.hidden = m === 'voice'; });
  $('se-title').textContent = MODE_TEXT[m][0]; $('se-sub').textContent = MODE_TEXT[m][1];
  $('rec-label').textContent = m === 'voice' ? 'Start voice recording' : 'Start recording';
  notice('');
  if (m === 'screencam' && !CAN_BUBBLE) notice('The camera bubble works in Chrome and Edge. In this browser, record your screen and camera separately.');
  if (!CAN_ENCODE_LIVE && m !== 'voice') notice('This browser saves recordings as WebM. For MP4, use Chrome, Edge or Safari.');
  summarize(); updateBubble();
  if (cam) startCamPreview(); else stopCamPreview();
  if (m === 'voice') startMicMeter(); else stopMicMeter();
}
function notice(t) { $('notice').textContent = t; $('notice').hidden = !t; }
function summarize() {
  const s = settings();
  $('sum-more').textContent = s.mode === 'voice' ? (s.q === 'high' ? 'High' : 'Standard') :
    [s.maxH ? s.maxH + 'p' : 'Original', s.fps + ' fps', s.q === 'high' ? 'High' : 'Standard'].join(' · ');
}
// The bubble preview uses the same corner and size (share of the picture's height) as the recording.
function updateBubble() { $('stage').dataset.pos = $('o-pos').value; $('stage').style.setProperty('--bs', $('o-size').value); }

// ---------- devices and previews ----------
async function listDevices() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
  const devs = await navigator.mediaDevices.enumerateDevices();
  for (const [sel, kind, def] of [[$('o-mic-dev'), 'audioinput', 'Default microphone'], [$('o-cam-dev'), 'videoinput', 'Default camera']]) {
    const keep = sel.value; sel.textContent = '';
    sel.append(new Option(def, ''));
    devs.filter((d) => d.kind === kind && d.deviceId && d.deviceId !== 'default').forEach((d, i) => sel.append(new Option(d.label || (kind === 'audioinput' ? 'Microphone ' : 'Camera ') + (i + 1), d.deviceId)));
    sel.value = [...sel.options].some((o) => o.value === keep) ? keep : '';
  }
}
let camPreview = null;
async function getCamera(devId) {
  return navigator.mediaDevices.getUserMedia({ video: { ...(devId ? { deviceId: { exact: devId } } : {}), width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }, audio: false });
}
async function startCamPreview() {
  if (!CAN_MEDIA || state.phase !== 'idle') return;
  try {
    stopCamPreview();
    camPreview = await getCamera($('o-cam-dev').value);
    if (mode !== 'cam' && mode !== 'screencam') { stopCamPreview(); return; }
    showLive(camPreview, true);
    listDevices();
  } catch (e) { cameraError(e); }
}
function stopCamPreview() { if (camPreview) camPreview.getTracks().forEach((t) => t.stop()); camPreview = null; if (state.phase === 'idle') showLive(null); }
function cameraError(e) {
  notice(e && e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it with the camera icon in the address bar, then pick the mode again.'
    : e && e.name === 'NotFoundError' ? 'No camera was found.' : 'The camera could not start (' + (e && e.message || e) + ').');
}
function showLive(stream, mirror) {
  const v = $('live'), stage = $('stage');
  const bubble = mode === 'screencam' && !!stream && state.phase === 'idle';
  v.srcObject = stream || null; v.hidden = !stream; v.classList.toggle('mirror', !!mirror);
  stage.classList.toggle('bubble-preview', bubble);
  stage.classList.toggle('has-live', !!stream && !bubble);
  $('stage-empty').hidden = (!!stream && !bubble) || state.phase !== 'idle';
  if (stream) v.play().catch(() => {});
}

// ---------- microphone level: a bar in video modes, a scrolling waveform in voice mode ----------
let meter = null;
function meterFor(stream) {
  stopMicMeter();
  const ctx = new AudioContext(), an = ctx.createAnalyser(); an.fftSize = 1024;
  ctx.createMediaStreamSource(stream).connect(an);
  const buf = new Uint8Array(an.fftSize), bar = $('meter').firstElementChild;
  const wave = mode === 'voice';
  $('meter').hidden = wave; $('wave').hidden = !wave; $('stage').classList.toggle('has-wave', wave);
  const hist = []; let lastPush = 0;
  const tick = (now) => {
    if (!meter) return;
    an.getByteTimeDomainData(buf); let peak = 0; for (const x of buf) peak = Math.max(peak, Math.abs(x - 128));
    const level = Math.min(1, Math.pow(peak / 128 * 2.4, 0.8));
    if (wave) {
      if (session && session.pauseAt) lastPush = now;
      else if (now - lastPush > 40) { // one bar per 40 ms, catching up if frames were delayed
        const k = Math.min(60, Math.floor((now - lastPush) / 40)); for (let i = 0; i < k; i++) hist.push(level);
        if (hist.length > 800) hist.splice(0, hist.length - 800); lastPush = now;
      }
      drawLiveWave(hist, state.phase === 'recording');
    } else bar.style.width = (level * 100) + '%';
    meter.raf = requestAnimationFrame(tick);
  };
  meter = { ctx, stream, raf: requestAnimationFrame(tick) };
}
function drawLiveWave(hist, rec) {
  const c = $('wave'), dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(c.clientWidth * dpr), H = Math.round(c.clientHeight * dpr);
  if (!W || !H) return;
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const g = c.getContext('2d'); g.clearRect(0, 0, W, H);
  const bw = 3 * dpr, step = 5 * dpr, n = Math.floor(W / step);
  for (let i = 0; i < n && i < hist.length; i++) {
    const v = hist[hist.length - 1 - i], h = Math.max(3 * dpr, v * H * 0.92), x = W - (i + 1) * step, fade = 1 - (i / n) * 0.75;
    g.fillStyle = rec ? `rgba(255,86,86,${fade})` : `rgba(236,236,242,${0.9 * fade})`;
    g.beginPath(); g.roundRect(x, (H - h) / 2, bw, h, bw / 2); g.fill();
  }
}
async function startMicMeter() {
  if (!CAN_MEDIA || state.phase !== 'idle' || !$('o-mic').checked) return;
  try { const s = await navigator.mediaDevices.getUserMedia({ audio: micConstraints($('o-mic-dev').value) }); if (mode !== 'voice') { s.getTracks().forEach((t) => t.stop()); return; } meterFor(s); meter.ownStream = true; listDevices(); }
  catch (e) { notice('The microphone is blocked. Allow it with the icon in the address bar.'); }
}
function stopMicMeter() {
  $('stage').classList.remove('has-wave'); $('wave').hidden = true; $('meter').hidden = true;
  if (!meter) return;
  cancelAnimationFrame(meter.raf); meter.ctx.close().catch(() => {});
  if (meter.ownStream) meter.stream.getTracks().forEach((t) => t.stop());
  meter = null;
}
const micConstraints = (devId) => ({ ...(devId ? { deviceId: { exact: devId } } : {}), echoCancellation: true, noiseSuppression: true, autoGainControl: true });

// ---------- camera bubble compositor (Chrome, Edge) ----------
// Draws each camera frame as a round bubble on top of the latest screen frame. Paced by the camera,
// so the bubble keeps moving even when the screen is still. Frame streams aren't slowed down when
// this tab is in the background, unlike timers and requestAnimationFrame.
function makeCompositor(screenTrack, camTrack, o) {
  const gen = new MediaStreamTrackGenerator({ kind: 'video' });
  const writer = gen.writable.getWriter();
  const sReader = new MediaStreamTrackProcessor({ track: screenTrack }).readable.getReader();
  const cReader = new MediaStreamTrackProcessor({ track: camTrack }).readable.getReader();
  let screen = null, stopped = false, canvas = null, ctx = null;
  (async () => {
    for (;;) {
      const { value, done } = await sReader.read().catch(() => ({ done: true }));
      if (done || stopped) { if (value) value.close(); break; }
      if (screen) screen.close(); screen = value;
    }
  })();
  (async () => {
    for (;;) {
      const { value: cam, done } = await cReader.read().catch(() => ({ done: true }));
      if (done || stopped) { if (cam) cam.close(); break; }
      if (!screen) { cam.close(); continue; }
      const { w, h } = capSize(screen.displayWidth, screen.displayHeight, o.maxH);
      if (!canvas || canvas.width !== w || canvas.height !== h) {
        if (canvas) { cam.close(); continue; } // keep the first size: a resized window is fitted below
        canvas = new OffscreenCanvas(w, h); ctx = canvas.getContext('2d');
      }
      const W = canvas.width, H = canvas.height;
      // screen, fitted inside the canvas (a window can change size mid-recording)
      const k = Math.min(W / screen.displayWidth, H / screen.displayHeight), dw = screen.displayWidth * k, dh = screen.displayHeight * k;
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      ctx.drawImage(screen, (W - dw) / 2, (H - dh) / 2, dw, dh);
      // bubble: centre square of the camera, clipped to a circle
      const d = Math.round(Math.min(W, H) * o.size), m = Math.round(Math.min(W, H) * 0.035);
      const x = o.pos.endsWith('l') ? m : W - m - d, y = o.pos.startsWith('t') ? m : H - m - d;
      const cw = cam.displayWidth, ch = cam.displayHeight, s = Math.min(cw, ch);
      ctx.save(); ctx.beginPath(); ctx.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2); ctx.clip();
      ctx.drawImage(cam, (cw - s) / 2, (ch - s) / 2, s, s, x, y, d, d);
      ctx.restore();
      ctx.lineWidth = Math.max(2, d * 0.025); ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.beginPath(); ctx.arc(x + d / 2, y + d / 2, d / 2 - ctx.lineWidth / 2, 0, Math.PI * 2); ctx.stroke();
      const frame = new VideoFrame(canvas, { timestamp: cam.timestamp });
      cam.close();
      try { await writer.write(frame); } catch (e) { frame.close(); break; }
    }
  })();
  return {
    track: gen,
    stop() { stopped = true; if (screen) { screen.close(); screen = null; } sReader.cancel().catch(() => {}); cReader.cancel().catch(() => {}); writer.close().catch(() => {}); gen.stop(); },
  };
}

// ---------- storage: recordings live in the browser's private file system until deleted ----------
async function recDir() { const root = await navigator.storage.getDirectory(); return root.getDirectoryHandle('recordings', { create: true }); }
async function listRecordings() {
  if (!CAN_OPFS) return [];
  const dir = await recDir(), out = [];
  for await (const [name, h] of dir.entries()) if (h.kind === 'file') { const f = await h.getFile(); if (f.size) out.push({ name, file: f }); else if (!session || session.name !== name) await dir.removeEntry(name).catch(() => {}); }
  return out.sort((a, b) => b.file.lastModified - a.file.lastModified);
}
// Thumbnails and durations for the saved list, made one at a time and remembered.
const thumbCache = new Map();
let thumbQueue = Promise.resolve();
function thumbFor(r) {
  const key = r.name + ':' + r.file.size + ':' + r.file.lastModified;
  if (!thumbCache.has(key)) {
    const job = thumbQueue.then(async () => {
      const m = await mb();
      const input = new m.Input({ source: new m.BlobSource(r.file), formats: m.ALL_FORMATS });
      try {
        const dur = await input.computeDuration(), v = await input.getPrimaryVideoTrack();
        let url = null;
        if (v) {
          const sink = new m.CanvasSink(v, { width: 320, height: 180, fit: 'cover', poolSize: 0 });
          for await (const w of sink.canvasesAtTimestamps([Math.min(dur * 0.15, 2)])) {
            if (!w) continue;
            const c = document.createElement('canvas'); c.width = 320; c.height = 180; c.getContext('2d').drawImage(w.canvas, 0, 0);
            url = c.toDataURL('image/jpeg', 0.75);
          }
        }
        return { url, dur };
      } finally { input.dispose(); }
    }).catch(() => ({ url: null, dur: null }));
    thumbQueue = job; thumbCache.set(key, job);
  }
  return thumbCache.get(key);
}
const DATE_FMT = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
let libToken = 0;
async function renderLibrary() {
  const token = ++libToken;
  const recs = await listRecordings();
  if (token !== libToken) return;
  const shown = recs.filter((r) => (!current || r.name !== current.name) && (!session || r.name !== session.name));
  $('library').hidden = !shown.length;
  const list = $('lib-list'); list.textContent = '';
  for (const r of shown) {
    const audio = isAudioName(r.name, r.file);
    const li = el('li', 'card');
    const th = el('button', 'l-thumb' + (audio ? ' audio' : '')); th.type = 'button'; th.title = 'Open';
    th.append(icon(audio ? 'i-wave' : 'i-play'));
    const dur = el('span', 'l-dur'); th.append(dur);
    th.onclick = () => showResult(r.name, r.file);
    thumbFor(r).then((t) => {
      if (t.url) { const img = new Image(); img.alt = ''; img.src = t.url; th.prepend(img); th.classList.add('has-img'); }
      if (t.dur) dur.textContent = fmtClock(t.dur);
    });
    const info = el('div', 'l-info');
    info.append(el('span', 'l-name', r.name), el('span', 'l-meta', fmtSize(r.file.size) + ' · ' + DATE_FMT.format(r.file.lastModified)));
    const act = el('div', 'l-act');
    const dl = el('button', 'ghost icon-btn'); dl.type = 'button'; dl.title = 'Download'; dl.setAttribute('aria-label', 'Download ' + r.name); dl.append(icon('i-down'));
    dl.onclick = () => download(r.file, r.name);
    const del = el('button', 'ghost icon-btn danger'); del.type = 'button'; del.title = 'Delete'; del.setAttribute('aria-label', 'Delete ' + r.name); del.append(icon('i-trash'));
    del.onclick = async () => { await (await recDir()).removeEntry(r.name).catch(() => {}); toast('Recording deleted'); renderLibrary(); };
    act.append(dl, del);
    li.append(th, info, act); list.appendChild(li);
  }
  if (navigator.storage.estimate) { const e = await navigator.storage.estimate(); if (token === libToken) $('lib-note').textContent = fmtSize(e.usage || 0) + ' used · kept until you delete them'; }
}
function download(blob, name, quiet) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  if (!quiet) toast('Downloading ' + name);
}

// ---------- recording ----------
const state = { phase: 'idle' }; // idle | starting | recording | stopping
let session = null; // everything that has to be stopped and closed when recording ends
let current = null; // { name, file } shown in the result panel

async function chooseFormat(audioOnly) {
  const m = await mb();
  const avc = !audioOnly && await m.canEncodeVideo('avc');
  const aac = await m.canEncodeAudio('aac');
  if (audioOnly) return aac ? { ext: 'm4a', fmt: () => new m.Mp4OutputFormat({ fastStart: false }), acodec: 'aac' } : { ext: 'ogg', fmt: () => new m.OggOutputFormat(), acodec: 'opus' };
  if (avc) return { ext: 'mp4', fmt: () => new m.Mp4OutputFormat({ fastStart: false }), vcodec: 'avc', acodec: aac ? 'aac' : 'opus' };
  if (await m.canEncodeVideo('vp9')) return { ext: 'webm', fmt: () => new m.WebMOutputFormat(), vcodec: 'vp9', acodec: 'opus' };
  throw new Error('This browser has no built-in video encoder. Try Chrome, Edge or Safari.');
}
async function getSources(s) {
  const src = {};
  if (s.mode === 'screen' || s.mode === 'screencam') {
    // Called first, straight from the click: browsers only show the screen picker in response to one.
    src.screen = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: s.fps, max: s.fps } },
      audio: s.system ? { suppressLocalAudioPlayback: false, echoCancellation: false, noiseSuppression: false, autoGainControl: false } : false,
      systemAudio: s.system ? 'include' : 'exclude', selfBrowserSurface: 'exclude', surfaceSwitching: 'include', monitorTypeSurfaces: 'include',
    });
  }
  if (s.mode === 'cam' || s.mode === 'screencam') {
    if (camPreview && camPreview.getVideoTracks()[0].readyState === 'live') { src.cam = camPreview; camPreview = null; }
    else src.cam = await getCamera(s.camDev);
  }
  if (s.mic || s.mode === 'voice') {
    // Reuse the level meter's microphone if it is running. Stopping it and asking again straight away
    // can give back a track that Chrome is still shutting down, which then ends before recording starts.
    const meterTrack = meter && meter.ownStream && meter.stream.getAudioTracks()[0];
    if (meterTrack && meterTrack.readyState === 'live') { src.mic = meter.stream; meter.ownStream = false; }
    else try { src.mic = await navigator.mediaDevices.getUserMedia({ audio: micConstraints(s.micDev) }); }
    catch (e) { if (s.mode === 'voice') throw e; notice('Recording without the microphone: it is blocked or missing.'); }
  }
  return src;
}
// One audio track: microphone and computer sound mixed together, or whichever is present.
function mixAudio(tracks) {
  tracks = tracks.filter(Boolean);
  if (tracks.length <= 1) return { track: tracks[0] || null, ctx: null };
  const ctx = new AudioContext({ sampleRate: 48000 }), dest = ctx.createMediaStreamDestination();
  for (const t of tracks) ctx.createMediaStreamSource(new MediaStream([t])).connect(dest);
  return { track: dest.stream.getAudioTracks()[0], ctx };
}

// Countdown ticks. The audio context is made during the click, so browsers allow it to play.
let beepCtx = null;
function beep(freq) {
  if (!beepCtx || !$('o-beep').checked) return;
  const t = beepCtx.currentTime, o = beepCtx.createOscillator(), g = beepCtx.createGain();
  o.type = 'sine'; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  o.connect(g); g.connect(beepCtx.destination); o.start(t); o.stop(t + 0.2);
}

async function startRecording() {
  if (state.phase !== 'idle') return;
  const s = settings();
  if (s.countdown && $('o-beep').checked) { try { beepCtx = beepCtx || new AudioContext(); beepCtx.resume().catch(() => {}); } catch (e) { beepCtx = null; } }
  state.phase = 'starting'; render();
  let src;
  try { src = await getSources(s); stopMicMeter(); }
  catch (e) {
    state.phase = 'idle'; render();
    if (e && e.name === 'NotAllowedError') notice(s.mode === 'screen' || s.mode === 'screencam' ? 'Recording cancelled: no screen was chosen, or screen sharing is blocked.' : 'Access was blocked. Allow it with the icon in the address bar.');
    else notice('Could not start: ' + (e && e.message || e));
    if (s.mode === 'cam' || s.mode === 'screencam') startCamPreview(); else if (s.mode === 'voice') startMicMeter();
    return;
  }
  listDevices();
  const screenV = src.screen && src.screen.getVideoTracks()[0];
  const screenA = src.screen && src.screen.getAudioTracks()[0];
  const camV = src.cam && src.cam.getVideoTracks()[0];
  const micA = src.mic && src.mic.getAudioTracks()[0];
  if (s.mode !== 'voice' && s.system && src.screen && !screenA && !micA) notice('No computer sound was shared. To include it, tick “Share audio” in the screen picker.');
  session = { src, s, stopTracks: () => Object.values(src).forEach((st) => st && st.getTracks().forEach((t) => t.stop())) };

  // the video track to record
  let videoTrack = null;
  if (s.mode === 'screen') videoTrack = screenV;
  else if (s.mode === 'cam') videoTrack = camV;
  else if (s.mode === 'screencam') {
    if (CAN_BUBBLE && camV && camV.readyState === 'live' && screenV.readyState === 'live') { session.comp = makeCompositor(screenV, camV, s); videoTrack = session.comp.track; }
    else videoTrack = screenV;
  }
  const mix = mixAudio([screenA, micA]); session.audioCtx = mix.ctx;

  // live preview while recording
  if (videoTrack) showLive(new MediaStream([videoTrack]), s.mode === 'cam'); else showLive(null);
  if (micA) { meterFor(new MediaStream([micA])); }

  // the user can also stop from the browser's own "Stop sharing" bar
  if (screenV) screenV.addEventListener('ended', () => stopRecording());

  if (s.countdown) { const go = await countdown(3); if (!go) { abort(); return; } }

  try {
    // A track can stop between being granted and recording starting (device unplugged, another app took
    // the camera, sharing stopped). Name it instead of failing with a low-level error.
    if (videoTrack && videoTrack.readyState !== 'live') {
      const what = s.mode === 'cam' || (camV && camV.readyState !== 'live') ? 'camera' : 'screen sharing';
      throw new Error('the ' + what + ' stopped before recording began. Press record to try again.');
    }
    if (mix.ctx && mix.ctx.state === 'suspended') await mix.ctx.resume().catch(() => {});
    let audioTrack = mix.track;
    if (audioTrack && audioTrack.readyState !== 'live') {
      audioTrack = null;
      if (micA && micA.readyState !== 'live') { // ask for the microphone once more
        try { const again = await navigator.mediaDevices.getUserMedia({ audio: micConstraints(s.micDev) }); src.mic2 = again; audioTrack = again.getAudioTracks()[0]; meterFor(again); }
        catch (e) { /* record without it */ }
      }
      if (!audioTrack) { if (s.mode === 'voice') throw new Error('the microphone stopped before recording began. Press record to try again.'); notice('Recording without sound: the microphone stopped.'); }
    }
    if (CAN_ENCODE_LIVE) await startEncoder(s, videoTrack, audioTrack);
    else startMediaRecorder(s, videoTrack, audioTrack);
  } catch (e) {
    console.error(e, { video: videoTrack && videoTrack.readyState, screen: screenV && screenV.readyState, cam: camV && camV.readyState, mic: micA && micA.readyState });
    notice('Could not start recording: ' + (e && e.message || e)); abort(); return;
  }
  state.phase = 'recording'; session.started = performance.now(); session.pausedMs = 0; session.pauseAt = null;
  session.timer = setInterval(tickTimer, 250); tickTimer();
  render();
}
async function startEncoder(s, videoTrack, audioTrack) {
  const m = await mb();
  const f = await chooseFormat(!videoTrack);
  const name = 'screenrecc-' + stamp() + '.' + f.ext;
  let target, handle = null, writable = null;
  if (CAN_OPFS) {
    handle = await (await recDir()).getFileHandle(name, { create: true });
    writable = await handle.createWritable();
    target = new m.StreamTarget(writable);
  } else target = new m.BufferTarget();
  session.name = name;
  const output = new m.Output({ format: f.fmt(), target });
  const quality = s.q === 'high' ? m.QUALITY_HIGH : m.QUALITY_MEDIUM;
  const errors = [];
  if (videoTrack) {
    const st = videoTrack.getSettings ? videoTrack.getSettings() : {};
    const cap = s.mode !== 'screencam' && st.width && st.height ? capSize(st.width, st.height, s.maxH) : null;
    const vsrc = new m.MediaStreamVideoTrackSource(videoTrack, {
      codec: f.vcodec, bitrate: quality, keyFrameInterval: 2, latencyMode: 'realtime', sizeChangeBehavior: 'contain',
      ...(cap && (cap.w !== st.width || cap.h !== st.height) ? { transform: { width: cap.w, height: cap.h, fit: 'contain' } } : {}),
    });
    vsrc.errorPromise.catch((e) => errors.push(e));
    output.addVideoTrack(vsrc, { frameRate: s.fps });
    session.vsrc = vsrc;
  }
  if (audioTrack) {
    const asrc = new m.MediaStreamAudioTrackSource(audioTrack, { codec: f.acodec, bitrate: s.q === 'high' ? 160e3 : 96e3 });
    asrc.errorPromise.catch((e) => errors.push(e));
    output.addAudioTrack(asrc);
    session.asrc = asrc;
  }
  if (!videoTrack && !audioTrack) throw new Error('Nothing to record.');
  await output.start();
  Object.assign(session, { output, target, handle, writable, name, errors, ext: f.ext });
}
function startMediaRecorder(s, videoTrack, audioTrack) { // Firefox
  const tracks = [videoTrack, audioTrack].filter(Boolean);
  const types = videoTrack ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'] : ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm'];
  const mimeType = types.find((t) => MediaRecorder.isTypeSupported(t)) || '';
  const rec = new MediaRecorder(new MediaStream(tracks), { mimeType, videoBitsPerSecond: s.q === 'high' ? 6e6 : 2.5e6, audioBitsPerSecond: 128e3 });
  const chunks = []; rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  rec.start(1000);
  Object.assign(session, { rec, chunks, name: 'screenrecc-' + stamp() + (videoTrack ? '.webm' : (mimeType.includes('ogg') ? '.ogg' : '.webm')), mimeType });
}
function countdown(n) {
  return new Promise((resolve) => {
    const box = $('countdown'), num = $('cd-num'), ring = $('cd-prog'); box.hidden = false; let left = n, iv = 0;
    const finish = (go) => { clearInterval(iv); box.hidden = true; if (session) session.cancelCountdown = null; resolve(go); };
    session.cancelCountdown = () => finish(false);
    const show = () => {
      num.textContent = left;
      for (const e of [num, ring]) { e.classList.remove('run'); void e.getBoundingClientRect(); e.classList.add('run'); }
      beep(left === 1 ? 880 : 660);
    };
    show();
    iv = setInterval(() => { left--; if (left <= 0) finish(true); else show(); }, 1000);
  });
}
function elapsed() { if (!session || !session.started) return 0; const now = session.pauseAt || performance.now(); return (now - session.started - session.pausedMs) / 1000; }
function tickTimer() {
  const t = fmtClock(elapsed());
  $('rec-time').textContent = t;
  document.title = (session && session.pauseAt ? '❚❚ ' : '● ') + t + ' · screenrecc';
}
function togglePause() {
  if (state.phase !== 'recording') return;
  const pausing = !session.pauseAt;
  if (pausing) {
    session.pauseAt = performance.now();
    if (session.vsrc) session.vsrc.pause(); if (session.asrc) session.asrc.pause(); if (session.rec) session.rec.pause();
  } else {
    session.pausedMs += performance.now() - session.pauseAt; session.pauseAt = null;
    if (session.vsrc) session.vsrc.resume(); if (session.asrc) session.asrc.resume(); if (session.rec) session.rec.resume();
  }
  tickTimer(); render();
}
function abort() {
  if (session) { if (session.comp) session.comp.stop(); session.stopTracks(); if (session.audioCtx) session.audioCtx.close().catch(() => {}); }
  session = null; state.phase = 'idle'; stopMicMeter(); showLive(null); render();
  if (mode === 'cam' || mode === 'screencam') startCamPreview(); else if (mode === 'voice') startMicMeter();
}
async function stopRecording() {
  if (!session) return;
  if (session.cancelCountdown) { session.cancelCountdown(); return; }
  if (state.phase !== 'recording') return;
  state.phase = 'stopping'; render();
  clearInterval(session.timer);
  if (session.pauseAt) { session.pausedMs += performance.now() - session.pauseAt; session.pauseAt = null; }
  const ses = session, seconds = (performance.now() - ses.started - ses.pausedMs) / 1000;
  let file;
  try {
    if (ses.rec) {
      await new Promise((r) => { ses.rec.onstop = r; ses.rec.stop(); });
      file = new File(ses.chunks, ses.name, { type: ses.mimeType.split(';')[0] || 'video/webm' });
    } else {
      // stop feeding frames first, then let the encoder write the end of the file
      if (ses.comp) ses.comp.stop();
      ses.stopTracks();
      await ses.output.finalize();
      try { if (ses.writable) await ses.writable.close(); } catch (e) { /* already closed by the muxer */ }
      file = ses.handle ? await ses.handle.getFile() : new File([ses.target.buffer], ses.name, { type: ses.ext === 'm4a' ? 'audio/mp4' : ses.ext === 'mp4' ? 'video/mp4' : 'video/webm' });
      if (ses.errors.length) console.warn('Recording warnings', ses.errors);
    }
  } catch (e) {
    console.error(e); notice('The recording could not be finished: ' + (e && e.message || e)); toast('The recording could not be finished', 'err');
  } finally {
    if (ses.comp) ses.comp.stop();
    ses.stopTracks();
    if (ses.audioCtx) ses.audioCtx.close().catch(() => {});
    stopMicMeter();
    session = null; state.phase = 'idle'; document.title = DOC_TITLE; showLive(null); render();
  }
  if (file && file.size) { showResult(ses.name, file, seconds); toast(ses.handle ? 'Saved in this browser · ' + fmtClock(seconds) : 'Recording ready · ' + fmtClock(seconds)); }
  if (mode === 'cam' || mode === 'screencam') startCamPreview(); else if (mode === 'voice') startMicMeter();
}

// ---------- result: play, trim on a visual timeline, save ----------
const trim = { dur: 0, a: 0, b: 0 };
let resultURL = null;
function showResult(name, file, seconds) {
  const cur = current = { name, file };
  if (resultURL) URL.revokeObjectURL(resultURL);
  resultURL = URL.createObjectURL(file);
  const audio = isAudioName(name, file);
  const p = document.createElement(audio ? 'audio' : 'video'); p.controls = true; p.src = resultURL; p.preload = 'metadata'; p.id = 'r-player';
  if (!audio) p.playsInline = true;
  $('r-media').textContent = ''; $('r-media').appendChild(p);
  $('r-media').classList.toggle('audio', audio);
  $('tl').classList.toggle('audio', audio);
  $('t-start').value = ''; $('t-end').value = ''; $('t-start').classList.remove('bad'); $('t-end').classList.remove('bad'); $('r-status').textContent = '';
  $('tl-strip').textContent = ''; $('tl-loading').hidden = false;
  setDuration(seconds && isFinite(seconds) ? seconds : 0);
  const meta = () => { $('r-meta').textContent = name + ' · ' + fmtSize(file.size) + (trim.dur ? ' · ' + fmtClock(trim.dur) : ''); };
  meta();
  p.addEventListener('loadedmetadata', () => { if (!trim.dur && isFinite(p.duration)) { setDuration(p.duration); meta(); } });
  // play only the kept part once trimmed
  p.addEventListener('play', () => { if (isCut() && (p.currentTime < trim.a - 0.05 || p.currentTime >= trim.b - 0.05)) p.currentTime = trim.a; followPlayhead(); });
  p.addEventListener('timeupdate', () => { playhead(); if (isCut() && !p.paused && p.currentTime >= trim.b) { p.pause(); p.currentTime = trim.b; } });
  p.addEventListener('seeked', playhead);
  $('result').hidden = false;
  $('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  renderLibrary();
  buildStrip(cur, audio).then(meta);
}
function setDuration(d) { trim.dur = d || 0; trim.a = 0; trim.b = trim.dur; layoutTrim(); playhead(); }
const isCut = () => trim.dur > 0 && (trim.a > 0.05 || trim.b < trim.dur - 0.05);
function layoutTrim() {
  const d = trim.dur || 1, pa = trim.a / d * 100, pb = trim.b / d * 100;
  $('tl-shade-a').style.width = pa + '%';
  $('tl-shade-b').style.left = pb + '%'; $('tl-shade-b').style.width = (100 - pb) + '%';
  $('tl-sel').style.left = pa + '%'; $('tl-sel').style.width = (pb - pa) + '%';
  $('tl-ha').style.left = pa + '%'; $('tl-hb').style.left = pb + '%';
  $('tl-ha').setAttribute('aria-valuetext', fmtT(trim.a)); $('tl-hb').setAttribute('aria-valuetext', fmtT(trim.b));
  const cut = isCut();
  $('tl-len').textContent = !trim.dur ? '' : cut ? 'Keeping ' + fmtT(trim.b - trim.a) + ' of ' + fmtT(trim.dur) : fmtT(trim.dur);
  $('save-label').textContent = cut ? 'Download trimmed' : 'Download';
  $('tl').classList.toggle('cut', cut);
}
function setTrim(a, b, fromInput) {
  const d = trim.dur; if (!d) return;
  trim.a = clamp(a, 0, d); trim.b = clamp(b, trim.a, d);
  if (!fromInput) {
    $('t-start').value = trim.a > 0.05 ? fmtT(trim.a) : '';
    $('t-end').value = trim.b < d - 0.05 ? fmtT(trim.b) : '';
    $('t-start').classList.remove('bad'); $('t-end').classList.remove('bad');
  }
  layoutTrim();
}
function playhead() { const p = $('r-player'); $('tl-play').style.left = (p && trim.dur ? clamp(p.currentTime / trim.dur, 0, 1) * 100 : 0) + '%'; }
function followPlayhead() { const p = $('r-player'); if (!p || p.paused) return; playhead(); requestAnimationFrame(followPlayhead); }
// A strip of frames for video, a waveform for audio. Both are read in pieces, so long files are fine.
async function buildStrip(cur, audio) {
  let input = null;
  try {
    const m = await mb();
    input = new m.Input({ source: new m.BlobSource(cur.file), formats: m.ALL_FORMATS });
    const dur = await input.computeDuration();
    if (cur !== current) return;
    if (dur && Math.abs(dur - trim.dur) > 0.01) setDuration(dur);
    const strip = $('tl-strip');
    if (audio) {
      const track = await input.getPrimaryAudioTrack(); if (!track) return;
      const c = document.createElement('canvas'); strip.appendChild(c);
      const N = 480, peaks = new Float32Array(N); let last = 0;
      for await (const s of new m.AudioSampleSink(track).samples()) {
        if (cur !== current) { s.close(); break; }
        const n = s.numberOfFrames, buf = new Float32Array(n); s.copyTo(buf, { planeIndex: 0, format: 'f32-planar' });
        const t0 = s.timestamp, sr = s.sampleRate;
        for (let i = 0; i < n; i += 16) { const b = clamp(Math.floor((t0 + i / sr) / dur * N), 0, N - 1), v = Math.abs(buf[i]); if (v > peaks[b]) peaks[b] = v; }
        s.close();
        if (performance.now() - last > 120) { drawPeaks(c, peaks); last = performance.now(); $('tl-loading').hidden = true; }
      }
      drawPeaks(c, peaks);
    } else {
      const track = await input.getPrimaryVideoTrack(); if (!track) return;
      const H = 64, tileW = Math.round(H * track.displayWidth / track.displayHeight), W = strip.clientWidth || 700;
      const n = clamp(Math.ceil(W / tileW), 4, 24), dpr = Math.min(2, devicePixelRatio || 1);
      const cw = Math.round(tileW * dpr), ch = Math.round(H * dpr);
      const tiles = Array.from({ length: n }, () => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; strip.appendChild(c); return c; });
      const sink = new m.CanvasSink(track, { width: cw, height: ch, fit: 'cover', poolSize: 0 });
      let i = 0;
      for await (const w of sink.canvasesAtTimestamps(tiles.map((_, k) => (k + 0.5) * dur / n))) {
        if (cur !== current) break;
        if (w) tiles[i].getContext('2d').drawImage(w.canvas, 0, 0);
        i++; $('tl-loading').hidden = true;
      }
    }
  } catch (e) { console.warn('Preview strip', e); }
  finally { if (input) input.dispose(); if (cur === current) $('tl-loading').hidden = true; }
}
function drawPeaks(c, peaks) {
  const dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(c.clientWidth * dpr) || 800, H = Math.round(c.clientHeight * dpr) || 120;
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const g = c.getContext('2d'); g.clearRect(0, 0, W, H);
  let max = 0.02; for (const v of peaks) max = Math.max(max, v);
  const bw = 2 * dpr, step = 3.5 * dpr, n = Math.floor(W / step);
  g.fillStyle = 'rgba(236,236,242,.85)';
  for (let i = 0; i < n; i++) {
    const v = peaks[Math.floor(i / n * peaks.length)] / max, h = Math.max(2 * dpr, Math.pow(v, 0.8) * H * 0.86);
    g.beginPath(); g.roundRect(i * step, (H - h) / 2, bw, h, bw / 2); g.fill();
  }
}
// dragging the handles, or clicking the strip to jump there
let drag = null;
function tlTime(e) { const r = $('tl').getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1) * trim.dur; }
function tlMove(e) {
  const t = tlTime(e), p = $('r-player'), gap = Math.min(0.2, trim.dur / 4);
  if (drag === 'a') setTrim(Math.min(t, trim.b - gap), trim.b);
  else if (drag === 'b') setTrim(trim.a, Math.max(t, trim.a + gap));
  if (p) { p.currentTime = drag === 'a' ? trim.a : drag === 'b' ? Math.max(0, trim.b - 0.04) : t; }
  playhead();
}
$('tl').addEventListener('pointerdown', (e) => {
  if (!trim.dur || e.button > 0) return;
  const h = e.target.closest('.tl-h');
  drag = h ? (h.id === 'tl-ha' ? 'a' : 'b') : 'seek';
  if (h) h.focus();
  $('tl').setPointerCapture(e.pointerId); $('tl').classList.add('dragging'); e.preventDefault();
  const p = $('r-player'); if (p && drag !== 'seek') p.pause();
  tlMove(e);
});
$('tl').addEventListener('pointermove', (e) => { if (drag) tlMove(e); });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) $('tl').addEventListener(ev, () => { drag = null; $('tl').classList.remove('dragging'); });
for (const [id, which] of [['tl-ha', 'a'], ['tl-hb', 'b']]) {
  $(id).addEventListener('keydown', (e) => {
    const dir = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : 0;
    if (!dir || !trim.dur) return;
    e.preventDefault(); const d = dir * (e.shiftKey ? 5 : 0.5);
    if (which === 'a') setTrim(Math.min(trim.a + d, trim.b - 0.2), trim.b); else setTrim(trim.a, Math.max(trim.b + d, trim.a + 0.2));
    const p = $('r-player'); if (p) p.currentTime = which === 'a' ? trim.a : Math.max(0, trim.b - 0.04);
  });
}
function trimInfo() {
  const a = parseClock($('t-start').value), b = parseClock($('t-end').value);
  const badA = Number.isNaN(a) || (a !== null && trim.dur && a >= trim.dur), badB = Number.isNaN(b) || (b !== null && b <= (a || 0));
  $('t-start').classList.toggle('bad', badA); $('t-end').classList.toggle('bad', badB);
  const start = !badA && a > 0 ? a : null, end = !badB && b !== null && (!trim.dur || b < trim.dur) ? b : null;
  return start === null && end === null ? null : { start, end };
}
async function saveResult() {
  if (!current) return;
  const t = trimInfo();
  if (!t) { download(current.file, current.name); return; }
  $('btn-save').disabled = true; $('r-status').textContent = 'Trimming…';
  try {
    const m = await mb();
    const input = new m.Input({ source: new m.BlobSource(current.file), formats: m.ALL_FORMATS });
    const ext = current.name.split('.').pop().toLowerCase();
    const fmt = ext === 'webm' ? new m.WebMOutputFormat() : ext === 'ogg' ? new m.OggOutputFormat() : new m.Mp4OutputFormat({ fastStart: 'in-memory' });
    const output = new m.Output({ format: fmt, target: new m.BufferTarget() });
    // Copy the encoded video and sound where possible: fast, and no quality is lost.
    const conv = await m.Conversion.init({ input, output, copy: { mode: 'preferred' }, trim: { ...(t.start ? { start: t.start } : {}), ...(t.end ? { end: t.end } : {}) }, showWarnings: false });
    conv.onProgress = (p) => { $('r-status').textContent = 'Trimming… ' + Math.round(p * 100) + '%'; };
    await conv.execute(); input.dispose();
    const name = current.name.replace(/(\.\w+)$/, '-trimmed$1');
    download(new Blob([output.target.buffer], { type: current.file.type }), name, true);
    $('r-status').textContent = '';
    toast('Trimmed copy downloaded · ' + name);
  } catch (e) { console.error(e); $('r-status').textContent = 'Trim failed: ' + (e && e.message || e); toast('Trim failed', 'err'); }
  $('btn-save').disabled = false;
}

// ---------- UI state ----------
const DOC_TITLE = document.title;
function render() {
  const p = state.phase, live = p === 'recording' || p === 'stopping';
  document.body.classList.toggle('is-recording', live);
  $('btn-rec').hidden = live;
  $('btn-rec').disabled = p === 'starting';
  $('live-actions').hidden = !live;
  $('pause-label').textContent = session && session.pauseAt ? 'Resume' : 'Pause';
  $('btn-pause').disabled = p !== 'recording';
  $('btn-stop').disabled = p === 'stopping';
  $('stop-label').textContent = p === 'stopping' ? 'Saving…' : 'Stop';
  $('rec-badge').hidden = !live;
  $('rec-badge').classList.toggle('paused', !!(session && session.pauseAt));
  document.querySelectorAll('.modes button, #controls select, #controls input').forEach((e) => { e.disabled = p !== 'idle'; });
  if (!CAN_SCREEN) document.querySelectorAll('.modes [data-mode^="screen"]').forEach((b) => { b.disabled = true; });
  $('fine').textContent = p === 'recording' ? (CAN_OPFS ? 'Writing to this device’s disk · nothing uploaded' : 'Recording in memory · nothing uploaded') : 'Saved on this device only';
}

// ---------- wiring ----------
document.querySelectorAll('.modes button').forEach((b) => { b.onclick = () => setMode(b.dataset.mode); });
$('btn-rec').onclick = startRecording;
$('btn-stop').onclick = stopRecording;
$('btn-pause').onclick = togglePause;
$('btn-save').onclick = saveResult;
$('btn-again').onclick = () => { const p = $('r-player'); if (p) p.pause(); $('result').hidden = true; current = null; renderLibrary(); $('studio').scrollIntoView({ behavior: 'smooth' }); };
$('btn-delete').onclick = async () => {
  if (!current) return;
  const p = $('r-player'); if (p) p.pause();
  if (CAN_OPFS) await (await recDir()).removeEntry(current.name).catch(() => {});
  $('result').hidden = true; current = null; toast('Recording deleted'); renderLibrary();
};
['t-start', 't-end'].forEach((id) => $(id).addEventListener('input', () => {
  const t = trimInfo();
  if (trim.dur) setTrim(t && t.start !== null ? t.start : 0, t && t.end !== null ? t.end : trim.dur, true);
}));
$('o-cam-dev').onchange = () => startCamPreview();
$('o-mic-dev').onchange = () => { if (mode === 'voice') startMicMeter(); };
$('o-mic').onchange = () => { if (mode === 'voice') { if ($('o-mic').checked) startMicMeter(); else stopMicMeter(); } };
$('o-pos').addEventListener('change', updateBubble);
$('o-size').addEventListener('change', updateBubble);
document.querySelectorAll('#controls select, #controls input').forEach((e) => e.addEventListener('change', summarize));
// Keyboard: R record, Space (or P) pause, S stop, Esc cancel the countdown.
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.defaultPrevented) return;
  const t = e.target;
  if (t && t.closest && t.closest('input, select, textarea, [contenteditable], .tl-h, video, audio')) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const counting = !!(session && session.cancelCountdown);
  if (k === 'Escape' && counting) { e.preventDefault(); stopRecording(); }
  else if (k === 'r' && state.phase === 'idle') { e.preventDefault(); startRecording(); }
  else if ((k === ' ' || k === 'p') && state.phase === 'recording') { e.preventDefault(); togglePause(); }
  else if (k === 's' && (state.phase === 'recording' || counting)) { e.preventDefault(); stopRecording(); }
});
window.addEventListener('beforeunload', (e) => { if (state.phase === 'recording') { e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('securitypolicyviolation', (e) => console.warn('CSP blocked', e.blockedURI, e.violatedDirective));

// Landing pages pick the mode and settings via <body data-mode data-preset>.
(function init() {
  let preset = {};
  try { preset = JSON.parse(document.body.dataset.preset || '{}'); } catch (e) { /* keep {} */ }
  for (const [id, v] of Object.entries(preset)) { const x = $(id); if (!x) continue; if (x.type === 'checkbox') x.checked = !!v; else x.value = String(v); }
  if (!CAN_SCREEN) document.querySelectorAll('.modes [data-mode^="screen"]').forEach((b) => { b.title = 'Phone and tablet browsers can’t record the screen'; });
  render();
  setMode(document.body.dataset.mode || 'screen');
  if (!CAN_SCREEN && (document.body.dataset.mode || 'screen').startsWith('screen')) notice('This browser can’t record the screen (phones and tablets don’t allow it). Camera and voice recording work.');
  listDevices();
  renderLibrary().catch(() => {});
})();
