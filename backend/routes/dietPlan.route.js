import { Router } from 'express';
import { listPublic, getPublic, listAdmin, getAdmin, create, update, remove } from '../controllers/dietPlan.controller.js';
import { adminMiddleware } from '../middlewares/admin.middleware.js';
import upload from '../middlewares/upload.middleware.js';

const router = Router();
router.get('/admin', adminMiddleware, listAdmin);
router.get('/admin/:id', adminMiddleware, getAdmin);
router.get('/', listPublic);
router.get('/:slug', getPublic);
router.post('/', adminMiddleware, upload.single('image'), create);
router.put('/:id', adminMiddleware, upload.single('image'), update);
router.delete('/:id', adminMiddleware, remove);
export default router;
