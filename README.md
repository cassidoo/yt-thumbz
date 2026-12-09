# yt-thumbz

An Electron app for making YouTube thumbnails.

## Use

```sh
npm install
npm run dev
```

Choose a background image, edit the title text, adjust the typography/framing controls, and save the generated 1280x720 thumbnail as a PNG.

Photos are shifted 168px to the right, with the left edge clipped at x=168. Text starts at x=22 by default and wraps within a 700px-wide box; the horizontal text control moves that box. Auto title sizing fits the title to the narrower layout.

Choose **Gradient color** to tint the layer between the photo and text (black by default). It stays solid from 0% to 20%, fades to fully transparent at 60%, and stays transparent from there. The left-hand photo gap uses the same color. **Reset image** also resets the gradient to black.

The app prefers a locally installed `MonoLisa` font and falls back to common monospace fonts if MonoLisa is unavailable.

## Build

```sh
npm run build
```

This creates the compiled Electron/Vite app in `out\`.

## Make the Windows app

```sh
npm run dist
```

This creates a double-clickable Windows app at `release\Thumbnail Generator.exe`.
