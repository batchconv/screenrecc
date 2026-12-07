# screenrecc

Free screen, camera and voice recorder that runs entirely in the browser.
No watermark, no time limit, no account, and nothing is uploaded.

- **Screen**, **screen + camera bubble**, **camera** and **voice** modes
- Computer sound and microphone mixed into one track
- Pause / resume (paused time is cut out), 3-second countdown
- Encodes MP4 (H.264 + AAC) or M4A with the browser's own encoder via [Mediabunny](https://github.com/Vanilagy/mediabunny),
  written straight to the browser's private disk storage (OPFS), so long recordings don't fill memory
- Trim the start/end after recording (no re-encode), recordings list kept until deleted
- Firefox falls back to MediaRecorder (WebM); phones get camera and voice only

The Content-Security-Policy (`src/_headers`) blocks every connection to other hosts, so recordings cannot be sent anywhere.

## Develop

```
node serve.js      # builds into dist/ and serves http://localhost:5174
node build.js      # build only
```

No dependencies to install. The site domain is set in `build.js` (`SITE`).

## Deploy

Cloudflare Workers static assets: `wrangler.jsonc` serves `dist/`. Build command `node build.js`.

## Licence

MIT. Third-party: Mediabunny (MPL-2.0), Space Grotesk (OFL-1.1), see `licenses/`.
