import {Router} from 'express';
import {listOfflineAdmissions,getOfflineAdmissionDetails,createOfflineAdmission} from '../controllers/offlineAdmission.controller.js';
import {adminMiddleware} from '../middlewares/admin.middleware.js';
const router=Router();router.use(adminMiddleware);router.get('/',listOfflineAdmissions);router.post('/',createOfflineAdmission);router.get('/:id',getOfflineAdmissionDetails);export default router;