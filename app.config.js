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
  name: "Cordial",
  slug: "cordial-cocktail-recipes-app",
  version: "1.3.0",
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
        cameraPermission: false,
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
    versionCode: 19,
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
      projectId: "18487ce7-0cdf-4d98-8185-c6f0be8196e3",
    },
    firebase,
  },
  updates: {
    enabled: false,
  },
  owner: "philemon.belanger",
};
