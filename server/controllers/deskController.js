import {
  getAllDesksWithOccupants,
  releaseDesk as releaseDeskRecord,
  selectDeskForUser,
} from '../services/firebaseCollections.js';

function sanitizeString(value) {
  return typeof value === 'string' ? value.trim() : value;
}

function isConflictError(error) {
  return [
    'User must have an approved attendance record before selecting a desk',
    'User already has a desk assigned today',
    'Desk is not free',
    'Desk not found',
  ].includes(error.message);
}

export function createDeskControllers(dependencies = {}) {
  const {
    getAllDesksWithOccupants: findAllDesksWithOccupants = getAllDesksWithOccupants,
    releaseDesk: freeDesk = releaseDeskRecord,
    selectDeskForUser: selectDeskForCurrentUser = selectDeskForUser,
    now = () => new Date(),
  } = dependencies;

  async function getDesks(req, res, next) {
    try {
      const desks = await findAllDesksWithOccupants();
      return res.json(desks);
    } catch (error) {
      return next(error);
    }
  }

  async function selectDesk(req, res, next) {
    try {
      const deskId = sanitizeString(req.body?.deskId);

      if (!deskId) {
        return res.status(400).json({ error: 'Desk ID is required' });
      }

      const desk = await selectDeskForCurrentUser({
        deskId,
        userId: req.user.userId,
        date: now(),
      });

      return res.json({
        success: true,
        desk: {
          id: desk.id,
          label: desk.label,
        },
      });
    } catch (error) {
      if (isConflictError(error)) {
        return res.status(409).json({ error: error.message });
      }

      return next(error);
    }
  }

  async function releaseDeskController(req, res, next) {
    try {
      const deskId = sanitizeString(req.params?.id);

      if (!deskId) {
        return res.status(400).json({ error: 'Desk ID is required' });
      }

      await freeDesk(deskId);

      return res.json({
        success: true,
        message: 'Desk released',
      });
    } catch (error) {
      return next(error);
    }
  }

  return {
    getDesks,
    releaseDesk: releaseDeskController,
    selectDesk,
  };
}

export const { getDesks, releaseDesk, selectDesk } = createDeskControllers();
