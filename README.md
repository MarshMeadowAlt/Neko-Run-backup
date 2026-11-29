# Neko Run

A Chrome-dino style pixel cat runner by the Nekomo community. Dodge cucumbers and crows, grab fish, chase a high score — or play the full story journey across three worlds.

The same game runs on the [Nekomo website 404 page](https://nekomoapp.netlify.app/404) (open any missing page), as a Windows / Linux desktop app, and as an Android app.

## Download

Grab the latest build from [Releases](https://github.com/Nekomo-App/Neko-Run/releases/latest):

| Platform | File | Notes |
| --- | --- | --- |
| Android | `Neko-Run-<version>-android.apk` | Android 7.0+. Allow *Install unknown apps* for your browser / file manager |
| Windows (zip) | `Neko-Run-<version>-win.zip` | Unzip anywhere and run `Neko Run.exe`. Unsigned, so SmartScreen may ask: *More info → Run anyway* |
| Linux (tarball) | `Neko-Run-<version>-linux-x64.tar.gz` | Extract and run `neko-run` |

`SHA256SUMS.txt` in each release lists the checksum of every file. All builds are currently unsigned (see *Building* to sign the APK yourself).

Website page: https://nekomoapp.netlify.app/neko-run

## Packages

Each published release also pushes the web game to [GitHub Packages](https://github.com/orgs/Nekomo-App/packages?repo_name=Neko-Run) (`.github/workflows/packages.yml`):

| Package | Use it |
| --- | --- |
| npm: `@nekomo-app/neko-run` | Add `@nekomo-app:registry=https://npm.pkg.github.com` to `.npmrc`, then `npm install @nekomo-app/neko-run` and load `node_modules/@nekomo-app/neko-run/neko-run.js` |
| Container: `ghcr.io/nekomo-app/neko-run` | `docker run -p 8080:80 ghcr.io/nekomo-app/neko-run` and open http://localhost:8080 |

The npm package and the image version follow `web/package.json`. Keep it in step with `desktop/package.json` when you bump the version.

## How to play

| Action | Keyboard | Touch |
| --- | --- | --- |
| Jump (hold for higher) | Space / ↑ / W | Tap the game or **Jump** |
| Duck / fast fall | ↓ / S | **Duck** |
| Pause | P | Pause button |
| Mute | M | Speaker button |
| Full screen | F (or F11 in the desktop app) | Full screen button |
| Settings | gear button, Esc closes | gear button |

Fish are worth +25 (+5 kibble). On the website the game switches to full screen by itself after about 12 seconds of play (you can turn that off in settings).

### Story mode — the journey

Story mode is a 12-level journey across three worlds: **Sakura Fields** → **Night Forest** → **Dawn Shrine** → *The Dawn Gate* finale. Each level has its own narrative card, objective (survive a distance, catch fish), and difficulty tweaks — tighter gaps, earlier and lower-flying crows, faster acceleration, new environments (day / night / dusk).

- Golden **bells** are hidden at fixed distance marks in most levels — grab them on replays
- The **Journey map** shows every level as locked / new / cleared with your best score and bells
- Finishing the story gives a real ending, then you can keep running in the endless epilogue, replay the journey, or switch to Endless mode
- **8 achievements** (with toasts) and **2 unlockable skins** are tied to progress

Endless mode is still there — pick it in Settings → Game mode.

### Customization

Open Settings → Cat → **Customize** for a live preview of your runner:

- **Characters:** Neko (default) and Mochi (unlocked by clearing a level) — each with a full sprite set
- **Skins:** Snow, Sakura, Ginger, Smoke, Midnight, plus Ember and Spirit unlocked through achievements
- **Accessories:** cap, headband, pack, bow, headphones, shades, crown, halo — free, bought with **kibble** (earned from fish, bells, and level clears), or achievement-locked
- **Extras:** run animation (Classic / Bounce) and trail (None / Paws / Sparkle)

Everything you equip is saved on the device.

### Updates

The game checks GitHub releases in the background (every 6 hours, cached) and badges the settings gear when a newer release is out. Settings → Version → *Get update* opens the releases page.

### Settings

Game mode (Story / Endless), journey progress + map, sound, volume, difficulty (Easy / Normal / Hard, separate high scores), cat customization, sky (Sakura / Night), clouds/petals/stars effects, auto full screen, touch buttons (Auto / On / Off), version + update check, and a high-score reset. Everything is saved on the device.

## Project layout

```
web/        the game: neko-run.js (engine, no dependencies), index.html (app shell), fonts, icon
desktop/    Electron wrapper -> Windows .exe/.zip and Linux AppImage/.deb/.rpm/.tar.gz
android/    Android WebView wrapper -> .apk (loads web/ as app assets)
scripts/    make_icons.py regenerates every app icon from the pixel cat sprite
```

`web/neko-run.js` is the single source of the game. The website copies it to `Nekomo-Main-Web/neko-run.js` and embeds it with:

```html
<div data-neko-run data-prefix="nekomo_404_"></div>
<script src="/neko-run.js" defer></script>
```

or from JS: `NekoRun.mount(element, { prefix, mode: 'embed' | 'app', fullscreen, desktop, autoFullscreenAfter })`.

## Building

**Play in a browser:** serve `web/` with any static server, e.g. `cd web && python3 -m http.server`, and open http://localhost:8000.

**Windows / Linux** (Node 18+):

```bash
cd desktop
npm install
npm start            # run locally
npm run dist         # Windows installer + portable exe -> desktop/dist
npm run dist:linux   # AppImage + .deb -> desktop/dist
```

Building the Windows exe on Linux needs Wine; the easiest way is electron-builder's Docker image:

```bash
docker run --rm -v "$PWD":/project -w /project/desktop electronuserland/builder:wine \
  bash -c "npm install && npm run dist"
```

**Android** (JDK 17, Android SDK 34):

```bash
cd android
echo "sdk.dir=$HOME/Android/Sdk" > local.properties
./gradlew assembleRelease
```

The APK lands in `android/app/build/outputs/apk/release/`. To sign it, create `android/keystore.properties` (git-ignored):

```properties
storeFile=/path/to/neko-run-release.jks
storePassword=...
keyAlias=nekorun
keyPassword=...
```

or set `NEKORUN_STORE_FILE`, `NEKORUN_STORE_PASSWORD`, `NEKORUN_KEY_ALIAS` and `NEKORUN_KEY_PASSWORD`. Without a key the release APK is unsigned.

## Credits

Pixel font: [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) by CodeMan38, SIL Open Font License (`web/fonts/OFL.txt`).

---

*This project is developed and maintained by [Nekosphere](https://github.com/Nekomo-App) — founded, developed, and led by [N3K0](https://github.com/MarshMeadow).*

## Verify your downloads

Before installing, you can confirm and scan any APK or file from this repository free:

- **SHA-256** &mdash; compare the file's checksum with the one published alongside the download (`certutil -hashfile app.apk SHA256` on Windows, `sha256sum app.apk` on macOS/Linux).
- **[VirusTotal](https://www.virustotal.com/)** &mdash; ~70-engine multi-scanner; paste the SHA-256 or upload the file.
- **[Hybrid Analysis](https://www.hybrid-analysis.com/)** &mdash; sandboxed behavior report (hash search or upload).
- **[MetaDefender Cloud](https://metadefender.opswat.com/)** &mdash; ~30-engine scan incl. Avira/ESET/Bitdefender.
- **[Jotti's malware scan](https://virusscan.jotti.org/)** &mdash; ~15 engines incl. Avast and ClamAV.
- **[Malwarebytes](https://www.malwarebytes.com/mwb-download)** / **[Avast One](https://www.avast.com/free-antivirus-download)** &mdash; free on-device antivirus; scan the APK directly before installing.

Official download pages: <https://nekomoapp.netlify.app> &middot; per-file SHA-256 + one-tap scan links on the [beta page](https://nekomoapp.netlify.app/beta#verify). Only install builds linked from this repository or the official site.

