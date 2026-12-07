// Landing pages. Each one opens the same recorder with a different mode and settings, plus its own text.
// preset keys are element ids in template.html (checkboxes take true/false).
const HOW_SCREEN = `
<h2>How to record your screen</h2>
<ol>
  <li>Press <b>Start recording</b>.</li>
  <li>Your browser asks what to share: the entire screen, one window or one browser tab. Pick it and press <b>Share</b>. To include the sound, tick <b>Share audio</b> (or <b>Share system audio</b>) in that same box.</li>
  <li>After a 3-second countdown, recording starts. Pause and resume whenever you like; paused time is cut out of the video.</li>
  <li>Press <b>Stop</b> (or the browser's <b>Stop sharing</b> bar). Watch it back, trim the start or end if you want, and download the MP4.</li>
</ol>`;

const PRIVACY = `
<h2>Nothing is uploaded</h2>
<p>screenrecc has no servers that receive video. Your browser encodes the recording itself and writes it to this device's disk while you record. The page is locked by a security policy (Content-Security-Policy) that forbids it from connecting to any other website, so a recording cannot be sent anywhere, even by mistake. There is no account, no tracking and no analytics.</p>
<p>Recordings stay in your browser's private storage until you download or delete them, so a crash or a closed tab doesn't lose your work. They are listed under <b>Saved in this browser</b>.</p>`;

const FREE = `
<h2>Free, with no watermark and no time limit</h2>
<p>There is no paid plan, so there is nothing to upsell: no watermark on the video, no 5-minute cap, no sign-up wall before the download. Because all the work happens on your own computer, recording costs us nothing, and that is what lets it stay free.</p>`;

const BROWSERS = `
<h2>Which browsers work</h2>
<table>
<tr><th>Browser</th><th>Screen</th><th>Screen + camera bubble</th><th>Camera, voice</th><th>File</th></tr>
<tr><td>Chrome, Edge, Brave, Opera (computer)</td><td>Yes</td><td>Yes</td><td>Yes</td><td>MP4</td></tr>
<tr><td>Safari (Mac)</td><td>Yes</td><td>Screen only</td><td>Yes</td><td>MP4</td></tr>
<tr><td>Firefox (computer)</td><td>Yes</td><td>Screen only</td><td>Yes</td><td>WebM</td></tr>
<tr><td>Phones and tablets</td><td>No (not allowed by iOS and Android browsers)</td><td>No</td><td>Yes</td><td>MP4</td></tr>
</table>
<p>Computer sound: Chrome and Edge can share a tab's sound everywhere, and the whole system's sound on Windows and ChromeOS. On a Mac, browsers can only share the sound of a browser tab.</p>`;

const FAQ_COMMON = [
  ['Is screenrecc really free?', 'Yes. Recording, trimming and downloading are free, with no watermark, no time limit and no account. Recording runs on your own computer, so it costs us nothing to offer.'],
  ['Where do my recordings go?', 'Only to your device. They are written to your browser\'s private storage while you record, and you download them from there. Nothing is uploaded; the page is blocked from contacting other websites.'],
  ['How long can I record?', 'As long as you like. Video is written to disk as it is recorded rather than held in memory, so the limit is your free disk space. An hour of 1080p screen recording is usually 1 to 3 GB.'],
  ['Do I need to install anything or sign up?', 'No. It works in your browser as it is, with no extension, no app and no account.'],
];

