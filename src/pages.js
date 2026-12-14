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
<p>Recording, trimming and downloading are free, with nothing held back: no watermark on the video, no 5-minute cap, no sign-up wall before the download. Because all the work happens on your own computer, recording costs us nothing, and that is what lets it stay free.</p>`;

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
    title: 'Free Screen Recorder Online, No Watermark | screenrecc',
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
    title: 'Screen Recorder with Audio: Record Screen and Sound Free',
    description: 'Free screen and audio recorder: record your screen with computer sound and microphone. No watermark, no time limit, nothing uploaded. Saves MP4.',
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
  {
    slug: 'screen-recorder-for-pc', mode: 'screen', preset: { 'o-system': true, 'o-mic': true },
    title: 'Free Screen Recorder for PC and Laptop, No Download',
    description: 'Free screen recorder for PC and laptop: record your desktop, a window or a tab with sound. No download, no watermark, no time limit. Saves MP4.',
    h1: 'Free screen recorder for PC and laptop',
    lede: 'Record your computer screen with sound on any Windows PC, laptop, Mac or Chromebook. Nothing to download or install, no watermark, and the video is saved on your own computer.',
    short: 'For PC and laptop', blurb: 'Desktop, window or tab',
    content: `
<h2>A PC screen recorder without the install</h2>
<p>Desktop recorders need an installer, admin rights and updates, and free versions often add a watermark or a time limit. screenrecc runs in the browser you already have, but it still works like a desktop recorder: it encodes the video on your PC with the browser's built-in encoder (using your graphics card where it can) and writes it straight to your disk.</p>
<ul>
  <li><b>Record the whole desktop</b>, one program window or one browser tab.</li>
  <li><b>Computer sound and microphone</b> together, mixed into one track.</li>
  <li><b>Webcam bubble</b> for tutorials, and <b>up to 60 fps</b> for smooth motion.</li>
  <li><b>Pause, resume and trim</b>, then download an MP4 that plays everywhere.</li>
</ul>
<h2>Works on low-end PCs and work laptops</h2>
<p>There is nothing running in the background when you're not recording, and no installer, so it also works on school and work laptops where you can't install software. On an older PC, choose <b>Up to 720p</b> and <b>30 fps</b> under <b>Output</b> to keep it light.</p>` + HOW_SCREEN + PRIVACY + BROWSERS,
    faq: [
      ['Do I need to download a screen recorder for my PC?', 'No. screenrecc runs in Chrome, Edge, Brave, Opera or Firefox on your PC, so there is no download. The recording itself is saved on your computer as an MP4 file.'],
      ['Does it record my computer\'s sound?', 'Yes, in Chrome and Edge on Windows: tick <b>Share system audio</b> when you pick the screen, or <b>Share tab audio</b> for a tab. Your microphone can be recorded at the same time.'],
      ['Can I record games?', 'You can record a game window at up to 60 fps. For long, fast-paced gaming sessions, a dedicated game recorder built into your graphics driver will use less of your PC\'s power.'],
      ...FAQ_COMMON],
  },
  {
    slug: 'screen-recorder-windows-11', mode: 'screen', preset: { 'o-system': true, 'o-mic': true },
    title: 'Screen Recorder for Windows 11 with Audio, Free',
    description: 'Record your screen on Windows 11 with system sound and microphone, free. No download, no watermark, no time limit. How it compares with Snipping Tool.',
    h1: 'Screen recorder for Windows 11',
    lede: 'Record the full desktop, one window or a tab on Windows 11, with your PC\'s sound and your voice. Free, no download, and saved as an MP4 on your computer.',
    short: 'Windows 11', blurb: 'With system sound',
    content: `
<h2>How to screen record on Windows 11 with audio</h2>
<ol>
  <li>Open this page in Chrome or Edge and press <b>Start recording</b>.</li>
  <li>Choose <b>Entire screen</b> and tick <b>Share system audio</b> to include the sound from your PC. Or pick a single window.</li>
  <li>Record, pausing whenever you like, then press <b>Stop</b>.</li>
  <li>Trim the start and end and download the MP4.</li>
