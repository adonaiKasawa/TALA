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

type Destination = { id: string; label: string; icon: IconName; href: string; extra?: boolean; tab?: string };
const destinations: Destination[] = [
  { id: "latest", label: "Découvrir", icon: "home", href: "/" },
  { id: "following", label: "Abonnements", icon: "users", href: "/?mode=following", extra: true },
  { id: "saved", label: "Favoris", icon: "bookmark", href: "/?mode=saved", extra: true },
  { id: "search", label: "Recherche", icon: "search", href: "/recherche" },
  { id: "videos", label: "Créer une vidéo", icon: "plus", href: "/compte?onglet=videos", tab: "videos" },
  { id: "messages", label: "Messages", icon: "messages", href: "/compte?onglet=messages", tab: "messages" },
  { id: "notifications", label: "Notifications", icon: "bell", href: "/compte?onglet=notifications", tab: "notifications", extra: true },
  { id: "creator", label: "Espace créateur", icon: "camera", href: "/compte?onglet=creator", tab: "creator", extra: true },
  { id: "billing", label: "Paiements et revenus", icon: "bookmark", href: "/compte?onglet=billing", tab: "billing", extra: true },
  { id: "profile", label: "Mon profil", icon: "user", href: "/compte", tab: "profile" },
  { id: "history", label: "Historique", icon: "clock", href: "/?panel=history", extra: true },
  { id: "security", label: "Paramètres", icon: "settings", href: "/compte?onglet=security", extra: true, tab: "security" },
];
export function AppNavigation({ active, onTab, footer, feedKind, signedIn = false }: { active?: string; onTab?: (tab: string) => void; footer?: ReactNode; feedKind?: "short" | "long"; signedIn?: boolean }) {
  const { compact, toggle } = useNavigation();
  return <aside className="app-rail tala-navigation">
    <Link className="brand" href="/" aria-label="TALA — Accueil"><Brand /></Link>
    <button className="rail-toggle" title={compact ? "Développer la navigation" : "Réduire la navigation"} aria-label={compact ? "Développer la navigation" : "Réduire la navigation"} aria-expanded={!compact} onClick={toggle}><Icon name="panel" size={20} /></button>
    <nav aria-label={onTab ? "Mon espace" : "Navigation principale"}>
      {destinations.map(destination => {
        const className = (destination.extra ? "rail-extra " : "") + (destination.id === "videos" ? "rail-create" : "");
        const content = <><Icon name={destination.icon} /><span>{destination.label}</span>{destination.id === 'notifications' && <NotificationCount signedIn={signedIn} />}<span className="nav-tooltip" aria-hidden="true">{destination.label}</span></>;
        const props = { className, "aria-label": destination.label, "aria-current": active === destination.id ? "page" as const : undefined };
        const href = feedKind && ["following", "saved"].includes(destination.id) ? `${destination.href}&kind=${feedKind}` : destination.href;
        return onTab && destination.tab ? <button key={destination.id} {...props} onClick={() => onTab(destination.tab!)}>{content}</button> : <Link key={destination.id} {...props} href={href}>{content}</Link>;
      })}
    </nav>
    <footer className="rail-footer"><span className="rail-signature">Chaque regard compte.</span>{footer || <Link href="/compte">Votre espace TALA</Link>}<small>TALA · Des histoires, des liens.</small></footer>
  </aside>;
}

export function ProductShell({ active, children, immersive = false }: { active?: string; children: ReactNode; immersive?: boolean }) {
  const { compact } = useNavigation();
  return <div className={"product-shell" + (compact ? " rail-is-compact" : "") + (immersive ? " product-immersive" : "")}><AppNavigation active={active} />{children}</div>;
}
