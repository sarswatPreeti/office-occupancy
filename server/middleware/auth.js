import { getUserByMobile } from '../services/firebaseCollections.js';

let defaultAuthPromise;

async function loadDefaultAuth() {
  const { firebaseAuth } = await import('../services/firebase.js');
  return firebaseAuth;
}

async function getDefaultAuth() {
  if (!defaultAuthPromise) {
    defaultAuthPromise = loadDefaultAuth();
  }

  return defaultAuthPromise;
}

async function verifyDefaultFirebaseToken(idToken) {
  const auth = await getDefaultAuth();
  return auth.verifyIdToken(idToken);
}

function buildRequestUser(decodedToken, profile) {
  return {
    userId: profile.id || profile.docId,
    firebaseUid: decodedToken.uid,
    name: profile.name,
    employeeId: profile.employee_id,
    mobile: profile.mobile,
    role: profile.role,
  };
}

export function createAuthMiddleware(dependencies = {}) {
  const {
    verifyFirebaseToken = verifyDefaultFirebaseToken,
    getUserByMobile: findUserByMobile = getUserByMobile,
  } = dependencies;

  async function verifyToken(req, res, next) {
    const header = req.get('authorization');

    if (!header?.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Authorization token required',
      });
    }

    const idToken = header.slice('Bearer '.length);
    let decodedToken;

    try {
      decodedToken = await verifyFirebaseToken(idToken);
    } catch {
      return res.status(401).json({
        error: 'Invalid or expired Firebase token',
      });
    }

    if (!decodedToken.phone_number) {
      return res.status(401).json({
        error: 'Firebase token does not include a phone number',
      });
    }

    try {
      const profile = await findUserByMobile(decodedToken.phone_number);

      if (!profile) {
        return res.status(401).json({
          error: 'User profile not found',
        });
      }

      req.user = buildRequestUser(decodedToken, profile);
      return next();
    } catch (error) {
      return next(error);
    }
  }

  return {
    verifyToken,
  };
}

export const { verifyToken } = createAuthMiddleware();

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({
      error: 'Admin access required',
    });
  }

  return next();
}
