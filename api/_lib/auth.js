import { createRemoteJWKSet, jwtVerify } from 'jose';
import { BOOTSTRAP_SUPER_ADMIN_EMAIL, getFirebasePublicConfig } from './r2Config.js';

const FIREBASE_JWKS_URL = new URL(
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
);

let cachedJwks = null;

function getJwks() {
  if (!cachedJwks) {
    cachedJwks = createRemoteJWKSet(FIREBASE_JWKS_URL);
  }
  return cachedJwks;
}

const VALID_ROLES = new Set(['super_admin', 'editor', 'contributor']);

function extractBearerToken(req) {
  const header = req.headers?.authorization || req.headers?.Authorization || '';
  if (typeof header !== 'string') return '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

async function fetchRoleFromFirestore(projectId, databaseId, uid, idToken, fetchImpl = fetch) {
  if (!projectId || !uid) return null;
  const dbId = databaseId && databaseId !== '' ? databaseId : '(default)';
  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(dbId)}/documents/users/${encodeURIComponent(uid)}`;
  try {
    const resp = await fetchImpl(endpoint, {
      method: 'GET',
      headers: { Authorization: `Bearer ${idToken}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!resp.ok) return null;
    const docJson = await resp.json();
    const active = docJson?.fields?.active?.booleanValue === true;
    const role = docJson?.fields?.role?.stringValue || '';
    if (!active || !VALID_ROLES.has(role)) return { role: null, active: false, exists: true };
    return { role, active: true, exists: true };
  } catch {
    return null;
  }
}

export async function verifyAdminRequest(req, options = {}) {
  const {
    requiredRoles = ['super_admin', 'editor', 'contributor'],
    jwks = getJwks(),
    projectId = getFirebasePublicConfig().projectId,
    firestoreDatabaseId = getFirebasePublicConfig().firestoreDatabaseId,
    fetchImpl = fetch,
    skipFirestoreLookup = false,
  } = options;

  const token = extractBearerToken(req);
  if (!token) {
    return {
      ok: false,
      status: 401,
      error: 'Authentication required. Please sign in as an administrator.',
    };
  }

  if (!projectId) {
    return {
      ok: false,
      status: 500,
      error: 'Server Firebase project configuration is missing.',
    };
  }

  let payload;
  try {
    const verified = await jwtVerify(token, jwks, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
      algorithms: ['RS256'],
    });
    payload = verified.payload;
  } catch {
    return {
      ok: false,
      status: 401,
      error: 'Invalid or expired Firebase authentication token. Please sign in again.',
    };
  }

  const uid = typeof payload.sub === 'string' && payload.sub.length > 0 ? payload.sub : '';
  const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
  const emailVerified = payload.email_verified === true;
  const signInProvider =
    payload.firebase && typeof payload.firebase === 'object'
      ? payload.firebase.sign_in_provider
      : undefined;

  if (!uid || signInProvider === 'anonymous') {
    return {
      ok: false,
      status: 403,
      error: 'Anonymous or incomplete accounts cannot access media storage.',
    };
  }

  if (!emailVerified) {
    return {
      ok: false,
      status: 403,
      error: 'Administrator email address must be verified before using media storage.',
    };
  }

  let role = null;

  if (email === BOOTSTRAP_SUPER_ADMIN_EMAIL.toLowerCase()) {
    role = 'super_admin';
  } else if (typeof payload.role === 'string' && VALID_ROLES.has(payload.role)) {
    role = payload.role;
  } else if (!skipFirestoreLookup) {
    const firestoreUser = await fetchRoleFromFirestore(
      projectId,
      firestoreDatabaseId,
      uid,
      token,
      fetchImpl
    );
    if (firestoreUser?.exists && !firestoreUser.active) {
      return {
        ok: false,
        status: 403,
        error: 'This administrator account is currently suspended or inactive.',
      };
    }
    role = firestoreUser?.role || null;
  }

  if (!role || !requiredRoles.includes(role)) {
    return {
      ok: false,
      status: 403,
      error: `Insufficient permissions. Required role: ${requiredRoles.join(' or ')}.`,
    };
  }

  return {
    ok: true,
    user: {
      uid,
      email,
      role,
    },
  };
}
