# Desktop Bubbles

Poppable things floating on your Mac desktop: bubbles, popcorn, balloons, fireworks, rain, snow and leaves. Everything is controlled from the bubble icon in the menu bar.

## Menu bar options

- **Show Bubbles**: hide or show everything.
- **Spawn New Bubbles**: pause new items; ones already on screen drift away.
- **Theme**: six bubble color themes, Popcorn, Balloons, Fireworks, Raindrops, Snow, Leaves, or Seasonal (snow in winter, rain in spring, rainbow bubbles in summer, leaves in autumn).
- **Amount**: Few, Normal or Lots.
- **Sound**: Off, Quiet or Normal.
- **Screens**: main screen only, or every connected screen.
- **Float Above Windows**: off keeps items on the desktop behind your windows; on floats them over everything.
- **Clear Bubbles**, **Launch at Login**, **Reload** and **Quit**.

Settings are saved between launches.

## Requirements

macOS 13 (Ventura) or later.

## Develop

```
npm install
npm run dev     # runs the app and reloads on save
```

`npm start` runs it without reloading. The first run downloads Electron, so it takes a little longer.

## Build the Mac app

```
npm run dist
```

This creates a DMG in `dist/` (plus the bare app in `dist/mac-arm64/`). Open the DMG and drag **Desktop Bubbles** into **Applications**.

Every push to `main` also builds the DMG on GitHub Actions: open the repository's **Actions** tab, pick the latest **Build Mac app** run, and download **Desktop-Bubbles-mac** from its artifacts.

The app is ad-hoc signed, which is enough to run on the Mac that built it. A DMG downloaded from GitHub is quarantined by macOS, so Gatekeeper will refuse to open it; after copying the app to Applications, clear the quarantine flag once:

```
xattr -dr com.apple.quarantine "/Applications/Desktop Bubbles.app"
```

Sharing it more widely without that step needs signing with an Apple Developer ID.
