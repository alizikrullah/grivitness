import { Router } from 'express';

import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { validateBody } from '../../middlewares/validate.middleware.js';
import * as healthConnectController from './health-connect.controller.js';
import { SyncSchema } from './health-connect.validation.js';

const router: Router = Router();

router.use(authMiddleware);

// Upsert per hari dan sekali per sesi, jadi aman dikirim berulang.
router.post('/sync', validateBody(SyncSchema), healthConnectController.sync);

export default router;
