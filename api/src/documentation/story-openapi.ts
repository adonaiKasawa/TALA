import type { OpenAPIObject, OperationObject } from '@nestjs/swagger';

const parameters = (name: string) => [
  {
    name,
    in: 'path' as const,
    required: true,
    schema: {
      type: 'string' as const,
      ...(name === 'id' ? { format: 'uuid' } : {}),
    },
  },
];
const operation = (
  summary: string,
  access: 'owner' | 'visible' = 'owner',
): OperationObject => ({
  summary,
  tags: ['Stories'],
  security: access === 'visible' ? [{}, { Bearer: [] }] : [{ Bearer: [] }],
  responses: {
    '200': { description: 'Succès' },
    '400': { description: 'Champs invalides ou média non pris en charge' },
    '401': { description: 'Session requise' },
    '404': { description: 'Story, profil ou album absent ou inaccessible' },
    '409': { description: 'Quota atteint' },
  },
});
const albumBody = {
  required: true,
  content: {
    'application/json': {
      schema: {
        type: 'object' as const,
        required: ['title', 'storyIds'],
        additionalProperties: false,
        properties: {
          title: { type: 'string' as const, minLength: 1, maxLength: 40 },
          storyIds: {
            type: 'array' as const,
            items: { type: 'string' as const, format: 'uuid' },
            minItems: 1,
            maxItems: 20,
            uniqueItems: true,
          },
        },
      },
    },
  },
};
export function storyPaths(): OpenAPIObject['paths'] {
  const publish = operation('Publier une story pendant 24 heures');
  const media = operation(
    'Lire le média après vérification des droits actuels du profil',
    'visible',
  );
  const create = operation(
    'Créer un album à la une avec des stories de mon archive',
  );
  return {
    '/feed/stories': {
      get: {
        ...operation(
          'Stories récentes regroupées par profil sur l’accueil',
          'visible',
        ),
        description:
          'Jusqu’à 24 profils. Vos stories et celles de vos abonnements si vous avez un profil, ou les stories publiques en visiteur.',
      },
    },
    '/profiles/{username}/stories': {
      get: {
        ...operation('Stories récentes et albums à la une visibles', 'visible'),
        parameters: parameters('username'),
      },
    },
    '/me/stories': {
      get: operation('Mes stories récentes, mon archive privée et mes albums'),
    },
    '/stories': {
      post: {
        ...publish,
        description:
          'JPEG/PNG ou MP4 H.264/AAC de 30 secondes maximum. Taille de requête maximale de 6 Mio. Les images sont normalisées en JPEG.',
        parameters: [
          {
            in: 'header',
            name: 'x-story-caption',
            schema: { type: 'string' },
            description:
              'Légende facultative de 220 caractères maximum, encodée avec encodeURIComponent.',
          },
        ],
        requestBody: {
          required: true,
          content: Object.fromEntries(
            ['image/jpeg', 'image/png', 'video/mp4'].map((type) => [
              type,
              { schema: { type: 'string', format: 'binary' } },
            ]),
          ),
        },
        responses: {
          ...publish.responses,
          '201': { description: 'Story publiée' },
          '413': { description: 'Fichier trop volumineux' },
        },
      },
    },
    '/stories/{id}': {
      delete: {
        ...operation('Supprimer une story et la retirer de ses albums'),
        parameters: parameters('id'),
      },
    },
    '/stories/{id}/media': {
      get: {
        ...media,
        parameters: [
          ...parameters('id'),
          {
            in: 'header',
            name: 'Range',
            schema: { type: 'string' },
            description: 'Une seule plage en octets.',
          },
        ],
        responses: {
          ...media.responses,
          '206': { description: 'Plage du média' },
          '416': { description: 'Plage invalide' },
        },
      },
    },
    '/me/story-highlights': {
      post: {
        ...create,
        requestBody: albumBody,
        responses: {
          ...create.responses,
          '201': { description: 'Album créé' },
        },
      },
    },
    '/me/story-highlights/{id}': {
      put: {
        ...operation('Remplacer le titre et la liste ordonnée des stories'),
        parameters: parameters('id'),
        requestBody: albumBody,
      },
      delete: {
        ...operation('Retirer l’album du profil'),
        parameters: parameters('id'),
      },
    },
  };
}
