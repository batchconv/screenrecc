'use strict';
// focrec: screen, camera and voice recorder that runs entirely in the browser.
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

// ---------- settings ----------
let mode = 'screen';
const settings = () => ({
  mode, system: $('o-system').checked, mic: $('o-mic').checked, micDev: $('o-mic-dev').value, camDev: $('o-cam-dev').value,
  pos: $('o-pos').value, size: +$('o-size').value, maxH: +$('o-res').value, fps: +$('o-fps').value, q: $('o-q').value, countdown: $('o-count').checked,
});
const MODE_TEXT = {
  screen: ['Your screen appears here', 'Press record and choose the whole screen, a window or a browser tab.'],
  screencam: ['Your screen, with you in a bubble', 'Press record, then choose what to share. Your camera sits in the corner you pick.'],
  cam: ['Your camera', 'Allow the camera to see the preview.'],
  voice: ['Voice recorder', 'Records your microphone as an M4A audio file.'],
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
  summarize();
  if (cam) startCamPreview(); else stopCamPreview();
  if (m === 'voice') startMicMeter(); else stopMicMeter();
}
function notice(t) { $('notice').textContent = t; $('notice').hidden = !t; }
function summarize() {
  const s = settings();
  $('sum-more').textContent = s.mode === 'voice' ? (s.q === 'high' ? 'High quality' : 'Standard') :
    [s.maxH ? 'up to ' + s.maxH + 'p' : 'original size', s.fps + ' fps', s.q === 'high' ? 'high quality' : 'standard'].join(' · ');
}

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
  const v = $('live');
  v.srcObject = stream || null; v.hidden = !stream; v.classList.toggle('mirror', !!mirror);
  $('stage-empty').hidden = !!stream || mode === 'voice' && state.phase === 'recording';
  $('stage').classList.toggle('bubble-preview', mode === 'screencam' && !!stream && state.phase === 'idle');
  if (stream) v.play().catch(() => {});
}
// Microphone level meter (voice mode, and while recording with a microphone).
let meter = null;
function meterFor(stream) {
  stopMicMeter();
  const ctx = new AudioContext(), an = ctx.createAnalyser(); an.fftSize = 512;
  ctx.createMediaStreamSource(stream).connect(an);
  const buf = new Uint8Array(an.fftSize), bar = $('meter').firstElementChild;
  $('meter').hidden = false;
  const tick = () => {
    if (!meter) return;
    an.getByteTimeDomainData(buf); let peak = 0; for (const x of buf) peak = Math.max(peak, Math.abs(x - 128));
    bar.style.width = Math.min(100, peak / 128 * 160) + '%';
    meter.raf = requestAnimationFrame(tick);
  };
  meter = { ctx, stream, raf: requestAnimationFrame(tick) };
}
async function startMicMeter() {
  if (!CAN_MEDIA || state.phase !== 'idle' || !$('o-mic').checked) return;
  try { const s = await navigator.mediaDevices.getUserMedia({ audio: micConstraints($('o-mic-dev').value) }); if (mode !== 'voice') { s.getTracks().forEach((t) => t.stop()); return; } meterFor(s); meter.ownStream = true; listDevices(); }
  catch (e) { notice('The microphone is blocked. Allow it with the icon in the address bar.'); }
}
function stopMicMeter() {
  if (!meter) return;
  cancelAnimationFrame(meter.raf); meter.ctx.close().catch(() => {});
  if (meter.ownStream) meter.stream.getTracks().forEach((t) => t.stop());
  meter = null; $('meter').hidden = true;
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
  for await (const [name, h] of dir.entries()) if (h.kind === 'file') { const f = await h.getFile(); if (f.size) out.push({ name, file: f }); else await dir.removeEntry(name).catch(() => {}); }
  return out.sort((a, b) => b.file.lastModified - a.file.lastModified);
}
async function renderLibrary() {
  const recs = await listRecordings();
  const shown = recs.filter((r) => !current || r.name !== current.name);
  $('library').hidden = !shown.length;
  const list = $('lib-list'); list.textContent = '';
  for (const r of shown) {
    const li = document.createElement('li');
    const nm = document.createElement('span'); nm.className = 'l-name'; nm.textContent = r.name;
    const meta = document.createElement('span'); meta.className = 'l-meta'; meta.textContent = fmtSize(r.file.size) + ' · ' + new Date(r.file.lastModified).toLocaleString();
    const open = document.createElement('button'); open.type = 'button'; open.textContent = 'Open'; open.onclick = () => showResult(r.name, r.file);
    const dl = document.createElement('button'); dl.type = 'button'; dl.textContent = '↓'; dl.title = 'Download'; dl.onclick = () => download(r.file, r.name);
    const del = document.createElement('button'); del.type = 'button'; del.className = 'ghost danger'; del.textContent = 'Delete';
    del.onclick = async () => { await (await recDir()).removeEntry(r.name).catch(() => {}); renderLibrary(); };
    li.append(nm, meta, open, dl, del); list.appendChild(li);
  }
  if (navigator.storage.estimate) { const e = await navigator.storage.estimate(); $('lib-note').textContent = fmtSize(e.usage || 0) + ' used. Recordings stay here until you delete them.'; }
}
function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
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

