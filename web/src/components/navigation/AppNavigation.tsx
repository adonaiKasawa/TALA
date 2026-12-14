"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Brand } from "../Brand";
import { Icon, type IconName } from "../Icon";
import { RestoreVideoContext } from "./VideoNavigation";
import { NotificationCount } from '../notifications/NotificationCount';
import '../notifications/notifications.css';

type NavigationState = { compact: boolean; toggle: () => void };
const NavigationContext = createContext<NavigationState>({ compact: false, toggle: () => {} });
export function NavigationProvider({ children }: { children: ReactNode }) {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      try { setCompact(localStorage.getItem("tala:navigation") === "compact"); } catch {}
    }, 0);
    return () => clearTimeout(timer);
  }, []);
  function toggle() {
    const next = !compact;
    setCompact(next);
    try { localStorage.setItem("tala:navigation", next ? "compact" : "expanded"); } catch {}
  }
  return <NavigationContext value={{ compact, toggle }}><RestoreVideoContext />{children}</NavigationContext>;
}
export const useNavigation = () => useContext(NavigationContext);

type Destination = { id: string; label: string; icon: IconName; href: string; tab?: string };
const destinations: Destination[] = [
  { id: "home", label: "Accueil", icon: "home", href: "/" },
  { id: "explore", label: "Explorer", icon: "search", href: "/recherche" },
  { id: "videos", label: "Créer", icon: "plus", href: "/compte?onglet=videos", tab: "videos" },
  { id: "inbox", label: "Réception", icon: "messages", href: "/compte?onglet=inbox", tab: "inbox" },
  { id: "profile", label: "Profil", icon: "user", href: "/compte", tab: "profile" },
];
function selectedDestination(active?: string) {
  if (["messages", "notifications", "inbox"].includes(active || "")) return "inbox";
  if (["profile", "creator", "billing", "security"].includes(active || "")) return "profile";
  if (["search", "explore"].includes(active || "")) return "explore";
  if (active === "videos") return "videos";
  return "home";
}
export function AppNavigation({ active, onTab, footer, signedIn }: { active?: string; onTab?: (tab: string) => void; footer?: ReactNode; feedKind?: "short" | "long"; signedIn?: boolean }) {
  const { compact, toggle } = useNavigation();
  const selected = selectedDestination(active);
  const [sessionSignedIn, setSessionSignedIn] = useState(false);
  useEffect(() => {
    if (signedIn !== undefined) return;
    let alive = true;
    fetch('/api/session', { cache: 'no-store' }).then(async response => {
      if (!response.ok) return;
      const session = await response.json();
      if (alive) setSessionSignedIn(!!session.profile);
    }).catch(() => {});
    return () => { alive = false; };
  }, [signedIn]);
  return <aside className="app-rail tala-navigation">
    <Link className="brand" href="/" aria-label="TALA — Accueil"><Brand /></Link>
    <button className="rail-toggle" title={compact ? "Développer la navigation" : "Réduire la navigation"} aria-label={compact ? "Développer la navigation" : "Réduire la navigation"} aria-expanded={!compact} onClick={toggle}><Icon name="panel" size={20}/></button>
    <nav aria-label="Navigation principale">
      {destinations.map(destination => {
        const content = <><Icon name={destination.icon}/><span className="nav-label">{destination.label}</span>{destination.id === "inbox" && <NotificationCount signedIn={signedIn ?? sessionSignedIn}/>}<span className="nav-tooltip" aria-hidden="true">{destination.label}</span></>;
        const props = { className: destination.id === "videos" ? "rail-create" : "", "aria-label": destination.label, "aria-current": selected === destination.id ? "page" as const : undefined };
        return onTab && destination.tab ? <button key={destination.id} {...props} onClick={() => onTab(destination.tab!)}>{content}</button> : <Link key={destination.id} {...props} href={destination.href}>{content}</Link>;
      })}
    </nav>
    <footer className="rail-footer">{footer || <Link href="/compte">Votre espace</Link>}</footer>
  </aside>;
}

export function ProductShell({ active, children, immersive = false }: { active?: string; children: ReactNode; immersive?: boolean }) {
  const { compact } = useNavigation();
  return <div className={"product-shell" + (compact ? " rail-is-compact" : "") + (immersive ? " product-immersive" : "")}><AppNavigation active={active} />{children}</div>;
}
