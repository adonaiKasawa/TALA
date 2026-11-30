"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

type Challenge = { id: string; title: string; description: string };

function useChallenges() {
  const [items, setItems] = useState<Challenge[]>([]);
  const [status, setStatus] = useState("Chargement des défis…");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/community/discover/challenges", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Défis indisponibles.");
        const challenges: Challenge[] = await response.json();
        setItems(challenges);
        setStatus(challenges.length ? "" : "Aucun défi actif pour le moment.");
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("Les défis sont momentanément indisponibles.");
      });
    return () => controller.abort();
  }, []);
  return { items, status };
}

export function ChallengePicker({ value, change, disabled }: { value: string; change: (id: string) => void; disabled: boolean }) {
  const { items, status } = useChallenges();
  return <label>Défi communautaire
    <select value={value} onChange={(event) => change(event.target.value)} disabled={disabled || items.length === 0}>
      <option value="">Aucun défi</option>
      {items.map((challenge) => <option key={challenge.id} value={challenge.id}>{challenge.title}</option>)}
    </select>
    {status && <small role="status">{status}</small>}
  </label>;
}

export function ActiveChallenges() {
  const { items, status } = useChallenges();
  return <section className="panel" aria-label="Défis communautaires">
    <h2>Défis communautaires</h2>
    {status && <p role="status">{status}</p>}
    {items.map((challenge) => <article key={challenge.id}>
      <h3><Link href={`/?challenge=${challenge.id}`}>{challenge.title}</Link></h3>
      <p>{challenge.description}</p>
    </article>)}
  </section>;
}
