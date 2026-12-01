import type {
  OpenAPIObject,
  OperationObject,
  SchemaObject,
} from '@nestjs/swagger';
import { z } from 'zod';
import { purchaseBody, withdrawalQuote } from '../billing/billing.service.js';
const json = (schema: SchemaObject) => ({
  required: true,
  content: { 'application/json': { schema } },
});
const object = (
  properties: Record<string, SchemaObject>,
  required = Object.keys(properties),
): SchemaObject => ({
  type: 'object',
  additionalProperties: false,
  properties,
  required,
});
const text = (maxLength = 200): SchemaObject => ({ type: 'string', maxLength });
const uuid: SchemaObject = { type: 'string', format: 'uuid' };
export function billingPaths(): OpenAPIObject['paths'] {
  const paths: OpenAPIObject['paths'] = {};
  function route(
    path: string,
    method: 'get' | 'post' | 'put',
    summary: string,
    schema?: SchemaObject,
    publicAccess = false,
  ) {
    const op: OperationObject = {
      tags: ['Paiements et revenus'],
      summary,
      security: publicAccess ? [] : [{ Bearer: [] }],
      description:
        'USD ; montants de réponse en cents sous forme de chaînes. Paiements désactivés par défaut. Aucune confirmation financière à partir d’un callback seul.',
      responses: {
        '200': { description: 'État ou consultation' },
        '201': {
          description: 'Demande enregistrée ; ne prouve pas un encaissement',
        },
        '400': { description: 'Champs invalides' },
        '401': { description: 'Connexion requise' },
        '403': {
          description: 'Client, rôle, MFA ou habilitation insuffisants',
        },
        '404': { description: 'Ressource indisponible pour cet acteur' },
        '409': { description: 'Conflit de paramètres, délai, état ou solde' },
        '429': { description: 'Limite de requêtes' },
        '503': { description: 'Paiements désactivés ou service indisponible' },
      },
    };
    if (path.includes('{id}'))
      op.parameters = [
        { name: 'id', in: 'path', required: true, schema: uuid },
      ];
    if (schema) op.requestBody = json(schema);
    paths['/billing' + path] ||= {};
    paths['/billing' + path][method] = op;
  }
  route(
    '/me',
    'get',
    'Soldes, droits, bénéficiaires et 100 dernières opérations',
  );
  route(
    '/videos/{id}',
    'get',
    'Offre exclusive et droit acquis ; visibilité vidéo requise',
  );
  route(
    '/videos/{id}',
    'put',
    'Créateur propriétaire : fixer le prix ou suspendre les ventes',
    object({ amount: text(12), active: { type: 'boolean' } }),
  );
  route(
    '/payments',
    'post',
    'Demander un encaissement Mobile Money sans relance automatique',
    z.toJSONSchema(purchaseBody) as SchemaObject,
  );
  route(
    '/payments/{id}/check',
    'post',
    'Rapprocher une opération du payeur ou du créateur bénéficiaire',
  );
  route(
    '/payments/{id}/dispute',
    'post',
    'Ouvrir une contestation et retenir les revenus concernés',
    object({ reason: { type: 'string', minLength: 10, maxLength: 2000 } }),
  );
  route(
    '/destinations',
    'post',
    'Proposer un bénéficiaire de retrait',
    object({ phone: { type: 'string', pattern: '^243[0-9]{9}$' } }),
  );
  route(
    '/withdrawals/quote',
    'post',
    'Figer les paramètres du retrait ; devis valable 10 minutes',
    z.toJSONSchema(withdrawalQuote) as SchemaObject,
  );
  route(
    '/withdrawals/{id}/request',
    'post',
    'Réserver les fonds avec preuve MFA contextuelle à usage unique',
    object({ proof: text(500) }),
  );
  route(
    '/withdrawals/{id}/cancel',
    'post',
    'Annuler un retrait jamais transmis au fournisseur',
  );
  route('/finance', 'get', 'File financière : admin habilité et MFA récent');
  route(
    '/finance/destinations/{id}/verify',
    'post',
    'Attester une vérification indépendante de propriété et identité',
    object({ evidenceRef: text(200) }),
  );
  route(
    '/finance/withdrawals/{id}/approve',
    'post',
    'Après 48 h, vérifier et transmettre une fois le versement',
  );
  route(
    '/finance/operations/{id}/reconcile',
    'post',
    'Contrôler un ordre connu de FlexPay, sans renvoyer de POST financier',
    object({
      orderNumber: { type: 'string', pattern: '^[a-zA-Z0-9_-]{1,120}$' },
    }),
  );
  route(
    '/finance/cases/{id}/resolve',
    'post',
    'Clore une contestation avec décision motivée ; aucun remboursement initié',
    object({ resolution: text(2000) }),
  );
  route(
    '/flexpay/callback',
    'post',
    'Indication publique non signée ; provoque uniquement une vérification authentifiée',
    undefined,
    true,
  );
  return paths;
}
