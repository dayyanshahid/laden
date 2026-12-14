/**
 * Optional HTTP Basic Auth.
 *
 * Disabled unless BOTH BASIC_AUTH_USER and BASIC_AUTH_PASS are non-empty. The
 * environment is read on every request so tests (and hPanel env changes that
 * restart the app) behave predictably.
 */

import crypto from 'node:crypto';

function safeEqual(a, b) {
  // Hash first so timingSafeEqual always compares equal-length buffers.
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function isAuthEnabled() {
  return Boolean(process.env.BASIC_AUTH_USER && process.env.BASIC_AUTH_PASS);
}

export function basicAuth(req, res, next) {
  if (!isAuthEnabled()) return next();

  const header = req.headers.authorization || '';
  const space = header.indexOf(' ');
  const scheme = space === -1 ? header : header.slice(0, space);

  if (scheme.toLowerCase() === 'basic') {
    const decoded = Buffer.from(header.slice(space + 1).trim(), 'base64').toString('utf8');
    const colon = decoded.indexOf(':');
    if (colon !== -1) {
      const user = decoded.slice(0, colon);
      const pass = decoded.slice(colon + 1);
      const userOk = safeEqual(user, process.env.BASIC_AUTH_USER);
      const passOk = safeEqual(pass, process.env.BASIC_AUTH_PASS);
      if (userOk && passOk) return next();
    }
  }

  res.set('WWW-Authenticate', 'Basic realm="Lead Generator", charset="UTF-8"');
  res.status(401).type('text/plain').send('Authentication required');
}
