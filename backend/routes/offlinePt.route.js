import {Router} from 'express';
import {adminMiddleware} from '../middlewares/admin.middleware.js';
import * as controller from '../controllers/offlinePt.controller.js';
const router=Router();router.use(adminMiddleware);
router.get('/',controller.list);router.post('/',controller.create);router.get('/:id',controller.get);router.post('/:id/renewals',controller.renew);router.post('/:id/terms/:termId/payments',controller.collect);
export default router;
