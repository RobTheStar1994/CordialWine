// Family sync (src/Cellier/Sync) is optional: it turns on when a Firebase config is
// available. Locally that is firebase.config.json (not committed); on EAS Build,
// where uncommitted files do not exist, it is the FIREBASE_CONFIG environment
// variable holding the same JSON. See docs/family-sync-setup.md.
let firebase = null;
try {
  firebase = process.env.FIREBASE_CONFIG
    ? JSON.parse(process.env.FIREBASE_CONFIG)
    : require("./firebase.config.json");
} catch (_e) {
  // no Firebase project configured here: the cellar stays on-device
}

module.exports = {
  name: "Cordial Wine",
  slug: "cordial-wine",
  version: "1.3.1",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "light",
  splash: {
    image: "./assets/splash.png",
    resizeMode: "contain",
    backgroundColor: "#011327",
  },
  plugins: [
    [
      "expo-document-picker",
      {
        iCloudContainerEnvironment: "Production",
      },
    ],
    [
      "expo-image-picker",
      {
        // No `cameraPermission: false` here: on Android that does not just skip the
        // permission, it strips android.permission.CAMERA from the whole app, and
        // the barcode scanner (expo-camera, below) then can never get the camera.
        photosPermission: false,
        microphonePermission: false,
      },
    ],
    "expo-web-browser",
    [
      "expo-camera",
      {
        cameraPermission: "Cordial uses the camera to scan the barcode on wine bottles.",
        microphonePermission: false,
        recordAudioAndroid: false,
      },
    ],
  ],
  ios: {
    supportsTablet: true,
    bundleIdentifier: "com.philemonbelanger.cordialCocktailapp",
  },
  android: {
    versionCode: 20,
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: "#011327",
    },
    // Own identifier for this fork: a build signed with our key cannot replace the
    // Play Store Cordial (signed by its author), so it installs next to it instead.
    package: "io.github.robthestar1994.cordialwine",
  },
  web: {
    favicon: "./assets/favicon.png",
  },
  extra: {
    eas: {
      projectId: "ac386e0d-2576-4abc-81e1-ff61f231174b",
    },
    firebase,
  },
  // Over-the-air updates: JavaScript-only changes reach installed apps without a new
  // APK (`npm run update`). The app checks when it starts and applies the update the
  // next time it is opened. An update only goes to builds with the same runtime
  // version, which follows `version` above: bump it (and rebuild) whenever a native
  // library or anything else in this file changes.
  updates: {
    url: "https://u.expo.dev/ac386e0d-2576-4abc-81e1-ff61f231174b",
  },
  runtimeVersion: {
    policy: "appVersion",
  },
};
