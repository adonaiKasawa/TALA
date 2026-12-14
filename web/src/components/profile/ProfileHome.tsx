"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ProfileForm } from "../ProfileForm";
import { Icon } from "../Icon";
import type { Profile, Send } from "../types";
import { ProfileHeader } from "./ProfileHeader";
import { ProfileConnections } from "./ProfileConnections";
import { ProfileFollowRequests } from "./ProfileFollowRequests";
import { ProfileStories } from "./ProfileStories";
import { OwnerPublications } from "./OwnerPublications";
import { useProfileOverview } from "./useProfileOverview";
import type { ProfileLibrary } from "./contracts";
import "./profile.css";
export function ProfileHome({
  profile,
  send,
  reload,
  account,
  csrf,
}: {
  profile: Profile | null;
  send: Send;
  reload: () => Promise<void>;
  account: () => void;
  csrf: string;
}) {
  const [editing, setEditing] = useState(false),
    [requests, setRequests] = useState(false),
    [connections, setConnections] = useState<"followers" | "following" | null>(
      null,
    ),
    [stats, setStats] = useState<ProfileLibrary["stats"] | null>(null);
  const { overview, error, refresh, retry } = useProfileOverview(
    profile?.username || "",
    send,
  );
  useEffect(() => {
    const timer = setTimeout(() => {
      if (new URL(window.location.href).searchParams.get("modifier") === "1")
        setEditing(true);
    }, 0);
    return () => clearTimeout(timer);
  }, []);
  function closeEdit() {
    setEditing(false);
    const url = new URL(window.location.href);
    url.searchParams.delete("modifier");
    window.history.replaceState(null, "", url.pathname + url.search);
  }
  if (!profile || editing)
    return (
      <section className="tala-profile tala-profile-edit">
        {profile && (
          <button
            type="button"
            className="quiet tala-profile-back"
            onClick={closeEdit}
          >
            <Icon name="chevron" size={18} />
            Mon profil
          </button>
        )}
        <ProfileForm
          profile={profile}
          send={send}
          onSaved={async () => {
            await reload();
            closeEdit();
          }}
        />
      </section>
    );
  const counts = overview?.counts || {
    videos: stats?.videos ?? null,
    followers: stats?.followers ?? null,
    following: stats?.following ?? null,
  };
  return (
    <section className="tala-profile" aria-label="Mon profil">
      <ProfileHeader
        profile={{ ...profile, verified: overview?.profile.verified }}
        counts={counts}
        owner
        settings={account}
        connections={setConnections}
      >
        <button className="button secondary" onClick={() => setEditing(true)}>
          Modifier le profil
        </button>
        <Link
          className="button secondary"
          href={"/profil/" + encodeURIComponent(profile.username)}
        >
          Voir mon profil public
        </Link>
      </ProfileHeader>
      <ProfileStories key={profile.username} username={profile.username} csrf={csrf} />
      <nav
        className="tala-profile-owner-tools"
        aria-label="Outils de mon profil"
      >
        <Link href="/compte?onglet=creator">
          <Icon name="camera" size={19} />
          <span>Creator Studio</span>
          <Icon name="chevron" size={16} />
        </Link>
        <Link href="/compte?onglet=billing">
          <Icon name="bookmark" size={19} />
          <span>Revenus</span>
          <Icon name="chevron" size={16} />
        </Link>
        <Link href="/compte?onglet=videos">
          <Icon name="image" size={19} />
          <span>Brouillons et imports</span>
          <Icon name="chevron" size={16} />
        </Link>
      </nav>
      {profile.isPrivate && (
        <button
          className="quiet tala-profile-requests-link"
          onClick={() => setRequests(true)}
        >
          Gérer les demandes d’abonnement
        </button>
      )}
      {error && (
        <div className="notice error" role="alert">
          <p>{error}</p>
          <button className="quiet" onClick={retry}>
            Actualiser le profil
          </button>
        </div>
      )}
      <OwnerPublications
        send={send}
        overview={overview}
        refresh={refresh}
        statsChanged={setStats}
      />
      {connections && (
        <ProfileConnections
          username={profile.username}
          kind={connections}
          send={send}
          owner
          changed={refresh}
          close={() => setConnections(null)}
        />
      )}
      {requests && (
        <ProfileFollowRequests
          send={send}
          close={() => setRequests(false)}
          changed={refresh}
        />
      )}
    </section>
  );
}
