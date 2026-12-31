import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { BrowserMultiFormatReader } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType } from "@zxing/library";
import { Button, HelperText } from "react-native-paper";

import { theme } from "~/Constants/theme";

import type { BarcodeScannerProps } from "./BarcodeScanner";

// Lecteur de code-barres, version navigateur. expo-camera n'y lit que les codes QR,
// d'où ce composant à part : la webcam (ou la caméra arrière d'un téléphone) dans un
// <video>, décodée par le détecteur du navigateur quand il existe (Chrome sur Android),
// sinon par ZXing en JavaScript (Chrome et Edge sur ordinateur, Firefox, Safari).

const FORMATS_NATIFS = ["ean_13", "ean_8", "upc_a", "upc_e"];
const FORMATS_ZXING = [
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
];

function messageErreur(e: unknown): string {
  const nom = (e as any)?.name;
  if (nom === "NotAllowedError") {
    return "Camera access was refused. Allow it in the browser's site settings, or type the barcode number below.";
  }
  if (nom === "NotFoundError" || nom === "OverconstrainedError") {
    return "No camera was found on this device. Type the barcode number below.";
  }
  return "The camera could not be started. Type the barcode number below.";
}

/** Rend la fonction qui arrête la lecture. */
async function lireEnContinu(video: HTMLVideoElement, onScanned: (code: string) => void) {
  const Detecteur = (window as any).BarcodeDetector;
  const supportes: string[] = Detecteur ? await Detecteur.getSupportedFormats().catch(() => []) : [];
  if (FORMATS_NATIFS.every((f) => supportes.includes(f))) {
    const detecteur = new Detecteur({ formats: FORMATS_NATIFS });
    const minuterie = setInterval(async () => {
      try {
        const codes = await detecteur.detect(video);
        if (codes[0]?.rawValue) onScanned(codes[0].rawValue);
      } catch {
        /* image pas encore prête : on réessaie au tour suivant */
      }
    }, 200);
    return () => clearInterval(minuterie);
  }

  const lecteur = new BrowserMultiFormatReader(
    new Map<DecodeHintType, unknown>([[DecodeHintType.POSSIBLE_FORMATS, FORMATS_ZXING]]),
  );
  const controles = await lecteur.decodeFromVideoElement(video, (resultat) => {
    if (resultat) onScanned(resultat.getText());
  });
  return () => controles.stop();
}

const BarcodeScanner = ({ onScanned, active }: BarcodeScannerProps) => {
  const video = useRef<HTMLVideoElement | null>(null);
  // La caméra ne s'allume que sur un geste : c'est lui qui déclenche la demande d'accès.
  const [started, setStarted] = useState(false);
  const [error, setError] = useState("");
  const rappel = useRef(onScanned);
  rappel.current = onScanned;

  useEffect(() => {
    if (!started || !active) return;
    let arreterLecture = () => {};
    let flux: MediaStream | null = null;
    let annule = false;

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          // les navigateurs réservent la caméra aux pages https (et à localhost)
          setError("The camera needs a secure (https) page. Type the barcode number below.");
          setStarted(false);
          return;
        }
        flux = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (annule || !video.current) {
          flux.getTracks().forEach((piste) => piste.stop());
          return;
        }
        video.current.srcObject = flux;
        await video.current.play();
        const arreter = await lireEnContinu(video.current, (code) => rappel.current(code));
        if (annule) arreter();
        else arreterLecture = arreter;
      } catch (e) {
        if (annule) return;
        setError(messageErreur(e));
        setStarted(false);
      }
    })();

    return () => {
      annule = true;
      arreterLecture();
      flux?.getTracks().forEach((piste) => piste.stop());
    };
  }, [started, active]);

  if (!started) {
    return (
      <View>
        <Button
          icon="barcode-scan"
          mode="contained"
          onPress={() => {
            setError("");
            setStarted(true);
          }}
          style={styles.button}
        >
          Scan a Barcode
        </Button>
        {!!error && <HelperText type="error">{error}</HelperText>}
      </View>
    );
  }
  if (!active) return null;
  return (
    <View style={styles.camera}>
      <video ref={video} muted={true} playsInline={true} style={videoStyle} />
    </View>
  );
};

const videoStyle: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover" };

const styles = StyleSheet.create({
  camera: {
    height: 220,
    marginBottom: 5,
    borderRadius: theme.roundness * 3,
    overflow: "hidden",
    backgroundColor: "black",
  },
  button: {
    margin: 10,
  },
});

export default BarcodeScanner;
