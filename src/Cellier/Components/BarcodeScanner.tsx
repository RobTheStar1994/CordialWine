import React, { useEffect, useRef } from "react";
import { AppState, Linking, StyleSheet, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Button, HelperText } from "react-native-paper";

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
 *
 * La permission CAMERA doit exister dans l'app elle-même : voir la note sur
 * expo-image-picker dans app.config.js, qui l'a déjà retirée une fois.
 */
const BarcodeScanner = ({ onScanned, active }: BarcodeScannerProps) => {
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const demandee = useRef(false);

  // Première ouverture : la question est posée d'emblée, sans bouton à trouver.
  // Après un refus, c'est le bouton qui la repose — pas l'écran à chaque visite.
  useEffect(() => {
    if (active && permission?.status === "undetermined" && !demandee.current) {
      demandee.current = true;
      requestPermission();
    }
  }, [active, permission?.status]);

  // De retour des réglages du téléphone, la permission a pu changer.
  useEffect(() => {
    const abonnement = AppState.addEventListener("change", (etat) => {
      if (etat === "active") getPermission();
    });
    return () => abonnement.remove();
  }, [getPermission]);

  if (!permission) return null;

  if (!permission.granted) {
    // Refusée pour de bon : Android ne reposera plus la question, seuls les réglages la rouvrent.
    if (!permission.canAskAgain) {
      return (
        <View style={styles.refus}>
          <HelperText type="info">
            Camera access is turned off for this app. Allow it in the phone's settings to scan, or type the
            barcode number below.
          </HelperText>
          <Button icon="cog" mode="outlined" onPress={() => Linking.openSettings()} style={styles.button}>
            Open Settings
          </Button>
        </View>
      );
    }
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
  refus: {
    marginHorizontal: 5,
  },
  button: {
    margin: 10,
  },
});

export default BarcodeScanner;
