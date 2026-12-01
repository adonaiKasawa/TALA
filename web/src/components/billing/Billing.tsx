"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Finance } from "./Finance";
import type { Send } from "../types";
import "./billing.css";
type Operation = {
  direction?: "outgoing" | "incoming";
  id: string;
  reference: string;
  kind: string;
  status: string;
  amountMinor: string;
  netMinor: string;
  commissionMinor: string;
  customerAmountMinor?: string | null;
  maskedPhone: string;
  createdAt: string;
  executeAfter: string | null;
  availableAt: string | null;
  contextHash: string | null;
};
type Summary = {
  finance: boolean;
  enabled: boolean;
  checkout: boolean;
  payouts: boolean;
  adFree: boolean;
  adFreeUntil: string | null;
  wallet: {
    totalMinor: string;
    availableMinor: string;
    pendingMinor: string;
    reservedMinor: string;
    heldMinor: string;
  };
  operations: Operation[];
  destinations: { id: string; maskedPhone: string; state: string }[];
};
type Offer = {
  amountMinor: string;
  exclusive: boolean;
  active: boolean;
  acquired: boolean;
};
export const usd = (cents: string) =>
  new Intl.NumberFormat("fr-CD", { style: "currency", currency: "USD" }).format(
    Number(cents) / 100,
  );
