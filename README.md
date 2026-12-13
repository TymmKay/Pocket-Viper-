# Pocket Viper

A retro pixel-art Snake arcade game with Web Audio chiptune sound effects and zero-lift touch controls.

## Features

- **Crisp Retro Pixel Canvas**: Articulated pixel snake with directional eyes, flicking tongue, digestive animations, golden bonus fruit, and pixel burst particles.
- **Smooth Touch Controls**: Continuous zero-lift swipe gestures on the screen (chain L-turns and U-turns without lifting your thumb), plus a tactile slide-ready D-pad and keyboard support (`Arrow Keys` / `WASD`, `Space` to pause).
- **Four Retro Display Palettes**: Olive LCD, Arcade Green, Amber CRT, and Cobalt Pixel, with toggleable LCD/CRT scanlines.
- **Configurable Modes**: Classic Walls or Wrap Around borders, plus Chill, Arcade, and Turbo speed presets.
- **Chiptune Sound Engine**: Built-in Web Audio API sound effects with mute toggle and local high-score persistence.

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Publishing & Releasing on GitHub

1. Create a new repository on GitHub and push this codebase to the `main` branch:
   ```bash
   git init
   git add .
   git commit -m "Initial release of Pocket Viper"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. **Enable GitHub Pages**: In your GitHub repository, open **Settings > Pages**, set **Source** to **GitHub Actions**, and the included `.github/workflows/deploy.yml` workflow will automatically build and host the playable game.
3. **Create a GitHub Release**: Tag a version and push the tag to trigger `.github/workflows/release.yml`, which attaches a ready-to-host build zip to the release:
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
