"use client";
import { useEffect, useState } from "react";
import type { Send } from "../types";
export function ExclusiveOffer({
  videoId,
  send,
}: {
  videoId: string;
  send: Send;
}) {
  const [amount, setAmount] = useState("5.00"),
    [active, setActive] = useState(true),
    [enabled, setEnabled] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  useEffect(() => {
    let alive = true;
    void Promise.all([
      send("/api/billing/me"),
      send("/api/billing/videos/" + videoId),
    ])
      .then(([summary, offer]) => {
        if (!alive) return;
        setEnabled((summary as { enabled: boolean }).enabled);
        const o = offer as { amountMinor: string | null; active: boolean };
        if (o.amountMinor) {
          setAmount((Number(o.amountMinor) / 100).toFixed(2));
          setActive(o.active);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [videoId, send]);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setMessage("");
        try {
          await send("/api/billing/videos/" + videoId, "PUT", {
            amount,
            active,
          });
          setMessage("Offre exclusive enregistrée.");
        } catch (failure) {
          setMessage((failure as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h3>Vendre cette vidéo exclusive</h3>
      <p>
        Vous fixez le prix en USD. TALA conserve 30 % ; vous recevez 70 %.
        Suspendre la vente conserve la protection de la vidéo et les accès déjà
        achetés.
      </p>
      {!enabled && (
        <p>La vente sera disponible après activation des paiements.</p>
      )}
      <label>
        Prix USD
        <input
          type="number"
          min="0.01"
          step="0.01"
          max="9999999"
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          disabled={!enabled || busy}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={active}
          onChange={(e) => setActive(e.target.checked)}
          disabled={!enabled || busy}
        />
        Autoriser les nouveaux achats
      </label>
      <button className="button" disabled={!enabled || busy}>
        Enregistrer l’offre exclusive
      </button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
