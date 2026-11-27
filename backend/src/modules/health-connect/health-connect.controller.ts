import type { Request, Response } from 'express';

import { getAuthUser } from '../../types/index.js';
import { sendSuccess } from '../../utils/response.js';
import * as healthConnectService from './health-connect.service.js';
import type { SyncDto } from './health-connect.validation.js';

export const sync = async (req: Request, res: Response): Promise<void> => {
  const user = getAuthUser(req);
  sendSuccess(res, await healthConnectService.sync(user.id, req.body as SyncDto));
};
