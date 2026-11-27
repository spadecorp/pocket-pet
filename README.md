# Pocket Pet

Pocket Pet is a Windows desktop companion from SPaDe Corp. The default dog naps, wags its tail, yawns, barks, and reacts to attention. Right-click the pet to try a reaction or resize it from Tiny to XL. Pet Studio also accepts an exact width from 64 to 800 pixels.

## Install

Download the Windows x64 installer from [Releases](https://github.com/spadecorp/pocket-pet/releases). Quit any running copy from the system tray before installing an update.

## Customize your pet

Right-click the companion and choose **Customize pet…**. Add up to eight photos, choose an avatar, refine its cutout and motion points, and select **Bring to desktop**. For a custom sleeping pose, add a lying-down photo and mark its activity **Resting**. The eleven photographic reactions and animated Nap ship with the default dog. Custom pets use photo-based reactions. Photos and settings stay on the device.

## Run from source

Install Node.js 22 or newer. From the repository root, run:

```shell
npm install
npm start
```

## Build the Windows installer

On Windows x64, install NSIS 3 and add its installation directory to PATH, or set the MAKENSIS environment variable to the full path of makensis.exe. Run:

```shell
npm run build:win
```

The installer is written to dist/. The build uses Electron 45.5.0, embeds the dog icon into the executable, and packages the bundled reaction assets for offline playback.
