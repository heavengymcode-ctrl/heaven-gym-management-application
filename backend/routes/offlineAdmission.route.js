import {Router} from 'express';
import {listOfflineAdmissions,getOfflineAdmissionDetails,createOfflineAdmission,collectOfflineAdmissionPayment} from '../controllers/offlineAdmission.controller.js';
import {adminMiddleware} from '../middlewares/admin.middleware.js';
const router=Router();router.use(adminMiddleware);router.get('/',listOfflineAdmissions);router.post('/',createOfflineAdmission);router.post('/:id/payments',collectOfflineAdmissionPayment);router.get('/:id',getOfflineAdmissionDetails);export default router;