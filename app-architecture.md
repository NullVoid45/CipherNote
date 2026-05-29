# Cipher Notes - Architecture & Replication Guide

This document captures the entire architecture, design, and features of the **Cipher Notes** application to enable 100% accurate replication without changes.

## Overview
**Cipher Notes** is a secure, cipher-enabled note-taking application. It blends the quick-capture speed of Google Keep with knowledge-map (bidirectional linking) capabilities inspired by Obsidian. The app is built as a Progressive Web App (PWA), meaning it is fully installable and functions independently on both Android and iOS devices.

## Tech Stack
*   **Framework:** React 19 + TypeScript
*   **Build Tool:** Vite
*   **Styling:** Tailwind CSS v4
*   **State Management:** Zustand
*   **Animation:** Framer Motion (imported from `motion/react`)
*   **Icons:** Lucide React
*   **Markdown:** `react-markdown` with `remark-gfm` and `rehype-raw`
*   **PWA Plugin:** `vite-plugin-pwa` (configured for standalone, theme color `#0a0a0a`)
*   **Encryption:** Custom client-side AES/XOR-style utility module functions (`utils/cipher.ts`), visually represented as Morse Code.
*   **Native Capabilities Detection:** `navigator.mediaDevices.getUserMedia` for biometric fallback / face ID simulation.

## Features Breakdown

### 1. Progressive Web App (PWA) Capabilities
*   **Mobile App Configuration:** Installed natively via browsers (Safari on iOS, Chrome on Android).
*   **Metadata:** Defined in `vite.config.ts` via `VitePWA` specifying `display: 'standalone'`, theme and background colors as `#0a0a0a`. Icons array points to an internally generated scalable vector SVG (`/icon.svg`).
*   **Service Worker:** Automatically updates and persists to provide offline capabilities.

### 2. Lock Screen & Biometric Authentication (`src/components/LockScreen.tsx`)
*   **Gateway Access:** Upon launching, the application blocks access through an overlay (`LockScreen.tsx`).
*   **Modes:** User configures either "PIN" or "Password" authentication mechanisms.
*   **Biometrics:** Optionally uses Web API standards (like `navigator.mediaDevices` camera streams) to simulate FaceID or integrate local device auth if run in matching native wrappers.
*   **Framer Motion:** Introduces smooth unlock sequences and shake-animations on failed attempts.

### 3. Encrypted Editing Module (`src/components/NoteEditor.tsx`)
*   **Cipher Key Protection:** Settings maintain a `cipherKey` (default: "OBSIDIAN_KEEP_2026").
*   **Morse Code Representation:** Toggling encryption translates standard UTF-8 text into a secure XOR-encrypted state string. For visual layout, the encrypted layout displays **Morse Code** symbols to obscure structure instead of raw Base64 bytes.
*   **Markdown Formatting:** Notes write in GFM (GitHub Flavored Markdown) with code highlighting overrides and task box support via `react-markdown`.
*   **Bidirectional Linking:** Double-bracket syntax (e.g., `[[My Note]]`) links directly to another entity within the app.
*   **Tag Generation:** Parsing the body using Regex specifically intercepts `#hashtags` and `@people` dynamically.

### 4. Interactive Force Graph (`src/components/GraphCanvas.tsx`)
*   **Pure HTML Canvas Implementation:** No heavy D3 wrappers. Runs via native `window.requestAnimationFrame`.
*   **Real-time Physics:** Simulates Coulomb's Law (repulsion) and Hooke's Law (spring tension between linked nodes), with slight damping friction and gravity towards center coordinates.
*   **Interaction:** Supports zoom-to-scroll, unbounded infinite panning, and dragging specific Node nodes using collision-math detection. Let go of a Node, and it bounces on its spring. Double click to navigate.

### 5. Local State & Google Drive Sync (`src/store.ts` & `SettingsTab.tsx`)
*   **Data Persistence:** Currently, absolute state caches to `localStorage` representing completely offline-functional local-first architecture. 
*   **Zustand Engine:** Houses core lists like `notes`, `folders`, `settings`, `viewMode`, and `activeNoteId`.
*   **GDrive Backup Action Framework:** The settings page configures a trigger state machine that can simulate network latency while "uploading Vault blobs" to Cloud. Simulated via `syncStatus: idle | syncing | done`.

### 6. App Hierarchy & Component Schematics
* **`App.tsx`:** Coordinates state. Evaluates `settings.isLocked` to render `LockScreen` or `Sidebar` + Main Canvas.
* **`Sidebar.tsx`:** File explorer list containing permanent 'All Notes', 'Archive', and tags filtered from the main payload map.
* **`NoteGrid.tsx`:** Visual grid utilizing masonry or inline map layouts. Represents list or gallery view states.
* **`SettingsTab.tsx`:** UI module for users to reconfigure default vault settings, change password strings, initiate backups to Google Drive via UI, and execute full Factory Resets.

## Appearance & Styling 
* **Design Philosophy:** Minimalistic, "Hacker/Obsidian" styling. Defaults heavily to dark themes (`bg-neutral-950`, `bg-black`, accents of `sky-400` or `blue-500`).
* **Typography:** Premium layout utilizing Google Fonts — primary UI is set in **Inter**, whereas code blocks, encrypted text representations, and metrics are typed in **JetBrains Mono**.
* **Visual Density:** Components rely on thin, subtle bordering (`border-neutral-800`), slight translucent overlays (`bg-black/50 backdrop-blur`), and generous padding scales over drop-shadows.

## How to Replicate
1. Initialize Vite React Project: `npm create vite@latest cipher-notes -- --template react-ts`.
2. Configure Tailwind v4 by injecting `@tailwindcss/vite` in `vite.config.ts`.
3. Add dependencies: `react-markdown`, `zustand`, `lucide-react`, `motion`, `vite-plugin-pwa`.
4. Create the core Zustand store structure handling persistence and `utils/cipher.ts` to convert regular strings to `cipherText`.
5. Port the exact HTML5 physical node canvas algorithm tracking array lengths, collision radii, and `ctx.arc()` draw loops.
6. Install PWA handlers inside both `vite.config.ts` and document headers in `index.html`.
