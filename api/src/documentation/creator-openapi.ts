import type { OpenAPIObject, OperationObject } from '@nestjs/swagger';
export function creatorPaths(): OpenAPIObject['paths'] {
  const op = (summary: string): OperationObject => ({
    summary,
    tags: ['Espace créateur'],
    security: [{ Bearer: [] }],
    responses: {
      '200': {
        description:
          'Données personnelles du créateur. Journées UTC, période 7/28/90 jours. Aucun montant financier si le service n’est pas activé.',
      },
      '400': { description: 'Filtres ou curseur invalides' },
      '401': { description: 'Connexion et profil requis' },
      '404': { description: 'Compte indisponible' },
    },
    parameters: [
      {
        name: 'days',
        in: 'query',
        schema: { type: 'string', enum: ['7', '28', '90'], default: '28' },
      },
    ],
  });
  return {
    '/me/creator/comments': {
      get: {
        ...op(
          'Gérer les commentaires sur mes vidéos, vingt résultats par page',
        ),
        description:
          'Inclut les auteurs restreints pour permettre au propriétaire de modérer. Aucun accès aux commentaires d’un autre créateur. La pagination est liée au compte et aux filtres.',
        parameters: [
          {
            name: 'filter',
            in: 'query',
            schema: { type: 'string', enum: ['all', 'pinned', 'restricted'] },
          },
          {
            name: 'videoId',
            in: 'query',
            schema: { type: 'string', format: 'uuid' },
          },
          { name: 'q', in: 'query', schema: { type: 'string', maxLength: 80 } },
          {
            name: 'cursor',
            in: 'query',
            schema: { type: 'string', maxLength: 800 },
          },
        ],
      },
    },
    '/me/creator/comments/{id}': {
      put: {
        ...op('Épingler ou désépingler un commentaire sur ma vidéo'),
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                additionalProperties: false,
                required: ['pinned'],
                properties: { pinned: { type: 'boolean' } },
              },
            },
          },
        },
      },
      delete: {
        ...op('Supprimer un commentaire et ses réponses sur ma vidéo'),
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid' },
          },
        ],
      },
    },
    '/me/creator/overview': {
      get: op(
        'Consulter mes statistiques agrégées et la date de début des mesures',
      ),
    },
    '/me/creator/videos': {
      get: {
        ...op(
          'Lister mes vidéos et brouillons serveur, vingt résultats par page',
        ),
        parameters: [
          ...op('').parameters!,
          {
            name: 'status',
            in: 'query',
            schema: {
              type: 'string',
              enum: [
                'all',
                'drafts',
                'processing',
                'ready',
                'published',
                'failed',
              ],
            },
          },
          {
            name: 'kind',
            in: 'query',
            schema: { type: 'string', enum: ['all', 'short', 'long'] },
          },
          { name: 'q', in: 'query', schema: { type: 'string', maxLength: 80 } },
          {
            name: 'cursor',
            in: 'query',
            schema: { type: 'string', maxLength: 800 },
          },
        ],
      },
    },
  };
}
