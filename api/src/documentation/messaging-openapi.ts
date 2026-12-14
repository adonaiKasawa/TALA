import type { OpenAPIObject, OperationObject } from '@nestjs/swagger';
export function messagingPaths(): OpenAPIObject['paths'] {
  const op = (summary: string, id = false): OperationObject => ({
    summary,
    tags: ['Messagerie privée'],
    security: [{ Bearer: [] }],
    ...(id
      ? {
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: { type: 'string', format: 'uuid' },
            },
          ],
        }
      : {}),
    responses: {
      '200': {
        description:
          'Opération réussie. Les vidéos sont revalidées selon les droits actuels du participant.',
      },
      '201': {
        description:
          'Conversation ou message créé ; retries dédupliqués par thread/sender/clientId.',
      },
      '400': { description: 'Paramètres invalides' },
      '401': { description: 'Session et profil requis' },
      '403': { description: 'Destinataire requis ou demande non acceptée' },
      '404': { description: 'Conversation ou contenu inaccessible' },
      '409': {
        description:
          'Décision contradictoire ou identifiant de message réutilisé avec un autre contenu',
      },
      '429': { description: 'Limite d’envoi atteinte' },
    },
  });
  const body = (schema: object) => ({
    required: true,
    content: { 'application/json': { schema } },
  });
  return {
    '/me/conversations': {
      get: {
        ...op('Mes conversations et demandes, cent résultats maximum'),
        parameters: [
          {
            name: 'q',
            in: 'query',
            schema: { type: 'string', maxLength: 100 },
            description:
              'Nom du correspondant ou texte d’un message appartenant à une conversation autorisée.',
          },
          {
            name: 'unreadOnly',
            in: 'query',
            schema: { type: 'string', enum: ['true', 'false'] },
          },
        ],
        description:
          'status accepted/pending ; incomingRequest distingue les demandes entrantes. Les refus, blocages/restrictions et demandes entrantes vides sont exclus.',
      },
      post: {
        ...op('Ouvrir une conversation ou retrouver la paire existante'),
        description:
          'Les conversations existantes restent acceptées. Une nouvelle paire nécessite une acceptation, sauf si le destinataire suit déjà l’émetteur. Un seul premier message est autorisé avant décision.',
        requestBody: body({
          type: 'object',
          additionalProperties: false,
          required: ['username'],
          properties: {
            username: {
              type: 'string',
              pattern: '^[a-zA-Z0-9_][a-zA-Z0-9_.]{1,28}[a-zA-Z0-9_]$',
            },
          },
        }),
      },
    },
    '/conversations/{id}/messages': {
      get: {
        ...op(
          'Lire les messages, les droits de réponse et les vidéos disponibles',
          true,
        ),
        parameters: [
          ...op('', true).parameters!,
          {
            name: 'before',
            in: 'query',
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        description:
          'Cinquante messages par page. Une vidéo devenue privée, supprimée ou bloquée est remplacée par available:false sans titre ni identifiant.',
      },
      post: {
        ...op(
          'Envoyer un texte ou une vidéo avec une clé de retry stable',
          true,
        ),
        requestBody: body({
          type: 'object',
          additionalProperties: false,
          required: ['clientId'],
          anyOf: [
            { required: ['videoId'] },
            { required: ['text'], properties: { text: { minLength: 1 } } },
          ],
          properties: {
            clientId: { type: 'string', format: 'uuid' },
            text: { type: 'string', maxLength: 2000 },
            videoId: { type: 'string', format: 'uuid' },
          },
        }),
      },
    },
    '/conversations/{id}/request': {
      put: {
        ...op('Accepter ou refuser une demande, destinataire uniquement', true),
        requestBody: body({
          type: 'object',
          additionalProperties: false,
          required: ['accept'],
          properties: { accept: { type: 'boolean' } },
        }),
      },
    },
    '/conversations/{id}/read': {
      put: {
        ...op('Marquer les messages reçus comme lus', true),
        description:
          'Une demande encore en attente retourne read:false, sans acquitter ses messages.',
      },
    },
  };
}
