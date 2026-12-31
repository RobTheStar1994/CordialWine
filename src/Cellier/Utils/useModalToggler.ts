import { useModalToggler as useModalTogglerJs } from "~/Hooks/useModalToggler";

/** Le hook de Cordial, typé en tuple : TypeScript infère sinon un tableau d'unions. */
export const useModalToggler = useModalTogglerJs as () => [boolean, () => void, () => void];