module.exports = [
  {
    slug: '', mode: 'screen', preset: {},
    title: 'screenrecc: Free Screen Recorder, No Watermark, No Sign-up',
    ogTitle: 'screenrecc: free screen recorder',
    description: 'Record your screen, camera or voice free in your browser. No watermark, no time limit, no sign-up, and nothing is uploaded. Saves MP4.',
    h1: 'Free screen recorder. No watermark, no limits, nothing uploaded.',
    lede: 'Record your screen, a window or a tab, with your camera and microphone, right in the browser. Your video is made and saved on your own device.',
    short: 'Screen recorder', blurb: 'Screen, window or tab',
    content: HOW_SCREEN + FREE + PRIVACY + BROWSERS,
    faq: FAQ_COMMON,
  },
  {
    slug: 'record-screen-with-audio', mode: 'screen', preset: { 'o-system': true, 'o-mic': true },
    title: 'Record Screen with Audio Free, Online, No Watermark',
    description: 'Record your screen with computer sound and your microphone, free in your browser. No watermark, no time limit, nothing uploaded. Saves MP4.',
    h1: 'Record your screen with audio',
    lede: 'Capture the sound playing on your computer and your own voice together with the video. Free, no sign-up, and the file never leaves your device.',
    short: 'Screen with audio', blurb: 'Computer sound and microphone',
    content: `
<h2>How to record your screen with sound</h2>
<ol>
  <li>Keep <b>Computer sound</b> and <b>Microphone</b> switched on, and press <b>Start recording</b>.</li>
  <li>In the box your browser shows, pick what to share and make sure <b>Share audio</b> (for a tab) or <b>Share system audio</b> (for the whole screen) is ticked. Without that tick, the browser gives the page no sound.</li>
  <li>Talk while you record. Your voice and the computer sound are mixed into one track.</li>
  <li>Press <b>Stop</b>, check it, then download the MP4.</li>
</ol>
<h3>No sound in the recording?</h3>
<ul>
  <li>The <b>Share audio</b> tick was off. Record again and tick it in the browser's sharing box.</li>
  <li>On a Mac, browsers can only share a tab's sound. To capture a video or call, play it in a browser tab and share that tab.</li>
  <li>Firefox and Safari don't share computer sound. Use Chrome or Edge for that; the microphone works everywhere.</li>
</ul>` + PRIVACY + BROWSERS,
    faq: [['Can I record only the computer sound, without my voice?', 'Yes. Switch off Microphone before you start. Only the sound from the screen, window or tab you share is recorded.'], ...FAQ_COMMON],
  },
  {
    slug: 'screen-and-webcam-recorder', mode: 'screencam', preset: {},
    title: 'Screen and Webcam Recorder, Free with Camera Bubble',
    description: 'Record your screen with your webcam in a round bubble, free in your browser. For tutorials, demos and feedback. No watermark, nothing uploaded.',
    h1: 'Record your screen with your webcam',
    lede: 'Your camera sits in a round bubble in the corner of your screen recording, for tutorials, walkthroughs and video messages. Free, and made on your own device.',
    short: 'Screen + webcam', blurb: 'You in a bubble on screen',
    content: `
<h2>How it works</h2>
<ol>
  <li>Pick the bubble's corner and size. The preview shows your camera as it will appear.</li>
  <li>Press <b>Start recording</b> and choose the screen, window or tab to share.</li>
  <li>Record your walkthrough. The bubble is drawn into the video itself, so it shows up wherever you send the file.</li>
  <li>Stop, trim if needed, and download the MP4.</li>
</ol>
<p>The camera bubble works in Chrome, Edge, Brave and Opera on a computer. In Safari and Firefox, you can record the screen and the camera separately.</p>` + FREE + PRIVACY,
    faq: [['Can I move the bubble while recording?', 'Pick its corner and size before you start; it stays there for the whole recording.'], ...FAQ_COMMON],
  },
  {
    slug: 'webcam-recorder', mode: 'cam', preset: {},
    title: 'Webcam Recorder: Record Video from Your Camera Free',
    description: 'Record video from your webcam with sound, free in your browser. No app, no sign-up, no watermark, and nothing is uploaded. Saves MP4.',
    h1: 'Webcam recorder',
    lede: 'Record yourself with your camera and microphone, straight from the browser. Works on computers, phones and tablets, and the video stays on your device.',
    short: 'Webcam recorder', blurb: 'Camera and microphone',
    content: `
<h2>How to record from your webcam</h2>
<ol>
  <li>Allow the camera and microphone when your browser asks. The preview appears right away.</li>
  <li>Pick another camera or microphone from the lists if you have more than one.</li>
  <li>Press <b>Start recording</b>, and <b>Stop</b> when you're done.</li>
  <li>Watch it back, trim the start and end, and download the MP4.</li>
</ol>
<p>The preview is mirrored like a mirror; the saved video is the right way round, as other people see you.</p>` + FREE + PRIVACY,
    faq: [['Does it work on my phone?', 'Yes. Camera and voice recording work in phone and tablet browsers. Screen recording doesn\'t, because iOS and Android browsers don\'t allow it.'], ...FAQ_COMMON],
  },
  {
    slug: 'voice-recorder', mode: 'voice', preset: { 'o-mic': true },
    title: 'Online Voice Recorder: Free, No Sign-up, Saves M4A',
    description: 'Record your voice or any microphone in your browser, free. No sign-up, no time limit, nothing uploaded. Download the recording as M4A.',
    h1: 'Online voice recorder',
    lede: 'Record your voice, a memo, a podcast take or a song idea from your microphone. Free, unlimited, and the audio never leaves your device.',
    short: 'Voice recorder', blurb: 'Microphone to M4A',
    content: `
<h2>How to record your voice</h2>
<ol>
  <li>Allow the microphone. The green bar moves when it hears you.</li>
  <li>Press <b>Start voice recording</b>. Pause and resume as often as you like.</li>
  <li>Press <b>Stop</b>, listen back, trim it, and download the M4A file.</li>
</ol>
<p>M4A (AAC audio) plays on iPhone, Android, Windows and Mac, and in WhatsApp, Telegram and most editors. Echo cancellation and noise suppression are on, which suits speech.</p>` + FREE + PRIVACY,
    faq: [['Can I get an MP3?', 'screenrecc saves M4A, which is smaller than MP3 at the same quality and plays almost everywhere. If you really need MP3, a free browser converter like batchconv.com turns it into one without uploading it.'], ...FAQ_COMMON],
  },
  {
    slug: 'record-browser-tab', mode: 'screen', preset: { 'o-system': true, 'o-mic': false },
    title: 'Record a Browser Tab with Sound, Free and Private',
    description: 'Record one browser tab with its sound, free: a video call, a web app or a stream. No extension, no watermark, nothing uploaded. Saves MP4.',
    h1: 'Record a browser tab with its sound',
    lede: 'Capture just one tab, with its audio, without showing the rest of your screen. No extension to install, and the recording stays on your device.',
    short: 'Record a tab', blurb: 'One tab with its sound',
    content: `
<h2>How to record a tab</h2>
<ol>
  <li>Open the page you want to record in another tab.</li>
  <li>Press <b>Start recording</b>, choose the <b>Chrome tab</b> (or <b>Tab</b>) section in the sharing box, pick the tab, and keep <b>Also share tab audio</b> ticked.</li>
  <li>Switch to that tab and use it as normal. Only that tab is recorded, even if other windows cover it.</li>
  <li>Come back and press <b>Stop</b>, or use the <b>Stop sharing</b> bar. Then download the MP4.</li>
</ol>
<p>Microphone is off on this page so only the tab's sound is recorded. Switch it on if you want to talk over it. Recording tabs with sound works in Chrome, Edge, Brave and Opera.</p>
<p>Please respect copyright and other people's privacy: only record what you have the right to record.</p>` + PRIVACY,
    faq: FAQ_COMMON,
  },
  {
    slug: 'screen-recorder-no-watermark', mode: 'screen', preset: {},
    title: 'Screen Recorder with No Watermark and No Time Limit',
    description: 'A free screen recorder with no watermark, no time limit and no sign-up. Runs in your browser and saves an MP4 on your device. Nothing is uploaded.',
    h1: 'Screen recorder with no watermark and no time limit',
    lede: 'Most free recorders stamp their logo on your video or stop you at 5 or 10 minutes. screenrecc does neither, and you don\'t need an account to download.',
    short: 'No watermark', blurb: 'No logo, no time cap',
    content: `
<h2>Why there's no catch</h2>
<p>Online recorders usually upload your video to their servers to process it, which costs them money, so they limit the free version. screenrecc doesn't upload anything: your browser records and encodes the video on your own computer. With no server costs per recording, there is no reason to add a watermark or a timer.</p>` + HOW_SCREEN + PRIVACY + BROWSERS,
    faq: FAQ_COMMON,
  },
];
