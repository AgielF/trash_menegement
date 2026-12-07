import { doubleCsrf } from 'csrf-csrf';

const secureCookie = process.env.NODE_ENV === 'production';

export const CSRF_COOKIE_NAME = 'csrf-token';
export const CSRF_HEADER_NAME = 'X-CSRF-Token';

export const { generateCsrfToken, doubleCsrfProtection } = doubleCsrf({
  getSecret: () => process.env.CSRF_SECRET ?? process.env.JWT_SECRET ?? '',
  getSessionIdentifier: (request) => {
    const accessToken: unknown = request.cookies?.access_token;
    return typeof accessToken === 'string' && accessToken !== ''
      ? accessToken
      : (request.ip ?? '');
  },
  cookieName: CSRF_COOKIE_NAME,
  cookieOptions: {
    httpOnly: true,
    secure: secureCookie,
    sameSite: 'lax',
    path: '/',
  },
  getCsrfTokenFromRequest: (request) => {
    const token = request.headers[CSRF_HEADER_NAME.toLowerCase()];
    return typeof token === 'string' ? token : null;
  },
});
