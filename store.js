import * as FileSystem from "expo-file-system/legacy";
import { persistReducer, persistStore } from "redux-persist";
import { combineReducers } from "redux";
import cocktailsReducer from "~/Reducers/cocktailsReducer";
import ingredientsReducer from "~/Reducers/ingredientsReducer";
import profilesReducer from "~/Reducers/profilesReducer";
import cellierReducer from "~/Cellier/Reducers/cellierReducer";
import { configureStore } from "@reduxjs/toolkit";

// Custom redux-persist storage backed by expo-file-system's legacy API.
// Keeps the same on-disk layout (documentDirectory + "persistStorageData/")
// that redux-persist-expo-file-system-storage used, so data persisted by
// SDK <= 53 builds keeps loading after the SDK 54 upgrade.
const STORAGE_PATH = `${FileSystem.documentDirectory}persistStorageData/`;

// Matches the filename scheme the previous library used so old data still loads.
const pathForKey = (key) => `${STORAGE_PATH}${key.replace(/[^a-z0-9.\-_]/gi, "-")}`;

const ensureDirExists = async () => {
  const info = await FileSystem.getInfoAsync(STORAGE_PATH);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(STORAGE_PATH, { intermediates: true });
  }
};

export const expoFileSystemStorage = {
  getItem: async (key) => {
    await ensureDirExists();
    const { exists } = await FileSystem.getInfoAsync(pathForKey(key));
    if (!exists) return null;
    return FileSystem.readAsStringAsync(pathForKey(key), {
      encoding: FileSystem.EncodingType.UTF8,
    });
  },
  setItem: async (key, value) => {
    await ensureDirExists();
    return FileSystem.writeAsStringAsync(pathForKey(key), value, {
      encoding: FileSystem.EncodingType.UTF8,
    });
  },
  removeItem: async (key) => {
    await FileSystem.deleteAsync(pathForKey(key), { idempotent: true });
  },
};

const rootReducer = combineReducers({
  cocktails: cocktailsReducer,
  ingredients: ingredientsReducer,
  profiles: profilesReducer,
  cellier: cellierReducer,
});

const persistConfig = {
  key: "root",
  storage: expoFileSystemStorage,
  whitelist: ["cocktails", "ingredients", "profiles", "cellier"],
};

const persistedReducer = persistReducer(persistConfig, rootReducer);

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
      immutableCheck: false,
    }),
});

export const persistor = persistStore(store);
