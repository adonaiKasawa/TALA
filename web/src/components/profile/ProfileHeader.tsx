"use client";
import Image from "next/image";
import { useRef, useState, type ReactNode } from "react";
import { Icon } from "../Icon";
import { Dialog } from "../ui/Dialog";
type Profile = {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio?: string;
  category?: string;
  location?: string;
  links?: { label: string; url: string }[];
  isPrivate: boolean;
  verified?: boolean;
};
export function ProfileHeader({
  profile,
  counts,
  owner = false,
  settings,
  connections,
  children,
}: {
  profile: Profile;
  counts: {
    videos: number | null;
    followers: number | null;
    following: number | null;
  };
  owner?: boolean;
  settings?: () => void;
  connections: (kind: "followers" | "following") => void;
  children?: ReactNode;
}) {
  const [notice, setNotice] = useState(""),
    [copy, setCopy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const url = () =>
    new URL(
      "/profil/" + encodeURIComponent(profile.username),
      window.location.origin,
    ).href;
  async function share() {
    setNotice("");
    try {
      if (navigator.share)
        await navigator.share({
          title: profile.displayName + " sur TALA",
          url: url(),
        });
      else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url());
        setNotice("Lien du profil copié.");
      } else setCopy(true);
    } catch (failure) {
      if (!(failure instanceof Error && failure.name === "AbortError"))
        setCopy(true);
    }
  }
  const number = (value: number | null) =>
    value === null
      ? "—"
      : value.toLocaleString("fr-FR", {
          notation: value >= 100000 ? "compact" : "standard",
          maximumFractionDigits: 1,
        });
  return (
    <header className="tala-profile-header">
      <div className="tala-profile-top">
        <div className="tala-profile-handle">
          <span>@{profile.username}</span>
          {profile.verified && (
            <span className="tala-profile-verified" aria-label="Compte vérifié">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m9 3 3 1 3-1 2 3 3 1v4l1 3-3 2-1 3h-4l-3 1-2-3-3-1v-4L3 9l3-2 1-3Z" />
                <path d="m8 12 3 3 5-6" />
              </svg>
            </span>
          )}
        </div>
        <div className="tala-profile-tools">
          <button
            type="button"
            onClick={() => void share()}
            aria-label="Partager le profil"
          >
            <Icon name="share" size={20} />
          </button>
          {settings && (
            <button
              type="button"
              onClick={settings}
              aria-label="Paramètres du compte"
            >
              <Icon name="settings" size={20} />
            </button>
          )}
        </div>
      </div>
      <div className="tala-profile-summary">
        <div className="tala-profile-avatar">
          {profile.avatarUrl ? (
            <Image
              src={profile.avatarUrl}
              alt={
                owner
                  ? "Votre photo de profil"
                  : "Photo de " + profile.displayName
              }
              unoptimized
              width={96}
              height={96}
            />
          ) : (
            <span aria-label="Profil sans photo">
              {profile.displayName.trim().slice(0, 1).toUpperCase()}
            </span>
          )}
        </div>
        <dl className="tala-profile-counts">
          <div>
            <dt>Publications</dt>
            <dd>{number(counts.videos)}</dd>
          </div>
          {(
            [
              ["followers", "Abonnés"],
              ["following", "Abonnements"],
            ] as const
          ).map(([kind, label]) => (
            <div key={kind}>
              <dt>{label}</dt>
              <dd>
                {counts[kind] === null ? (
                  <span>—</span>
                ) : (
                  <button
                    type="button"
                    aria-label={"Voir les " + label.toLowerCase()}
                    onClick={() => connections(kind)}
                  >
                    {number(counts[kind])}
                  </button>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="tala-profile-bio">
        <h2>{profile.displayName}</h2>
        {profile.category && (
          <p className="tala-profile-category">{profile.category}</p>
        )}
        {profile.isPrivate && (
          <span className="tala-profile-private">
            {owner ? "Votre profil est privé" : "Compte privé"}
          </span>
        )}
        {profile.bio && <p>{profile.bio}</p>}
        {profile.location && (
          <p className="tala-profile-location">{profile.location}</p>
        )}
        {!!profile.links?.length && (
          <ul className="tala-profile-links">
            {profile.links.map((link) => (
              <li key={link.url}>
                <a href={link.url} target="_blank" rel="noopener noreferrer">
                  {link.label || new URL(link.url).hostname}
                  <Icon name="chevron" size={14} />
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
      {children && <div className="tala-profile-actions">{children}</div>}
      {notice && (
        <p className="tala-profile-note" role="status">
          {notice}
        </p>
      )}
      {copy && (
        <Dialog title="Partager ce profil" close={() => setCopy(false)}>
          <p>Copiez ce lien pour partager le profil.</p>
          <label className="tala-profile-copy">
            Lien du profil
            <input
              ref={input}
              value={url()}
              readOnly
              onFocus={(event) => event.target.select()}
            />
          </label>
          <button
            className="button secondary"
            onClick={() => input.current?.select()}
          >
            Sélectionner le lien
          </button>
        </Dialog>
      )}
    </header>
  );
}