async function startRecording() {
  if (state.phase !== 'idle') return;
  const s = settings();
  state.phase = 'starting'; render();
  let src;
  try { src = await getSources(s); stopMicMeter(); }
  catch (e) {
    state.phase = 'idle'; render();
    if (e && e.name === 'NotAllowedError') notice(s.mode === 'screen' || s.mode === 'screencam' ? 'Recording cancelled: no screen was chosen, or screen sharing is blocked.' : 'Access was blocked. Allow it with the icon in the address bar.');
    else notice('Could not start: ' + (e && e.message || e));
    if (s.mode === 'cam' || s.mode === 'screencam') startCamPreview();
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
  const name = 'focrec-' + stamp() + '.' + f.ext;
  let target, handle = null, writable = null;
  if (CAN_OPFS) {
    handle = await (await recDir()).getFileHandle(name, { create: true });
    writable = await handle.createWritable();
    target = new m.StreamTarget(writable);
  } else target = new m.BufferTarget();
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
  Object.assign(session, { rec, chunks, name: 'focrec-' + stamp() + (videoTrack ? '.webm' : (mimeType.includes('ogg') ? '.ogg' : '.webm')), mimeType });
}
function countdown(n) {
  return new Promise((resolve) => {
    const el = $('countdown'); el.hidden = false; let left = n;
    session.cancelCountdown = () => { clearInterval(iv); el.hidden = true; resolve(false); };
    const show = () => { el.textContent = left; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); };
    show();
    const iv = setInterval(() => { left--; if (left <= 0) { clearInterval(iv); el.hidden = true; session.cancelCountdown = null; resolve(true); } else show(); }, 1000);
  });
}
function elapsed() { if (!session || !session.started) return 0; const now = session.pauseAt || performance.now(); return (now - session.started - session.pausedMs) / 1000; }
function tickTimer() {
  const t = fmtClock(elapsed());
  $('rec-time').textContent = t;
  document.title = (session && session.pauseAt ? '❚❚ ' : '● ') + t + ' · focrec';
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
  if (session.pauseAt) togglePauseQuiet();
  const ses = session;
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
    console.error(e); notice('The recording could not be finished: ' + (e && e.message || e));
  } finally {
    if (ses.comp) ses.comp.stop();
    ses.stopTracks();
    if (ses.audioCtx) ses.audioCtx.close().catch(() => {});
    stopMicMeter();
    session = null; state.phase = 'idle'; document.title = DOC_TITLE; showLive(null); render();
  }
  if (file && file.size) showResult(ses.name, file, elapsed2(ses));
  if (mode === 'cam' || mode === 'screencam') startCamPreview();
}
const elapsed2 = (ses) => (performance.now() - ses.started - ses.pausedMs) / 1000;
function togglePauseQuiet() { session.pausedMs += performance.now() - session.pauseAt; session.pauseAt = null; }

