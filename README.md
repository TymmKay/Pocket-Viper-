# Pocket Viper

A retro pixel-art Snake arcade game with Web Audio chiptune sound effects and zero-lift touch controls.

## Features

- **Crisp Retro Pixel Canvas**: Articulated pixel snake with directional eyes, flicking tongue, digestive animations, golden bonus fruit, and pixel burst particles.
- **Smooth Touch Controls**: Continuous zero-lift swipe gestures on the screen (chain L-turns and U-turns without lifting your thumb), plus a tactile slide-ready D-pad and keyboard support (`Arrow Keys` / `WASD`, `Space` to pause).
- **Four Retro Display Palettes**: Olive LCD, Arcade Green, Amber CRT, and Cobalt Pixel, with toggleable LCD/CRT scanlines.
- **Configurable Modes**: Classic Walls or Wrap Around borders, plus Chill, Arcade, and Turbo speed presets.
- **Chiptune Sound Engine**: Built-in Web Audio API sound effects with mute toggle and local high-score persistence.
- **Android Ready (Capacitor)**: Configured with package ID `com.pocketviper.game` in `capacitor.config.json` and `android/`.

## Local Development

```bash
npm install
npm run dev
```

Build web bundle:

```bash
npm run build
```

Sync web build to the Android project:

```bash
npm run build
npx cap sync android
```

## Building a Release APK Locally

With Java 21 and the Android SDK installed:

```bash
npm run build
npx cap sync android
cd android
./gradlew assembleRelease
```

The APK is output to `android/app/build/outputs/apk/release/`.

## Publishing & Releasing on GitHub

1. Push the repository to GitHub on `main`:
   ```bash
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. **GitHub Pages**: In **Settings > Pages**, set **Source** to **GitHub Actions** to auto-deploy via `.github/workflows/deploy.yml`.
3. **Android Release APK & GitHub Release**:
   - Push a version tag (`git tag v1.0.0 && git push origin v1.0.0`) or run **Release Build & Android APK** manually from the **Actions** tab.
   - `.github/workflows/release.yml` builds a signed `pocket-viper-<tag>.apk` (`com.pocketviper.game`) and attaches it to the GitHub Release.
   - *(Optional for permanent Play Store signing)* Add repository secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD` under **Settings > Secrets and variables > Actions**.
