import React, { useEffect, useState } from "react";
import { StyleSheet } from "react-native";
import DropDownPicker from "react-native-dropdown-picker";
import { Button, Dialog, Portal, TextInput } from "react-native-paper";
import { useDispatch, useSelector } from "react-redux";

import { ConfirmationDialog } from "~/Components/ConfirmationDialog";
import { NOOP } from "~/Constants/constants";
import { theme } from "~/Constants/theme";
import { useModalToggler } from "../Utils/useModalToggler";

import { createCave, deleteCave, nouvelId, setSelectedCave, updateCave } from "../Reducers/cellierActions";
import { DEFAULT_CAVE_ID } from "../Reducers/cellierReducer";
import { cavesSelector, selectedCaveIdSelector } from "../Utils/selectors";

const ALL_CELLARS = "all";
const CREATE_NEW_CELLAR = "new";

interface Props {
  isVisible: boolean;
  hideModal?: () => void;
}

/**
 * Choisir le cellier affiché, en créer un, le renommer ou le supprimer.
 * Même fonctionnement que ProfileSelectorModal côté cocktails.
 */
export const CellarSelectorModal = ({ isVisible, hideModal = NOOP }: Props) => {
  const dispatch = useDispatch();
  const caves = useSelector(cavesSelector);
  const currentCaveId = useSelector(selectedCaveIdSelector);
  const [selectedId, setSelectedId] = useState<string>(currentCaveId ?? ALL_CELLARS);
  const [name, setName] = useState("");
  const [showDropDown, setShowDropDown] = useState(false);
  const [isDeleteVisible, hideDeleteModal, showDeleteModal] = useModalToggler();

  const selectedCave = caves.find((c) => c.id === selectedId);
  const items = [
    { label: "All cellars", value: ALL_CELLARS },
    ...caves.map((c) => ({ label: c.nom, value: c.id })),
    { label: "Create new cellar", value: CREATE_NEW_CELLAR },
  ];

  useEffect(() => {
    if (isVisible) setSelectedId(currentCaveId ?? ALL_CELLARS);
  }, [isVisible, currentCaveId]);

  useEffect(() => {
    setName(selectedId === CREATE_NEW_CELLAR ? "New Cellar" : (selectedCave?.nom ?? ""));
  }, [selectedId, selectedCave?.nom]);

  const handleOk = () => {
    if (selectedId === CREATE_NEW_CELLAR) {
      const id = nouvelId();
      dispatch(createCave({ id, nom: name.trim() || "New Cellar" }));
      dispatch(setSelectedCave({ id }));
    } else if (selectedCave) {
      if (name.trim() && name.trim() !== selectedCave.nom) {
        dispatch(updateCave({ id: selectedCave.id, nom: name.trim() }));
      }
      dispatch(setSelectedCave({ id: selectedCave.id }));
    } else {
      dispatch(setSelectedCave({ id: null }));
    }
    hideModal();
  };

  const handleDelete = () => {
    dispatch(deleteCave({ id: selectedId }));
    hideModal();
  };

  return (
    <Portal>
      <Dialog visible={isVisible} onDismiss={hideModal}>
        <Dialog.Content>
          <DropDownPicker
            open={showDropDown}
            value={selectedId}
            items={items}
            setOpen={setShowDropDown}
            setValue={setSelectedId}
            placeholder="Cellar"
            listMode="MODAL"
          />
          <TextInput
            label="Edit Cellar Name"
            value={name}
            onChangeText={setName}
            mode="outlined"
            style={styles.text}
            disabled={selectedId === ALL_CELLARS}
          />
        </Dialog.Content>
        <Dialog.Actions>
          <Button mode="contained" onPress={handleOk} style={styles.button}>
            Ok
          </Button>
          <Button mode="contained" onPress={hideModal} style={styles.button}>
            Cancel
          </Button>
          {selectedCave && selectedCave.id !== DEFAULT_CAVE_ID && (
            <Button mode="contained" onPress={showDeleteModal} style={styles.deleteButton}>
              Delete
            </Button>
          )}
        </Dialog.Actions>
      </Dialog>
      <ConfirmationDialog
        isVisible={isDeleteVisible}
        onOkPress={handleDelete}
        hideDialog={hideDeleteModal}
        text="Are you sure you want to delete this cellar? Its bottles will be moved to your first cellar."
      />
    </Portal>
  );
};

const styles = StyleSheet.create({
  text: {
    marginVertical: 5,
  },
  button: {
    marginVertical: 10,
    width: "30%",
  },
  deleteButton: {
    marginVertical: 10,
    width: "30%",
    backgroundColor: theme.colors.error,
  },
});
