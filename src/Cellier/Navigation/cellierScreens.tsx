import React from "react";

import BottleDetails from "../Screens/BottleDetails";
import BottleEdit from "../Screens/BottleEdit";
import CellarLayoutEdit from "../Screens/CellarLayoutEdit";
import FamilySync from "../Screens/FamilySync";
import WineAdd from "../Screens/WineAdd";

/**
 * Les écrans du cellier poussés sur la pile principale (l'onglet lui-même est
 * déclaré dans tabs.js). Regroupés ici pour que stack.js, qui suit l'amont, ne
 * porte qu'une ligne propre au cellier.
 */
export const cellierScreens = (StackNavigator: any) => [
  <StackNavigator.Screen key="WineAdd" name="WineAdd" component={WineAdd} options={{ title: "Add Wine" }} />,
  <StackNavigator.Screen
    key="BottleDetails"
    name="BottleDetails"
    component={BottleDetails}
    options={{ title: "Bottle Details" }}
  />,
  <StackNavigator.Screen
    key="BottleEdit"
    name="BottleEdit"
    component={BottleEdit}
    options={{ title: "Edit Bottle" }}
  />,
  <StackNavigator.Screen
    key="CellarLayoutEdit"
    name="CellarLayoutEdit"
    component={CellarLayoutEdit}
    options={{ title: "Cellar Layout" }}
  />,
  <StackNavigator.Screen
    key="FamilySync"
    name="FamilySync"
    component={FamilySync}
    options={{ title: "Family Sync" }}
  />,
];
