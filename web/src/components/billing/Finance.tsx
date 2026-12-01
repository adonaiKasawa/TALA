"use client";
import { useCallback, useEffect, useState } from "react";
import type { Send } from "../types";
import { usd } from "./Billing";
type Queue = {
  destinations: { id: string; maskedPhone: string }[];
  operations: {
    id: string;
    reference: string;
    kind: string;
    status: string;
    amountMinor: string;
    maskedPhone: string;
    executeAfter: string | null;
  }[];
  cases: { id: string; operationId: string; reason: string }[];
};
export function Finance({ send }: { send: Send }) {
  const [data, setData] = useState<Queue | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [review, setReview] = useState("");
  const load = useCallback(
    async () => setData((await send("/api/billing/finance")) as Queue),
    [send],
  );
  useEffect(() => {
    let active = true;
    void send("/api/billing/finance")
      .then((value) => {
        if (active) setData(value as Queue);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [send]);
  async function post(path: string, body: unknown) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await send("/api/billing/finance/" + path, "POST", body);
      setReview("");
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="billing-card">
      <h2>Administration financière</h2>
      <p>
        Habilitation financière et authentification renforcée récente requises.
        L’approbation transmet un véritable ordre de versement lorsque le
        fournisseur est activé.
      </p>
      {error && <p role="alert">{error}</p>}
      <button
        className="quiet"
        disabled={busy}
        onClick={() => void load().catch((e) => setError(e.message))}
      >
        Actualiser la file
      </button>
      {data && (
        <>
          <h3>Bénéficiaires à vérifier</h3>
          {!data.destinations.length && <p>Aucun bénéficiaire en attente.</p>}
          {data.destinations.map((d) => (
            <form
              key={d.id}
              onSubmit={(e) => {
                e.preventDefault();
                const evidenceRef = String(
                  new FormData(e.currentTarget).get("evidence"),
                );
                void post("destinations/" + d.id + "/verify", { evidenceRef });
              }}
            >
              <p>
                {d.maskedPhone} · {d.id}
              </p>
              <label>
                Référence du dossier d’identité et de propriété vérifié
                <input
                  name="evidence"
                  minLength={10}
                  maxLength={200}
                  required
                  disabled={busy}
                />
              </label>
              <button className="quiet" disabled={busy}>
                Attester la vérification indépendante
              </button>
            </form>
          ))}
          <h3>Retraits et rapprochements</h3>
          {!data.operations.length && (
            <p>Aucune opération en attente d’examen.</p>
          )}
          {data.operations.map((o) => (
            <div key={o.id}>
              <p>
                <strong>
                  {o.kind === "withdrawal" ? "Retrait" : "Paiement"} ·{" "}
                  {usd(o.amountMinor)}
                </strong>{" "}
                · {o.maskedPhone}
              </p>
              <p>
                {o.reference} · {o.status}
                {o.executeAfter
                  ? " · Exécutable après le " +
                    new Date(o.executeAfter).toLocaleString("fr-CD")
                  : ""}
              </p>
              {o.status === "requested" ? (
                <>
                  {review !== o.id ? (
                    <button className="quiet" onClick={() => setReview(o.id)}>
                      Examiner ce retrait
                    </button>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void post("withdrawals/" + o.id + "/approve", {});
                      }}
                    >
                      <p>
                        Après vérification du dossier, approuver et transmettre{" "}
                        {usd(o.amountMinor)} vers {o.maskedPhone}.
                      </p>
                      <label>
                        <input type="checkbox" required disabled={busy} />
                        J’ai vérifié le bénéficiaire, le montant et le dossier.
                      </label>
                      <button
                        className="button"
                        disabled={
                          busy ||
                          !o.executeAfter ||
                          new Date(o.executeAfter) > new Date()
                        }
                      >
                        Approuver et verser
                      </button>
                      <button
                        type="button"
                        className="quiet"
                        onClick={() => setReview("")}
                      >
                        Fermer
                      </button>
                    </form>
                  )}
                </>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void post("operations/" + o.id + "/reconcile", {
                      orderNumber: String(
                        new FormData(e.currentTarget).get("order"),
                      ),
                    });
                  }}
                >
                  <label>
                    Numéro d’ordre obtenu auprès de FlexPay
                    <input
                      name="order"
                      maxLength={120}
                      required
                      pattern="[a-zA-Z0-9_-]+"
                      disabled={busy}
                    />
                  </label>
                  <button className="quiet" disabled={busy}>
                    Rapprocher par contrôle FlexPay
                  </button>
                </form>
              )}
            </div>
          ))}
          <h3>Contestations</h3>
          {!data.cases.length && <p>Aucune contestation ouverte.</p>}
          {data.cases.map((c) => (
            <form
              key={c.id}
              onSubmit={(e) => {
                e.preventDefault();
                void post("cases/" + c.id + "/resolve", {
                  resolution: String(
                    new FormData(e.currentTarget).get("resolution"),
                  ),
                });
              }}
            >
              <p>{c.reason}</p>
              <small>Opération {c.operationId}</small>
              <label>
                Décision et référence du dossier
                <textarea
                  name="resolution"
                  minLength={10}
                  maxLength={2000}
                  required
                  disabled={busy}
                />
              </label>
              <p>
                La clôture lève la réserve de contestation. Elle ne déclenche
                aucun remboursement fournisseur.
              </p>
              <button className="quiet" disabled={busy}>
                Clore le dossier
              </button>
            </form>
          ))}
        </>
      )}
    </section>
  );
}
