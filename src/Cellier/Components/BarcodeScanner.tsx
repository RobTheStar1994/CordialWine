import React from "react";
import { StyleSheet } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Button } from "react-native-paper";

import { theme } from "~/Constants/theme";

export interface BarcodeScannerProps {
  /** Appelé à chaque lecture — la caméra relit le même code plusieurs fois par seconde. */
  onScanned: (code: string) => void;
  /** false quand l'écran n'est pas au premier plan : la caméra est alors éteinte. */
  active: boolean;
}

/**
 * Lecteur de code-barres, version téléphone (caméra native).
 * Le navigateur a sa propre version : BarcodeScanner.web.tsx.
 */
const BarcodeScanner = ({ onScanned, active }: BarcodeScannerProps) => {
  const [permission, requestPermission] = useCameraPermissions();

  if (!permission?.granted) {
    return (
      <Button icon="barcode-scan" mode="contained" onPress={requestPermission} style={styles.button}>
        Scan a Barcode
      </Button>
    );
  }
  if (!active) return null;
  return (
    <CameraView
      style={styles.camera}
      barcodeScannerSettings={{ barcodeTypes: ["ean13", "upc_a", "ean8", "upc_e"] }}
      onBarcodeScanned={({ data }) => onScanned(data)}
    />
  );
};

const styles = StyleSheet.create({
  camera: {
    height: 220,
    marginBottom: 5,
    borderRadius: theme.roundness * 3,
    overflow: "hidden",
  },
  button: {
    margin: 10,
  },
});

export default BarcodeScanner;
