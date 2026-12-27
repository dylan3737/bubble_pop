# Desktop Bubbles

Poppable things floating on your desktop, on Mac and Windows: bubbles, popcorn, balloons, fireworks, rain, snow and leaves. Everything is controlled from the bubble icon in the menu bar (Mac) or the system tray (Windows).

## Menu bar options

- **Show Bubbles**: hide or show everything.
- **Spawn New Bubbles**: pause new items; ones already on screen drift away.
- **Theme**: five bubble color themes, Popcorn, Balloons, Fireworks, Raindrops, Snow, Forest (green cartoon leaves), Leaves, or Seasonal (snow in winter, rain in spring, rainbow bubbles in summer, leaves in autumn).
- **Amount**: Few, Normal or Lots.
- **Sound**: Off, Quiet or Normal.
- **Screens**: main screen only, or every connected screen.
- **Chain Reactions**: popping sometimes sets off nearby items of the same kind in a short cascade (never rain).
- **Float Above Windows**: on floats items over everything. Off keeps them on the desktop behind your windows on Mac; on Windows, off makes them behave like a normal window that others cover while you use them.
- **Clear Bubbles**, **Launch at Login**, **Reload** and **Quit**.

The top of the menu, and the icon's tooltip, show how many things you've popped so far. That count and your settings are saved between launches.

## Download

Get the latest installers from the repository's **Releases** page: the `.dmg` for Mac, the `Setup` `.exe` for Windows. Each release lists what changed and how to install.

## Requirements

macOS 13 (Ventura) or later, or Windows 10 or later (64-bit).

## Develop

```
npm install
npm run dev     # runs the app and reloads on save
```

`npm start` runs it without reloading. The first run downloads Electron, so it takes a little longer.

## Test

```
npm test                  # every test file
npm test -- chains        # only test files whose name contains "chains"
```

Each file in `test/` runs in a fresh copy of the app with its own empty settings, and checks behavior through the real tray menu and pages: popping, missed clicks, every theme, settings, chain reactions, the pop counter and multiple screens. The overlay windows appear on screen while tests run. On Linux without a desktop, run `xvfb-run -a npm test`.

GitHub Actions runs the tests on every push, and only builds the apps if they pass.

## Build the Mac app

```
npm run dist
```

This creates a DMG in `dist/` (plus the bare app in `dist/mac-arm64/`). Open the DMG and drag **Desktop Bubbles** into **Applications**.

Every push to `main` also builds the apps on GitHub Actions: open the repository's **Actions** tab, pick the latest **Build apps** run, and download **Desktop-Bubbles-mac** or **Desktop-Bubbles-windows** from its artifacts. Those builds are kept for 90 days; releases (below) are kept for good.

The app is ad-hoc signed, which is enough to run on the Mac that built it. A DMG downloaded from GitHub is quarantined by macOS, so Gatekeeper will refuse to open it; after copying the app to Applications, clear the quarantine flag once:

```
xattr -dr com.apple.quarantine "/Applications/Desktop Bubbles.app"
```

Sharing it more widely without that step needs signing with an Apple Developer ID.

## Build the Windows app

The Windows installer is built on GitHub Actions (above), or on a Windows PC with:

```
npm install
npm run dist:win
```

This creates `dist/Desktop-Bubbles-Setup-<version>.exe`. Running it installs the app for your user account, with no admin prompt, and adds Start menu and desktop shortcuts. Because the installer isn't signed, Windows SmartScreen will warn the first time: click **More info**, then **Run anyway**.

## Release a new version

1. Set the new version in `package.json` (for example `1.2.0`) and push it to `main`.
2. Tag that commit with the same version and push the tag:
   ```
   git tag v1.2.0
   git push origin v1.2.0
   ```
3. GitHub Actions runs the tests, builds both installers and publishes a release named after the version, listing the changes since the previous release.

The tag must match `package.json`, or the release step stops. You can also create the release on GitHub's website (**Releases → Draft a new release**, with a new tag like `v1.2.0`); the installers are added to it once they're built, and if you leave the description empty, the install steps and list of changes are filled in.
