import * as service from '../services/offlinePt.service.js';
export const list=async(req,res,next)=>{try{res.json(await service.listPt({...req.query,paymentStatus:req.query.payment_status||'all'}));}catch(e){next(e);}};
export const get=async(req,res,next)=>{try{res.json(await service.getPt(req.params.id));}catch(e){next(e);}};
export const create=async(req,res,next)=>{try{res.status(201).json({pt:await service.createPt(req.body,req.user._id),message:'Offline PT admission created'});}catch(e){next(e);}};
export const renew=async(req,res,next)=>{try{res.status(201).json({pt:await service.renewPt(req.params.id,req.body,req.user._id),message:'Offline PT renewed'});}catch(e){next(e);}};
export const collect=async(req,res,next)=>{try{res.json({pt:await service.collectPtDue(req.params.id,req.params.termId,req.body,req.user._id),message:'PT payment collected'});}catch(e){next(e);}};
