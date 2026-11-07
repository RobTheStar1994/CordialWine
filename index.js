// Point d'entrée local. Remplace `expo/AppEntry.js`, dont le `import App from
// '../../App'` est résolu depuis le *realpath* de node_modules — une jonction NTFS
// vers C:\dev\CordialWine\node_modules sur ce poste, ce qui faisait chercher App
// dans C:\dev\CordialWine\ au lieu du dépôt. C'est aussi la convention Expo
// depuis le SDK 50.
import { registerRootComponent } from "expo";

import App from "./App";

registerRootComponent(App);
