# TerraRacer Fresh Complete

A mobile-first India road exploration and arcade driving prototype.

## Features
- 3D-style driving scene with a sports bike and racing car selector
- City Road / Expressway environments, roadside buildings, trees and landmark-inspired structures
- Touch steering, accelerator and brake controls
- Arcade collision trigger when the vehicle leaves the road corridor, damaged/stopped state, and restart button
- No SOS or emergency-contact feature
- Walking mode toggle
- India map with OpenStreetMap tiles and selectable Indian cities
- GPS location button (requires browser/device permission and HTTPS)
- Vite production build outputs to `www/`, matching Capacitor `webDir`
- GitHub Actions workflow builds the web app and Android APK

## Run locally
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
```
This creates `www/index.html`. Then:
```bash
npx cap add android
npx cap sync android
```

## Android APK on GitHub
1. Create a GitHub repository named `TerraRacer`.
2. Upload the complete contents of this ZIP (including the hidden `.github` folder).
3. Open **Actions** and enable workflows if GitHub asks.
4. Run **Build Android APK**. Download the APK from the workflow artifact.

The project is a playable prototype, not a photorealistic commercial simulator. OSM map tiles require internet access; GPS requires device permission. The driving scene uses procedural 3D geometry and can be expanded with licensed models/assets.
