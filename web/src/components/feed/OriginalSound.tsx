"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { community } from "./api";

type Sound = { label: string; creator: { username: string; displayName: string }; source: { id: string; title: string } };

export function OriginalSound({ id }: { id: string }) {
  const [sound, setSound] = useState<Sound>();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    community<Sound>(`/videos/${encodeURIComponent(id)}/original-sound`)
      .then((value) => { if (active) setSound(value); })
      .catch((failure) => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [id]);
  return <section className="panel">
    <h1>{sound?.label || "Son original"}</h1>
    {error ? <p role="alert">{error}</p> : !sound ? <p role="status">Chargement du son…</p> : <>
      <p>Par <Link href={"/profil/" + sound.creator.username}>{sound.creator.displayName} · @{sound.creator.username}</Link></p>
      <h2>Vidéo source</h2>
      <Link href={"/regarder/" + sound.source.id}>{sound.source.title}</Link>
    </>}
  </section>;
}
