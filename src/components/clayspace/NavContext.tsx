"use client";
import { createContext, useContext } from "react";
import { nav, NavItem } from "./navData";

// The nav the rail and mega menu render. src/app/layout.tsx provides the
// resolved one (published snapshot over navData); without a provider it is
// navData itself.
const NavContext = createContext<NavItem[]>(nav);

export const NavProvider = ({ nav: value, children }: { nav: NavItem[]; children: React.ReactNode }) => (
    <NavContext.Provider value={value}>{children}</NavContext.Provider>
);

export const useNav = () => useContext(NavContext);
