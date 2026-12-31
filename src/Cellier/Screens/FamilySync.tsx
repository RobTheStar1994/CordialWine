import React, { useState } from "react";
import { ScrollView, Share, StyleSheet, View } from "react-native";
import { ActivityIndicator, Button, Divider, HelperText, Text, TextInput } from "react-native-paper";
import { useDispatch, useSelector } from "react-redux";

import { ConfirmationDialog } from "~/Components/ConfirmationDialog";
import { theme } from "~/Constants/theme";

import { setFoyer } from "../Reducers/cellierActions";
import { assurerConnexion, configFirebase, servicesFirebase } from "../Sync/firebase";
import { afficherCode, creerFoyer, joindreFoyer, normaliserCode, quitterFoyer } from "../Sync/foyer";
import { useStatutSync } from "../Sync/useSync";
import { foyerIdSelector } from "../Utils/selectors";
import { useModalToggler } from "../Utils/useModalToggler";

const STATUS_TEXT = {
  inactif: "Not syncing",
  connexion: "Connecting… Changes are kept on this phone until the connection is back.",
  actif: "Up to date",
  erreur: "Sync problem",
};

/** Relier ce téléphone à un cellier familial : en créer un, s'y joindre par code, le quitter. */
const FamilySync = () => {
  const dispatch = useDispatch();
  const foyerId = useSelector(foyerIdSelector);
  const statut = useStatutSync();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [isLeaveVisible, hideLeaveModal, showLeaveModal] = useModalToggler();

  // Hors ligne, les écritures Firestore restent en attente sans jamais échouer :
  // sans ce délai, l'écran tournerait indéfiniment.
  const run = async (action: (uid: string) => Promise<void>) => {
    setBusy(true);
    setError("");
    let minuterie: ReturnType<typeof setTimeout> | undefined;
    const delai = new Promise<never>((_, rejeter) => {
      minuterie = setTimeout(
        () => rejeter(new Error("Couldn't reach the sync service. Check the connection and try again.")),
        15000,
      );
    });
    try {
      await Promise.race([(async () => action(await assurerConnexion()))(), delai]);
    } catch (e) {
      setError((e as any)?.message ?? String(e));
    } finally {
      clearTimeout(minuterie);
      setBusy(false);
    }
  };

  const handleCreate = () =>
    run(async (uid) => {
      const id = await creerFoyer(servicesFirebase().db, uid, "Family Cellar");
      dispatch(setFoyer({ id }));
    });

  const handleJoin = () =>
    run(async (uid) => {
      const id = normaliserCode(code);
      if (!id) {
        setError("That doesn't look like an invite code. It has 8 letters and digits, like K7QM-4TXP.");
        return;
      }
      if (await joindreFoyer(servicesFirebase().db, uid, id)) {
        dispatch(setFoyer({ id }));
        setCode("");
      } else {
        setError("No family cellar has this code. Check it with the person who shared it.");
      }
    });

  const handleLeave = () => {
    const id = foyerId!;
    // Couper la synchro locale suffit pour ne plus partager, réseau ou pas. Le retrait
    // de la liste des membres part en arrière-plan : s'il n'aboutit pas, ce téléphone
    // reste inscrit côté serveur, sans conséquence puisqu'il n'échange plus rien.
    dispatch(setFoyer({ id: null }));
    assurerConnexion()
      .then((uid) => quitterFoyer(servicesFirebase().db, uid, id))
      .catch(() => {});
  };

  const handleShare = () =>
    Share.share({
      message: `Join our wine cellar in Cordial: open the Cellar tab, tap the cloud, and enter the code ${afficherCode(foyerId!)}`,
    });

  if (!configFirebase()) {
    return (
      <ScrollView style={styles.container}>
        <Text variant="headlineMedium">Family Sync</Text>
        <Text variant="bodyLarge" style={styles.paragraph}>
          Sync is not set up in this build of the app, so the cellar stays on this phone only.
        </Text>
        <Text variant="bodyLarge" style={styles.paragraph}>
          It needs a Firebase project and its configuration file. The steps are in
          docs/family-sync-setup.md.
        </Text>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
      <Text variant="headlineMedium">Family Sync</Text>
      {foyerId ? (
        <>
          <Text variant="bodyLarge" style={styles.paragraph}>
            This phone shares its cellar. Anyone who enters this code sees and edits the same bottles.
          </Text>
          <Text variant="displaySmall" style={styles.code} selectable={true}>
            {afficherCode(foyerId)}
          </Text>
          <Button icon="share-variant" mode="contained" onPress={handleShare} style={styles.buttonStyle}>
            Share Invite Code
          </Button>
          <Divider style={styles.divider} />
          <Text variant="bodyLarge" style={styles.paragraph}>
            {STATUS_TEXT[statut.etat]}
            {statut.etat === "actif" && statut.dernierEchange
              ? ` · last exchange at ${new Date(statut.dernierEchange).toLocaleTimeString()}`
              : ""}
          </Text>
          {statut.etat === "erreur" && !!statut.message && (
            <HelperText type="error">{statut.message}</HelperText>
          )}
          <Button
            icon="link-off"
            mode="outlined"
            onPress={showLeaveModal}
            style={styles.buttonStyle}
            disabled={busy}
          >
            Leave Family Cellar
          </Button>
        </>
      ) : (
        <>
          <Text variant="bodyLarge" style={styles.paragraph}>
            Share one cellar between the phones of the family. Each phone keeps its own copy, so it
            works without signal; changes are exchanged whenever a connection is available.
          </Text>
          <Button
            icon="plus"
            mode="contained"
            onPress={handleCreate}
            style={styles.buttonStyle}
            disabled={busy}
          >
            Create a Family Cellar
          </Button>
          <Divider style={styles.divider} />
          <Text variant="bodyLarge" style={styles.paragraph}>
            Or join one that someone already created. The bottles on this phone are added to it.
          </Text>
          <TextInput
            label="Invite code"
            value={code}
            onChangeText={(saisie) => {
              setCode(saisie);
              setError(""); // le message du code précédent ne vaut plus pour celui-ci
            }}
            mode="outlined"
            autoCapitalize="characters"
            autoCorrect={false}
            style={styles.textInput}
          />
          <Button
            icon="account-multiple-plus"
            mode="outlined"
            onPress={handleJoin}
            style={styles.buttonStyle}
            disabled={busy || !code.trim()}
          >
            Join
          </Button>
        </>
      )}
      {busy && <ActivityIndicator style={styles.paragraph} />}
      {!!error && <HelperText type="error">{error}</HelperText>}
      <View style={styles.footer} />
      <ConfirmationDialog
        isVisible={isLeaveVisible}
        onOkPress={handleLeave}
        hideDialog={hideLeaveModal}
        text="Are you sure you want to stop sharing? The bottles stay on this phone, but changes will no longer be exchanged with the family cellar."
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 10,
  },
  paragraph: {
    marginVertical: 10,
  },
  code: {
    marginVertical: 10,
    textAlign: "center",
    color: theme.colors.primary,
    letterSpacing: 2,
  },
  textInput: {
    marginBottom: 10,
  },
  buttonStyle: {
    margin: 10,
  },
  divider: {
    marginVertical: 10,
  },
  footer: {
    height: 80,
  },
});

export default FamilySync;
