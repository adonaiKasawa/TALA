import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Screen, Section, styles } from '../components/ui';
import { request } from '../services/session';
type Summary = {
  enabled: boolean;
  adFree: boolean;
  adFreeUntil: string | null;
  wallet: {
    totalMinor: string;
    availableMinor: string;
    pendingMinor: string;
    reservedMinor: string;
    heldMinor: string;
  };
  operations: {
    id: string;
    reference: string;
    kind: string;
    status: string;
    amountMinor: string;
    netMinor: string;
    commissionMinor: string;
    direction: 'outgoing' | 'incoming';
    createdAt: string;
  }[];
};
const usd = (value: string) =>
  new Intl.NumberFormat('fr-CD', { style: 'currency', currency: 'USD' }).format(
    Number(value) / 100,
  );
const labels: Record<string, string> = {
  created: 'À confirmer',
  requested: 'Retrait réservé',
  dispatching: 'Transmission en cours',
  pending: 'En attente',
  unknown: 'Rapprochement nécessaire',
  review: 'En examen',
  paid: 'Confirmé',
  failed: 'Échoué',
  cancelled: 'Annulé',
  refund_pending: 'Remboursement en cours',
  refunded: 'Remboursé',
};
export function BillingScreen() {
  const [data, setData] = useState<Summary | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setBusy(true);
    try {
      setData((await request('/billing/me')) as Summary);
      setError('');
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <Screen
      title="Paiements et revenus"
      subtitle="Vos droits acquis et vos opérations confirmées."
    >
      {!!error && (
        <Text accessibilityRole="alert" style={styles.text}>
          {error}
        </Text>
      )}
      <Button
        title={busy ? 'Actualisation…' : 'Actualiser'}
        disabled={busy}
        onPress={() => void load()}
        secondary
      />
      {data && (
        <>
          <Section title="Votre abonnement">
            <Text style={styles.text}>
              {data.adFree
                ? 'Accès sans publicité actif'
                : 'Aucun abonnement actif'}
            </Text>
            {data.adFreeUntil && (
              <Text style={styles.small}>
                Jusqu’au{' '}
                {new Date(data.adFreeUntil).toLocaleDateString('fr-CD')}
              </Text>
            )}
            {!data.enabled && (
              <Text style={styles.small}>
                Les paiements ne sont pas encore activés.
              </Text>
            )}
          </Section>
          <Section title="Revenus créateur">
            {[
              ['totalMinor', 'Solde comptable'],
              ['availableMinor', 'Disponible au retrait'],
              ['pendingMinor', 'En maturation'],
              ['reservedMinor', 'Retraits réservés'],
              ['heldMinor', 'En examen'],
            ].map(([key, label]) => (
              <View key={key}>
                <Text style={styles.small}>{label}</Text>
                <Text style={styles.text}>
                  {usd(data.wallet[key as keyof Summary['wallet']])}
                </Text>
              </View>
            ))}
            <Text style={styles.small}>
              Les revenus deviennent disponibles 48 heures après encaissement.
              Une demande de retrait attend ensuite 48 heures supplémentaires.
              Minimum : 200 USD.
            </Text>
          </Section>
          <Section title="Dernières opérations">
            {!data.operations.length && (
              <Text style={styles.text}>Aucune opération.</Text>
            )}
            {data.operations.map(o => (
              <View key={o.id}>
                <Text style={styles.text}>
                  {
                    (
                      {
                        tip: 'Pourboire',
                        video: 'Vidéo exclusive',
                        subscription: 'Abonnement plateforme',
                        withdrawal: 'Retrait',
                      } as Record<string, string>
                    )[o.kind]
                  }{' '}
                  · {usd(o.amountMinor)}
                </Text>
                {o.direction === 'incoming' && (
                  <Text style={styles.small}>
                    Votre part : {usd(o.netMinor)} · Commission TALA :{' '}
                    {usd(o.commissionMinor)} · Brut : {usd(o.amountMinor)}
                  </Text>
                )}
                <Text style={styles.small}>
                  {labels[o.status] || o.status} ·{' '}
                  {new Date(o.createdAt).toLocaleDateString('fr-CD')}
                </Text>
                <Text style={styles.small}>{o.reference}</Text>
              </View>
            ))}
          </Section>
        </>
      )}
    </Screen>
  );
}
