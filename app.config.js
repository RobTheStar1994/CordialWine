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
        cameraPermission: "Cordial utilise la caméra pour scanner le code-barres des bouteilles.",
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
    package: "com.philemonbelanger.cordialCocktailapp",
  },
  web: {
    favicon: "./assets/favicon.png",
  },
  extra: {
    eas: {
      projectId: "18487ce7-0cdf-4d98-8185-c6f0be8196e3",
    },
  },
  updates: {
    enabled: false,
  },
  owner: "philemon.belanger",
};