</ol>
<h2>What about the built-in tools?</h2>
<p>Windows 11 has two of its own. The <b>Snipping Tool</b> can record an area of the screen, and the <b>Xbox Game Bar</b> (<kbd>Win</kbd> + <kbd>G</kbd>) records one app or game at a time. They're fine for quick clips. screenrecc adds what they don't: a webcam bubble, pause and resume, a choice of resolution and frame rate, trimming before you save, and the option to record just one browser tab.</p>` + PRIVACY + FREE,
    faq: [
      ['How do I record my screen with sound on Windows 11?', 'Use Chrome or Edge, press Start recording, choose Entire screen and tick <b>Share system audio</b>. Keep Microphone on if you also want your voice.'],
      ['Where are my recordings saved?', 'They are kept in the browser while you record and listed under <b>Saved in this browser</b>. Press Download to save the MP4 to your Downloads folder, or wherever your browser saves files.'],
      ...FAQ_COMMON],
  },
  {
    slug: 'screen-recorder-windows-10', mode: 'screen', preset: { 'o-system': true, 'o-mic': true },
    title: 'Free Screen Recorder for Windows 10 with Audio',
    description: 'Record your whole screen on Windows 10 with sound, free. Unlike Xbox Game Bar, it records the desktop and File Explorer too. No download, no watermark.',
    h1: 'Free screen recorder for Windows 10',
    lede: 'Record your full desktop on Windows 10 with system sound and microphone. No download, no watermark, no time limit, and the MP4 stays on your PC.',
    short: 'Windows 10', blurb: 'Full desktop with sound',
    content: `
<h2>Record the whole screen, not just one app</h2>
<p>The screen recorder built into Windows 10 is the <b>Xbox Game Bar</b> (<kbd>Win</kbd> + <kbd>Alt</kbd> + <kbd>R</kbd>). It records one app at a time and can't record the desktop or File Explorer. screenrecc records the entire screen, any window or a single browser tab, with your PC's sound and your microphone together.</p>
<h2>How to record your screen on Windows 10</h2>
<ol>
  <li>Open this page in Chrome or Edge and press <b>Start recording</b>.</li>
  <li>Choose <b>Entire screen</b>, tick <b>Share system audio</b>, and press <b>Share</b>.</li>
  <li>Record, then press <b>Stop</b>. Trim it if you like and download the MP4.</li>
</ol>
<p>On an older Windows 10 PC, choose <b>Up to 720p</b> and <b>30 fps</b> under <b>Output</b> for a lighter recording.</p>` + FREE + PRIVACY,
    faq: [
      ['Does Windows 10 have a screen recorder?', 'Only the Xbox Game Bar, which records a single app or game and not the desktop. screenrecc records the whole screen in your browser, with no download.'],
      ['Will it work on Windows 7 or 8?', 'It needs a recent version of Chrome or Edge. Current versions of Chrome no longer support Windows 7 and 8, so on those systems it may not work.'],
      ...FAQ_COMMON],
  },
  {
    slug: 'screen-recorder-mac', mode: 'screen', preset: { 'o-system': true, 'o-mic': true },
    title: 'Free Screen Recorder for Mac with Audio, No Download',
    description: 'Record your Mac screen with your voice and a browser tab\'s sound, free. Webcam bubble, pause and trim. No download, no watermark, nothing uploaded.',
    h1: 'Free screen recorder for Mac',
    lede: 'Record your Mac screen, a window or a tab, with your microphone and a tab\'s sound, and your webcam in a bubble. No download, and the MP4 stays on your Mac.',
    short: 'Mac', blurb: 'MacBook, iMac, Mac mini',
    content: `
<h2>How to screen record on a Mac with audio</h2>
<ol>
  <li>Open this page in Chrome, Edge, Brave or Safari and press <b>Start recording</b>.</li>
  <li>The first time, macOS asks to allow screen recording for your browser: open <b>System Settings → Privacy &amp; Security → Screen &amp; System Audio Recording</b>, switch your browser on, and reopen it.</li>
  <li>Pick the screen, a window or a tab. To record a video or call with its sound, play it in a browser tab and share that tab with <b>Share tab audio</b> ticked.</li>
  <li>Press <b>Stop</b>, trim, and download the MP4.</li>
</ol>
<h2>Compared with Screenshot and QuickTime</h2>
<p>macOS records the screen with <kbd>Shift</kbd> + <kbd>Cmd</kbd> + <kbd>5</kbd> or QuickTime Player, with your microphone but not the sound your Mac is playing. In a browser, screenrecc can record a tab's sound together with your voice, add a webcam bubble, pause, and trim before you save. Sound from other Mac apps can't be shared by browsers, so play it in a tab if you need it.</p>` + FREE + PRIVACY,
    faq: [
      ['Why can\'t it record sound from other apps on my Mac?', 'Browsers on macOS can only share the sound of a browser tab. Play the video or call in a tab and share that tab with its audio, and your microphone can be recorded at the same time.'],
      ['Does it work in Safari?', 'Yes, Safari can record the screen, the camera and the microphone. The webcam bubble needs Chrome, Edge, Brave or Opera.'],
      ...FAQ_COMMON],
  },
  {
    slug: 'screen-recorder-chromebook', mode: 'screen', preset: { 'o-system': true, 'o-mic': true },
    title: 'Screen Recorder for Chromebook, Free with Audio',
    description: 'Record your Chromebook screen with sound and your webcam, free in Chrome. No extension, no watermark, no time limit. Saves MP4 to your Chromebook.',
    h1: 'Screen recorder for Chromebook',
    lede: 'Record your Chromebook screen with system sound, your voice and a webcam bubble, right in Chrome. Nothing to install, so it works on school and work Chromebooks too.',
    short: 'Chromebook', blurb: 'In Chrome, no extension',
    content: `
