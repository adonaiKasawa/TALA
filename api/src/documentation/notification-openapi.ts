import type {
  OpenAPIObject,
  OperationObject,
  SchemaObject,
} from '@nestjs/swagger';
import { z } from 'zod';
import {
  notificationSettings,
  registerDevice,
} from '../notifications/notification.schema.js';
export function notificationPaths(): OpenAPIObject['paths'] {
  const op = (
    summary: string,
    schema?: z.ZodType,
    id = false,
  ): OperationObject => ({
    tags: ['Notifications et reprise'],
    summary,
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
    ...(schema
      ? {
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: z.toJSONSchema(schema) as SchemaObject,
              },
            },
          },
        }
      : {}),
    responses: {
      '200': {
        description: 'Opération réussie, données propres au profil authentifié',
      },
      '400': { description: 'Paramètres invalides' },
      '401': { description: 'Connexion requise' },
      '404': { description: 'Ressource indisponible' },
      '409': {
        description:
          'Appareil déjà associé à un autre compte, ou limite atteinte',
      },
      '503': { description: 'Fournisseur push non configuré' },
    },
  });
  return {
    '/me/playback/{id}': {
      get: op(
        'Consulter ma position de lecture après contrôle des droits',
        undefined,
        true,
      ),
      put: op(
        'Enregistrer ma position sans augmenter les vues',
        z.object({
          positionMs: z.number().int().min(0).max(14400000),
          completed: z.boolean().default(false),
        }),
        true,
      ),
    },
    '/me/notifications': {
      get: {
        ...op('Lister mon activité et son compteur de non-lus'),
        description:
          'Filtres appliqués avant pagination. Curseur signé lié aux filtres ; unread reste le total visible global, sans dépendre de la recherche.',
        parameters: [
          { name: 'cursor', in: 'query', schema: { type: 'string' } },
          {
            name: 'q',
            in: 'query',
            schema: { type: 'string', maxLength: 100 },
          },
          {
            name: 'kind',
            in: 'query',
            schema: {
              type: 'string',
              enum: ['comments', 'mentions', 'likes', 'follows', 'payments'],
            },
          },
          {
            name: 'unreadOnly',
            in: 'query',
            schema: { type: 'string', enum: ['true', 'false'] },
          },
        ],
      },
    },
    '/me/notifications/{id}': {
      get: op(
        'Résoudre une notification et revérifier les droits',
        undefined,
        true,
      ),
      delete: op('Supprimer ma notification', undefined, true),
    },
    '/me/notifications/{id}/read': {
      put: op('Marquer ma notification comme lue', undefined, true),
    },
    '/me/notifications/read': {
      put: op('Marquer toutes mes notifications internes comme lues'),
    },
    '/me/notification-settings': {
      get: op('Consulter les quatre catégories et les capacités push'),
      put: op('Choisir les canaux par catégorie', notificationSettings),
    },
    '/me/push-devices': {
      get: op('Lister mes appareils sans leurs jetons'),
      put: op('Activer cet appareil (jeton chiffré au repos)', registerDevice),
      delete: op('Désactiver tous mes appareils et catégories push'),
    },
    '/me/push-devices/{id}': {
      delete: op('Détacher mon appareil', undefined, true),
    },
  };
}
