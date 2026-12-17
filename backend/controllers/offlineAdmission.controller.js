import * as service from '../services/offlineAdmission.service.js';
export const listOfflineAdmissions=async(req,res,next)=>{try{const {q,status,payment_status,page,limit}=req.query;res.json(await service.listOfflineAdmissions({q,status:status||'all',paymentStatus:payment_status||'all',page:Number(page)||1,limit:Number(limit)||10}));}catch(e){next(e);}};
export const getOfflineAdmissionDetails=async(req,res,next)=>{try{res.json(await service.getOfflineAdmissionDetails(req.params.id));}catch(e){next(e);}};
export const createOfflineAdmission=async(req,res,next)=>{try{const admission=await service.createOfflineAdmission(req.body,req.user._id);res.status(201).json({admission,message:'Offline admission created successfully'});}catch(e){next(e);}};
export const updateOfflineAdmissionStartDate=async(req,res,next)=>{try{const admission=await service.updateOfflineAdmissionStartDate(req.params.id,req.body,req.user._id);res.json({admission,message:'Membership start date updated successfully'});}catch(e){next(e);}};
export const collectOfflineAdmissionPayment=async(req,res,next)=>{try{const admission=await service.collectOfflineAdmissionPayment(req.params.id,req.body,req.user._id);res.json({admission,message:'Offline payment recorded successfully'});}catch(e){next(e);}};

export const activateOfflineAdmissionNow=async(req,res,next)=>{try{const admission=await service.activateOfflineAdmissionNow(req.params.id,req.user._id);res.json({admission,message:'Offline membership activated successfully'});}catch(e){next(e);}};