const status: Record<string, string> = {
  created: "À confirmer",
  requested: "Retrait réservé",
  dispatching: "Transmission en cours",
  pending: "En attente de confirmation",
  unknown: "Rapprochement nécessaire",
  review: "Examen nécessaire",
  paid: "Confirmé",
  failed: "Échoué",
  cancelled: "Annulé",
  refund_pending: "Remboursement en cours",
  refunded: "Remboursé",
};
const kindLabel: Record<string, string> = {
  tip: "Pourboire",
  video: "Vidéo exclusive",
  subscription: "Abonnement plateforme",
  withdrawal: "Retrait",
};
export function Billing({
  send,
  videoId,
  creatorId,
}: {
  send: Send;
  videoId?: string;
  creatorId?: string;
}) {
  const [data, setData] = useState<Summary | null>(null),
    [offer, setOffer] = useState<Offer | null>(null);
  const [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  const [phone, setPhone] = useState(""),
    [destinationPhone, setDestinationPhone] = useState(""),
    [tip, setTip] = useState("5.00"),
    [amount, setAmount] = useState("200.00"),
    [destination, setDestination] = useState("");
  const [quote, setQuote] = useState<Operation | null>(null),
    [code, setCode] = useState(""),
    [password, setPassword] = useState("");
  const [dispute, setDispute] = useState(""),
    [reason, setReason] = useState("");
  const intent = useRef<{ signature: string; key: string } | null>(null);
  const load = useCallback(async () => {
    setData((await send("/api/billing/me")) as Summary);
    if (videoId)
      setOffer((await send("/api/billing/videos/" + videoId)) as Offer);
  }, [send, videoId]);
  useEffect(() => {
    let active = true;
    void Promise.all([
      send("/api/billing/me"),
      videoId ? send("/api/billing/videos/" + videoId) : Promise.resolve(null),
    ])
      .then(([summary, videoOffer]) => {
        if (active) {
          setData(summary as Summary);
          if (videoOffer) setOffer(videoOffer as Offer);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [send, videoId]);
  async function action(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await work();
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function pay(kind: string) {
    const payload = {
      kind,
      phone,
      ...(kind === "video"
        ? { videoId, amount: (Number(offer?.amountMinor) / 100).toFixed(2) }
        : {}),
      ...(kind === "tip" ? { creatorId, amount: tip } : {}),
    };
    const signature = JSON.stringify(payload);
    if (intent.current?.signature !== signature)
      intent.current = { signature, key: crypto.randomUUID() };
    const row = (await send("/api/billing/payments", "POST", {
      ...payload,
      idempotencyKey: intent.current.key,
    })) as Operation;
    setNotice(status[row.status] || row.status);
    if (["paid", "failed", "cancelled", "refunded"].includes(row.status))
      intent.current = null;
  }
  return (
    <div className="billing-space" aria-busy={busy}>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      {!data ? (
        <p role="status">Ouverture des paiements…</p>
      ) : (
        <>
          {!data.enabled && (
            <p className="notice">
              Les paiements ne sont pas encore activés. Aucun achat ni versement
              ne sera transmis.
            </p>
          )}
          <section className="billing-card">
            <span className="eyebrow">VOTRE EXPÉRIENCE TALA</span>
            <h2>Regarder sans publicité</h2>
            <p className="billing-price">
              5 USD <small>/ mois</small>
            </p>
            <p>
              Abonnement à la plateforme, renouvellement manuel. Les vidéos
              exclusives sont vendues séparément.
            </p>
            {data.adFree ? (
              <p>
                Votre accès sans publicité est actif jusqu’au{" "}
                {new Date(data.adFreeUntil!).toLocaleDateString("fr-CD")}.
              </p>
            ) : (
              <p>Aucun abonnement actif.</p>
            )}
            {data.checkout && (
              <>
                <label>
                  Numéro Mobile Money
                  <input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="243810000000"
                    pattern="243[0-9]{9}"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    disabled={busy}
                  />
                </label>
                <button
                  className="button"
                  disabled={busy || !/^243\d{9}$/.test(phone)}
                  onClick={() => void action(() => pay("subscription"))}
                >
                  {data.adFree
                    ? "Ajouter un mois — 5 USD"
                    : "Souscrire un mois — 5 USD"}
                </button>
                <p className="billing-note">
                  Confirmez la demande sur votre téléphone. Le statut ne devient
                  confirmé qu’après vérification du paiement.
                </p>
              </>
            )}
          </section>
          {videoId && offer && (
            <section className="billing-card">
              <h2>Vidéo exclusive</h2>
              {offer.acquired ? (
                <>
                  <p>Vous pouvez ouvrir cette vidéo.</p>
                  <Link className="button" href={"/regarder/" + videoId}>
                    Regarder
                  </Link>
                </>
              ) : (
                <>
                  <p>
                    Accès à cette vidéo : {usd(offer.amountMinor)}. Commission
                    TALA : 30 % ; part du créateur : 70 %, avant frais éventuels
                    de l’opérateur.
                  </p>
                  <button
                    className="button"
                    disabled={
                      busy ||
                      !data.checkout ||
                      !offer.active ||
                      !/^243\d{9}$/.test(phone)
                    }
                    onClick={() => void action(() => pay("video"))}
                  >
                    Acheter — {usd(offer.amountMinor)}
                  </button>
                </>
              )}
            </section>
          )}
          {creatorId && (
            <section className="billing-card">
              <h2>Soutenir ce créateur</h2>
              <p>Le créateur reçoit 70 % du pourboire, TALA conserve 30 %.</p>
              <label>
                Pourboire en USD
                <input
                  type="number"
                  min="0.01"
                  max="9999999"
                  step="0.01"
                  value={tip}
                  onChange={(e) => setTip(e.target.value)}
                  disabled={busy}
                />
              </label>
              <button
                className="button"
                disabled={busy || !data.checkout || !/^243\d{9}$/.test(phone)}
                onClick={() => void action(() => pay("tip"))}
              >
                Envoyer {tip} USD
              </button>
            </section>
          )}
          <section className="billing-card">
            <h2>Revenus et retraits</h2>
            <dl className="billing-balances">
              {[
                ["totalMinor", "Solde comptable"],
                ["availableMinor", "Disponible au retrait"],
                ["pendingMinor", "En maturation — 48 h"],
                ["reservedMinor", "Retraits réservés"],
                ["heldMinor", "En examen"],
              ].map(([key, label]) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>{usd(data.wallet[key as keyof Summary["wallet"]])}</dd>
                </div>
              ))}
            </dl>
            <p>
              Les revenus sont disponibles 48 heures après encaissement
              confirmé. Une demande de retrait attend ensuite 48 heures
              supplémentaires. Minimum : 200 USD. Une vérification indépendante
              du bénéficiaire et du retrait est requise.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void action(async () => {
                  await send("/api/billing/destinations", "POST", {
                    phone: destinationPhone,
                  });
                  setNotice("Bénéficiaire enregistré pour vérification.");
                });
              }}
            >
              <label>
                Numéro du bénéficiaire
                <input
                  type="tel"
                  value={destinationPhone}
                  onChange={(e) => setDestinationPhone(e.target.value)}
                  pattern="243[0-9]{9}"
                  placeholder="243810000000"
                  required
                  disabled={busy}
                />
              </label>
              <button className="quiet" disabled={busy || !data.payouts}>
                Ajouter un bénéficiaire
              </button>
            </form>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void action(async () => {
                  setQuote(
                    (await send("/api/billing/withdrawals/quote", "POST", {
                      idempotencyKey: crypto.randomUUID(),
                      amount,
                      destinationId: destination,
                    })) as Operation,
                  );
                });
              }}
            >
              <label>
                Bénéficiaire vérifié
                <select
                  value={destination}
                  onChange={(e) => {
                    setDestination(e.target.value);
                    setQuote(null);
                  }}
                  required
                  disabled={busy}
                >
                  <option value="">Choisir</option>
                  {data.destinations.map((d) => (
                    <option
                      key={d.id}
                      value={d.id}
                      disabled={d.state !== "verified"}
                    >
                      {d.maskedPhone} —{" "}
                      {d.state === "verified"
                        ? "Vérifié"
                        : d.state === "pending"
                          ? "En vérification"
                          : "Indisponible"}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Montant USD
                <input
                  type="number"
                  min="200"
                  step="0.01"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    setQuote(null);
                  }}
                  required
                  disabled={busy}
                />
              </label>
              <button className="button" disabled={busy || !data.payouts}>
                Préparer le retrait
              </button>
            </form>
            {quote && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void action(async () => {
                    const { proof } = (await send(
                      "/api/identity/step-up",
                      "POST",
                      {
                        purpose: "withdrawal",
                        contextHash: quote.contextHash,
                        code,
                        ...(password ? { password } : {}),
                      },
                    )) as { proof: string };
                    await send(
                      "/api/billing/withdrawals/" + quote.id + "/request",
                      "POST",
                      { proof },
                    );
                    setQuote(null);
                    setCode("");
                    setPassword("");
                    setNotice(
                      "Retrait réservé. Exécution possible après 48 heures et approbation.",
                    );
                  });
                }}
              >
                <h3>
                  Confirmer {usd(quote.amountMinor)} vers {quote.maskedPhone}
                </h3>
                <label>
                  Code de votre application d’authentification
                  <input
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    required
                    disabled={busy}
                  />
                </label>
                <label>
                  Mot de passe, si votre session le demande
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={busy}
                  />
                </label>
                <button className="button" disabled={busy}>
                  Confirmer la demande de retrait
                </button>
              </form>
            )}
          </section>
          <section className="billing-card">
            <h2>Dernières opérations</h2>
            <button
              className="quiet"
              disabled={busy}
              onClick={() => void action(load)}
            >
              Actualiser
            </button>
            {!data.operations.length ? (
              <p>Aucune opération.</p>
            ) : (
              <ul className="billing-operations">
                {data.operations.map((o) => (
                  <li key={o.id}>
                    <div>
                      <strong>{kindLabel[o.kind]}</strong>
                      <p>
                        {o.direction === "incoming" && "Montant brut : "}
                        {usd(o.amountMinor)} · {status[o.status] || o.status}
                      </p>
                      {o.direction === "incoming" && (
                        <p>
                          Votre part : {usd(o.netMinor)} · Commission TALA :{" "}
                          {usd(o.commissionMinor)}
                        </p>
                      )}
                      {o.customerAmountMinor && (
                        <p>
                          Montant déclaré par l’opérateur :{" "}
                          {usd(o.customerAmountMinor)}. Les frais opérateur
                          éventuels sont distincts de la commission TALA.
                        </p>
                      )}
                      <small>
                        {new Date(o.createdAt).toLocaleString("fr-CD")} ·{" "}
                        {o.reference}
                      </small>
                      {o.availableAt && (
                        <p>
                          Revenu disponible à partir du{" "}
                          {new Date(o.availableAt).toLocaleString("fr-CD")}
                        </p>
                      )}
                      {o.executeAfter && (
                        <p>
                          Exécution possible à partir du{" "}
                          {new Date(o.executeAfter).toLocaleString("fr-CD")}
                        </p>
                      )}
                    </div>
                    <div className="billing-actions">
                      {[
                        "pending",
                        "unknown",
                        "dispatching",
                        "paid",
                        "refund_pending",
                        "review",
                      ].includes(o.status) && (
                        <button
                          className="quiet"
                          disabled={busy}
                          onClick={() =>
                            void action(async () => {
                              await send(
                                "/api/billing/payments/" + o.id + "/check",
                                "POST",
                                {},
                              );
                            })
                          }
                        >
                          Vérifier
                        </button>
                      )}
                      {o.kind === "withdrawal" &&
                        ["created", "requested"].includes(o.status) && (
                          <button
                            className="quiet"
                            disabled={busy}
                            onClick={() =>
                              void action(async () => {
                                await send(
                                  "/api/billing/withdrawals/" +
                                    o.id +
                                    "/cancel",
                                  "POST",
                                  {},
                                );
                              })
                            }
                          >
                            Annuler la demande
                          </button>
                        )}
                      {o.direction !== "incoming" &&
                        o.kind !== "withdrawal" &&
                        ["paid", "refund_pending"].includes(o.status) && (
                          <button
                            className="quiet"
                            onClick={() => setDispute(o.id)}
                          >
                            Signaler un problème
                          </button>
                        )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {dispute && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void action(async () => {
                    await send(
                      "/api/billing/payments/" + dispute + "/dispute",
                      "POST",
                      { reason },
                    );
                    setDispute("");
                    setReason("");
                    setNotice(
                      "Votre contestation a été enregistrée pour examen.",
                    );
                  });
                }}
              >
                <label>
                  Décrivez le problème
                  <textarea
                    minLength={10}
                    maxLength={2000}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    required
                    disabled={busy}
                  />
                </label>
                <button className="button" disabled={busy}>
                  Envoyer la contestation
                </button>
                <button
                  type="button"
                  className="quiet"
                  onClick={() => setDispute("")}
                >
                  Fermer
                </button>
              </form>
            )}
          </section>
          {data.finance && <Finance send={send} />}
        </>
      )}
    </div>
  );
}
