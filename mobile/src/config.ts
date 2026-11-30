import { NativeModules } from 'react-native';
export const localProfile = NativeModules.StudioMedia?.localProfile === true;
export const allowLocalHttp = __DEV__ || localProfile;
export const development = {
  issuer: 'http://localhost:4000',
  api: 'http://localhost:4001',
  clientId: 'tala-mobile',
  redirectUrl: 'tala://oauth/callback',
  logoutUrl: 'tala://oauth/logout',
  apiAudience: 'urn:tala:api',
  identityAudience: 'urn:tala:identity',
};
// Fill with the HTTPS web origin before distributing public links.
export const publicWebOrigin = allowLocalHttp ? 'http://localhost:3000' : '';
// Fill these two origins when the production domains have been selected.
const production = { ...development, issuer: '', api: '' };
export function config() {
  const value = allowLocalHttp ? development : production;
  if (
    !value.issuer ||
    !value.api ||
    (!allowLocalHttp &&
      (!value.issuer.startsWith('https://') ||
        !value.api.startsWith('https://')))
  )
    throw new Error(
      'Le service mobile n’est pas encore configuré pour cet environnement.',
    );
  return value;
}
