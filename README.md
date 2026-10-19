# Desktop Bubbles

Poppable bubbles that float down your desktop. Control it from the bubble icon in the menu bar.

## Develop

```
npm install
npm run dev     # runs the app and reloads on save
```

## Build the Mac app

```
npm run dist
```

This creates `dist/Desktop Bubbles-<version>-arm64.dmg` (plus the bare app in `dist/mac-arm64/`). Open the DMG and drag **Desktop Bubbles** into **Applications**.

The app is ad-hoc signed, which is enough to run on the Mac that built it. Copies shared with other Macs will be blocked by Gatekeeper unless the app is signed with an Apple Developer ID.
