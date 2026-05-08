import { getUserByMobileAndEmpId, upsertUserProfile } from '../services/firebaseCollections.js';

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

function sanitizeString(value) {
  return typeof value === 'string' ? value.trim() : value;
}

function buildPublicUser(user) {
  return {
    name: user.name,
    employee_id: user.employee_id,
    role: user.role,
  };
}

function validateAuthBody(body, options = {}) {
  const idToken = sanitizeString(body?.idToken);
  const name = sanitizeString(body?.name);
  const mobile = sanitizeString(body?.mobile);
  const employeeId = sanitizeString(body?.employee_id);

  if (!idToken || !mobile || !employeeId) {
    return {
      error: 'Firebase token, mobile, and employee ID are required',
    };
  }

  if (options.requireName && !name) {
    return {
      error: 'Name is required',
    };
  }

  return {
    idToken,
    name,
    mobile,
    employeeId,
  };
}

function validateFirebasePhone(decodedToken, mobile) {
  if (!decodedToken?.phone_number) {
    return 'Firebase token does not include a phone number';
  }

  if (decodedToken.phone_number !== mobile) {
    return 'Firebase phone number does not match submitted mobile number';
  }

  return null;
}

export function createAuthControllers(dependencies = {}) {
  const {
    verifyFirebaseToken = verifyDefaultFirebaseToken,
    getUserByMobileAndEmpId: findUser = getUserByMobileAndEmpId,
    upsertUserProfile: saveUserProfile = upsertUserProfile,
  } = dependencies;

  async function signupController(req, res, next) {
    try {
      const body = validateAuthBody(req.body, { requireName: true });

      if (body.error) {
        return res.status(400).json({ error: body.error });
      }

      const decodedToken = await verifyFirebaseToken(body.idToken);
      const phoneError = validateFirebasePhone(decodedToken, body.mobile);

      if (phoneError) {
        return res.status(401).json({ error: phoneError });
      }

      const existingUser = await findUser(body.mobile, body.employeeId);

      if (existingUser) {
        return res.status(409).json({
          error: 'Employee profile already exists. Please log in.',
        });
      }

      const user = await saveUserProfile({
        id: decodedToken.uid,
        name: body.name,
        employee_id: body.employeeId,
        mobile: body.mobile,
        role: 'employee',
        isActive: true,
      });

      return res.status(201).json({
        token: body.idToken,
        user: buildPublicUser(user),
      });
    } catch (error) {
      return next(error);
    }
  }

  async function loginController(req, res, next) {
    try {
      const body = validateAuthBody(req.body);

      if (body.error) {
        return res.status(400).json({ error: body.error });
      }

      const decodedToken = await verifyFirebaseToken(body.idToken);
      const phoneError = validateFirebasePhone(decodedToken, body.mobile);

      if (phoneError) {
        return res.status(401).json({ error: phoneError });
      }

      const user = await findUser(body.mobile, body.employeeId);

      if (!user) {
        return res.status(401).json({ error: 'Invalid mobile or employee ID' });
      }

      return res.json({
        token: body.idToken,
        user: buildPublicUser(user),
      });
    } catch (error) {
      return next(error);
    }
  }

  async function meController(req, res) {
    return res.json({
      success: true,
      data: {
        user: req.user || null,
      },
    });
  }

  async function logoutController(req, res) {
    return res.json({
      success: true,
      message: 'Logged out',
    });
  }

  return {
    loginController,
    logoutController,
    meController,
    signupController,
  };
}

export const { loginController, logoutController, meController, signupController } = createAuthControllers();