// ---------- result: play, trim, save ----------
let resultURL = null;
function showResult(name, file, seconds) {
  current = { name, file };
  if (resultURL) URL.revokeObjectURL(resultURL);
  resultURL = URL.createObjectURL(file);
  const isAudio = /\.(m4a|ogg)$/i.test(name) || (file.type || '').startsWith('audio/');
  const el = document.createElement(isAudio ? 'audio' : 'video'); el.controls = true; el.src = resultURL; el.preload = 'metadata'; el.id = 'r-player';
  $('r-media').textContent = ''; $('r-media').appendChild(el);
  $('r-media').classList.toggle('audio', isAudio);
  const meta = () => { const d = isFinite(el.duration) ? el.duration : seconds; $('r-meta').textContent = name + ' · ' + fmtSize(file.size) + (d ? ' · ' + fmtClock(d) : ''); };
  meta(); el.addEventListener('loadedmetadata', meta);
  $('t-start').value = ''; $('t-end').value = ''; $('r-status').textContent = '';
  $('result').hidden = false;
  $('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  renderLibrary();
}
function trimInfo() {
  const a = parseClock($('t-start').value), b = parseClock($('t-end').value);
  $('t-start').classList.toggle('bad', Number.isNaN(a)); $('t-end').classList.toggle('bad', Number.isNaN(b) || (b !== null && b <= (a || 0)));
  const start = Number.isFinite(a) && a > 0 ? a : null, end = Number.isFinite(b) && b > (start || 0) ? b : null;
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
    download(new Blob([output.target.buffer], { type: current.file.type }), name);
    $('r-status').textContent = 'Saved ' + name;
  } catch (e) { console.error(e); $('r-status').textContent = 'Trim failed: ' + (e && e.message || e); }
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
  $('btn-pause').textContent = session && session.pauseAt ? 'Resume' : 'Pause';
  $('btn-stop').disabled = p === 'stopping';
  $('btn-stop').lastChild.textContent = p === 'stopping' ? 'Saving…' : 'Stop';
  $('rec-badge').hidden = !live;
  $('rec-badge').classList.toggle('paused', !!(session && session.pauseAt));
  document.querySelectorAll('.modes button, #controls select, #controls input').forEach((e) => { e.disabled = p !== 'idle'; });
  $('fine').textContent = p === 'recording' ? (CAN_OPFS ? 'Recording straight to this device’s disk. Nothing is uploaded.' : 'Recording in memory. Nothing is uploaded.') : 'Recorded and saved on this device only. Nothing is uploaded.';
}

// ---------- wiring ----------
document.querySelectorAll('.modes button').forEach((b) => { b.onclick = () => setMode(b.dataset.mode); });
$('btn-rec').onclick = startRecording;
$('btn-stop').onclick = stopRecording;
$('btn-pause').onclick = togglePause;
$('btn-save').onclick = saveResult;
$('btn-again').onclick = () => { $('result').hidden = true; current = null; renderLibrary(); $('studio').scrollIntoView({ behavior: 'smooth' }); };
$('btn-delete').onclick = async () => {
  if (!current) return;
  if (CAN_OPFS) await (await recDir()).removeEntry(current.name).catch(() => {});
  $('result').hidden = true; current = null; renderLibrary();
};
$('t-start-now').onclick = () => { const p = $('r-player'); if (p) { $('t-start').value = fmtClock(p.currentTime) + (p.currentTime % 1 ? '' : ''); trimInfo(); } };
$('t-end-now').onclick = () => { const p = $('r-player'); if (p) { $('t-end').value = fmtClock(p.currentTime); trimInfo(); } };
['t-start', 't-end'].forEach((id) => $(id).addEventListener('input', trimInfo));
$('o-cam-dev').onchange = () => startCamPreview();
$('o-mic-dev').onchange = () => { if (mode === 'voice') startMicMeter(); };
$('o-mic').onchange = () => { if (mode === 'voice') { if ($('o-mic').checked) startMicMeter(); else stopMicMeter(); } };
document.querySelectorAll('#controls select, #controls input').forEach((e) => e.addEventListener('change', summarize));
window.addEventListener('beforeunload', (e) => { if (state.phase === 'recording') { e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('securitypolicyviolation', (e) => console.warn('CSP blocked', e.blockedURI, e.violatedDirective));

// Landing pages pick the mode and settings via <body data-mode data-preset>.
(function init() {
  let preset = {};
  try { preset = JSON.parse(document.body.dataset.preset || '{}'); } catch (e) { /* keep {} */ }
  for (const [id, v] of Object.entries(preset)) { const el = $(id); if (!el) continue; if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v); }
  if (!CAN_SCREEN) {
    document.querySelectorAll('.modes [data-mode^="screen"]').forEach((b) => { b.disabled = true; b.title = 'Phone and tablet browsers can’t record the screen'; });
  }
  render();
  setMode(document.body.dataset.mode || 'screen');
  if (!CAN_SCREEN && (document.body.dataset.mode || 'screen').startsWith('screen')) notice('This browser can’t record the screen (phones and tablets don’t allow it). Camera and voice recording work.');
  listDevices();
  renderLibrary().catch(() => {});
})();
