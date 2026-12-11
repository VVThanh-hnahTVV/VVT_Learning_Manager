import { createContext, useContext } from "react";

// { config, toast(msg), navigate(route), mode, toggleTheme() }
export const AppContext = createContext(null);

export function useApp() {
  return useContext(AppContext);
}