<h2>How to screen record on a Chromebook</h2>
<ol>
  <li>Press <b>Start recording</b>, choose <b>Entire screen</b> or a window, and tick <b>Share system audio</b> to include the Chromebook's sound.</li>
  <li>Record, pausing whenever you like, then press <b>Stop</b>.</li>
  <li>Trim it and download the MP4 to your Downloads folder or Google Drive.</li>
</ol>
<h2>Why not the built-in screen capture?</h2>
<p>ChromeOS has its own screen capture in Quick Settings, which is good for short clips. screenrecc adds a webcam bubble, pause and resume, trimming, a choice of quality, and an MP4 file that's easy to share or upload to Google Classroom, YouTube or Drive.</p>` + FREE + PRIVACY,
    faq: [
      ['Does it work on a school Chromebook?', 'Usually yes, because it\'s a web page rather than an extension or app. If your school blocks screen sharing in Chrome, it can\'t record the screen, but camera and voice recording will still work.'],
      ...FAQ_COMMON],
  },
  {
    slug: 'chrome-screen-recorder', mode: 'screen', preset: { 'o-system': true, 'o-mic': true },
    title: 'Chrome Screen Recorder, No Extension Needed, Free',
    description: 'Record your screen in Chrome without installing an extension. Screen, tab or window with sound and webcam. Free, no watermark, nothing uploaded.',
    h1: 'Screen recorder for Chrome, no extension needed',
    lede: 'Record your screen, a window or a Chrome tab with sound and your webcam, without installing an extension. Free, unlimited, and the video stays on your computer.',
    short: 'Chrome, no extension', blurb: 'No add-on to install',
    content: `
<h2>Why skip the extension?</h2>
<p>Screen recorder extensions usually ask for permission to <b>read and change data on all websites</b>, keep running in the background, and many upload your video to their cloud and limit the free plan. Chrome can already record the screen by itself. screenrecc uses that built-in feature from an ordinary web page, so there is nothing to install and nothing with access to your other tabs.</p>
<h2>How to record your screen in Chrome</h2>
<ol>
  <li>Press <b>Start recording</b> and choose a <b>Chrome tab</b>, a <b>Window</b> or your <b>Entire screen</b>.</li>
  <li>Keep <b>Share tab audio</b> or <b>Share system audio</b> ticked for sound.</li>
  <li>Press <b>Stop</b> or Chrome's <b>Stop sharing</b> bar, trim, and download the MP4.</li>
</ol>
<p>Want it one click away? Bookmark this page, or pin it as a tab.</p>` + PRIVACY + BROWSERS,
    faq: [
      ['Does Chrome have a built-in screen recorder?', 'Chrome can share your screen with web pages, which is what screenrecc uses to record. On Chromebooks there is also a screen capture tool in Quick Settings.'],
      ['Does it work in Edge, Brave and Opera?', 'Yes. They are built on the same engine as Chrome and record exactly the same way, including the webcam bubble.'],
      ...FAQ_COMMON],
  },
  {
    slug: 'screen-recorder-linux', mode: 'screen', preset: { 'o-system': true, 'o-mic': true },
    title: 'Screen Recorder for Linux and Ubuntu, Free, Online',
    description: 'Record your screen on Linux or Ubuntu with your microphone and webcam, in the browser. Works on X11 and Wayland. Free, no install, nothing uploaded.',
    h1: 'Screen recorder for Linux and Ubuntu',
    lede: 'Record your Linux desktop, a window or a tab, with your microphone and a webcam bubble, from Chrome or Firefox. No packages to install, and it saves an MP4.',
    short: 'Linux and Ubuntu', blurb: 'X11 and Wayland',
    content: `
<h2>How to record your screen on Linux</h2>
<ol>
  <li>Open this page in Chrome, Chromium, Edge or Firefox and press <b>Start recording</b>.</li>
  <li>Pick a screen or window. On Wayland (Ubuntu, Fedora and others), your desktop shows its own sharing dialog first.</li>
  <li>Record, press <b>Stop</b>, trim and download.</li>
</ol>
<p>Chrome-based browsers save MP4; Firefox saves WebM. A tab's sound can be shared in Chrome, but browsers on Linux can't share the sound of the whole system, so play audio in a tab if you need it recorded. Your microphone works everywhere.</p>` + FREE + PRIVACY,
    faq: [
      ['Does it work on Wayland?', 'Yes. Chrome and Firefox use your desktop\'s screen sharing service (PipeWire), so GNOME, KDE and other Wayland desktops show their own picker before recording starts.'],
      ...FAQ_COMMON],
  },
];
