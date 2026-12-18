import mongoose from 'mongoose';
import {randomBytes} from 'node:crypto';
import OfflineAdmission from '../models/offlineAdmission.model.js';
import OfflineMembership from '../models/offlineMembership.model.js';
import GymAdmission from '../models/gymAdmission.model.js';
import MembershipPlan from '../models/membershipPlan.model.js';
import OfflineBodyMeasurement from '../models/offlineBodyMeasurement.model.js';
import {generateMemberId} from '../utils/generators.utils.js';
import {ApiError} from '../utils/errors.utils.js';
const phoneOk=v=>/^(?:\+91)?[6-9]\d{9}$/.test(String(v||'').replace(/[\s-]/g,''));
const escape=v=>String(v).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const receiptNo=()=>`HG-OFF-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`;
export async function listOfflineAdmissions({q='',status='all',paymentStatus='all',page=1,limit=10}={}){
 const p=Math.max(1,Number(page)||1),l=[10,20,50].includes(Number(limit))?Number(limit):10,now=new Date(),filter={};
 if(status==='expired')filter.$or=[{status:'expired'},{status:{$in:['active','scheduled']},end_date:{$lte:now}}];else if(status==='scheduled'){filter.status='scheduled';filter.end_date={$gte:now};}else if(status==='active'){filter.status='active';filter.start_date={$lte:now};filter.end_date={$gte:now};}else if(status==='inactive')filter.status='inactive';
 if(['paid','partial','due'].includes(paymentStatus))filter.payment_status=paymentStatus;
 const term=String(q||'').trim().slice(0,100);if(term){const rx=new RegExp(escape(term),'i'),clause={$or:[{full_name:rx},{phone:rx},{email:rx},{member_id:rx}]};if(filter.$or){filter.$and=[{$or:filter.$or},clause];delete filter.$or;}else filter.$or=clause.$or;}
 const [rows,total]=await Promise.all([OfflineAdmission.find(filter).sort({createdAt:-1}).skip((p-1)*l).limit(l).lean(),OfflineAdmission.countDocuments(filter)]);
 return {rows:rows.map(x=>({...x,effective_status:x.status==='inactive'?'inactive':new Date(x.start_date)>now?'scheduled':new Date(x.end_date)<now?'expired':'active'})),total,page:p,limit:l,pages:Math.ceil(total/l)};
}
export async function getOfflineAdmissionDetails(id){
 if(!mongoose.isValidObjectId(id))throw new ApiError(400,'Invalid offline admission ID');
 const row=await OfflineAdmission.findById(id).populate('plan_id','name description price duration_days').populate('created_by','full_name email').lean();
 if(!row)throw new ApiError(404,'Offline admission not found');
 const now=new Date();return {...row,effective_status:row.status==='inactive'?'inactive':new Date(row.start_date)>now?'scheduled':new Date(row.end_date)<now?'expired':'active'};
}
export async function createOfflineAdmission(d={},createdBy){
 const name=String(d.full_name||'').trim(),phone=String(d.phone||'').replace(/[\s-]/g,''),email=String(d.email||'').trim().toLowerCase(),address=String(d.address||'').trim(),notes=String(d.notes||'').trim();
 if(name.length<2||name.length>100||!/^[\p{L}][\p{L}\p{N} .'-]*$/u.test(name))throw new ApiError(400,'Enter a valid full name');
 if(!phoneOk(phone))throw new ApiError(400,'Enter a valid Indian mobile number');
 if(email&&(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))throw new ApiError(400,'Enter a valid email address');
 if(address.length>1000)throw new ApiError(400,'Address cannot exceed 1000 characters');
 if(d.is_18_plus!==true)throw new ApiError(400,'Offline admission is only available for members aged 18 or above');
 if(notes.length>2000)throw new ApiError(400,'Notes cannot exceed 2000 characters');
 if(!mongoose.isValidObjectId(d.plan_id))throw new ApiError(400,'Select a membership plan');
 const plan=await MembershipPlan.findOne({_id:d.plan_id,is_active:true});if(!plan)throw new ApiError(404,'Selected plan is not active');
 const now=new Date();if(plan.is_offer&&((plan.offer_start_date&&new Date(plan.offer_start_date)>now)||(plan.offer_end_date&&new Date(plan.offer_end_date)<now)))throw new ApiError(400,'Selected offer is not currently available');
 const startInput=String(d.start_date||'').trim();if(!/^\d{4}-\d{2}-\d{2}$/.test(startInput))throw new ApiError(400,'Select a valid membership start date');const start=new Date(`${startInput}T00:00:00+05:30`);if(Number.isNaN(start.getTime())||new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(start)!==startInput)throw new ApiError(400,'Select a valid membership start date');
 const measurementInput=d.measurement&&typeof d.measurement==='object'?d.measurement:null;
 const measurementFields=['age','height','weight','stomach','chest','biceps','back','legs','body_fat','muscle_mass'];
 const measurementLimits={age:[13,100],height:[50,250],weight:[20,300],stomach:[1,300],chest:[1,300],biceps:[1,100],back:[1,300],legs:[1,300],body_fat:[0,75],muscle_mass:[1,300]};
 let measurementPayload=null;
 if(measurementInput){
  const hasValues=measurementFields.some(field=>String(measurementInput[field]??'').trim()!=='');
  if(hasValues){
   const measurementDate=measurementInput.measurement_date?new Date(measurementInput.measurement_date):now;
   if(Number.isNaN(measurementDate.getTime()))throw new ApiError(400,'Select a valid body measurement date');
   const today=new Date();today.setHours(23,59,59,999);
   if(measurementDate>today)throw new ApiError(400,'Body measurement date cannot be in the future');
   measurementPayload={measurement_date:measurementDate,notes:String(measurementInput.notes||'').trim()};
   if(measurementPayload.notes.length>2000)throw new ApiError(400,'Measurement notes cannot exceed 2000 characters');
   for(const field of measurementFields){
    const raw=measurementInput[field],value=raw===''||raw==null||raw===undefined?0:Number(raw);
    if(!Number.isFinite(value)||value<0||(String(raw??'').trim()!==''&&(value<measurementLimits[field][0]||value>measurementLimits[field][1]))||(field==='age'&&!Number.isInteger(value)))throw new ApiError(400,`Invalid body measurement value: ${field.replaceAll('_',' ')}`);
    measurementPayload[field]=value;
   }
   if(!measurementFields.some(field=>measurementPayload[field]>0))measurementPayload=null;
  }
 }
 const discount=d.discount_amount===''||d.discount_amount==null?0:Number(d.discount_amount);if(!Number.isFinite(discount)||discount<0||discount>Number(plan.price)||Math.round(discount*100)!==discount*100)throw new ApiError(400,'Discount must be between ₹0 and plan price with up to 2 decimal places');
 const finalAmount=Number((Number(plan.price)-discount).toFixed(2));
 const advance=d.advance_paid===''||d.advance_paid==null?0:Number(d.advance_paid);if(!Number.isFinite(advance)||advance<0||advance>finalAmount||Math.round(advance*100)!==advance*100)throw new ApiError(400,'Advance must be between ₹0 and final membership amount after discount');
 const method=d.payment_method||'cash';if(!['cash','other'].includes(method))throw new ApiError(400,'Choose a valid offline payment method');
 let member_id;for(let i=0;i<10;i++){const candidate=generateMemberId();if(!await OfflineAdmission.exists({member_id:candidate})&&!await GymAdmission.exists({member_id:candidate})){member_id=candidate;break;}}
 if(!member_id)throw new ApiError(500,'Could not generate unique member ID');
 const due=Number((finalAmount-advance).toFixed(2)),end=new Date(start);end.setUTCDate(end.getUTCDate()+Number(plan.duration_days));const membershipStatus=start>now?'scheduled':end<now?'expired':'active';
 const paymentHistory=advance>0?[{receipt_no:receiptNo(),type:'admission_advance',amount:advance,method,received_at:now,received_by:createdBy,note:'Advance received during admission'}]:[];
 const admission=await OfflineAdmission.create({member_id,full_name:name,phone,email,address,is_18_plus:true,emergency_contact_name:'',emergency_contact_phone:'',notes,plan_id:plan._id,plan_name_snapshot:plan.name,plan_price_snapshot:Number(plan.price),discount_amount:discount,final_amount:finalAmount,duration_days:Number(plan.duration_days),advance_paid:advance,total_paid:advance,amount_due:due,payment_method:advance>0?method:'cash',payment_status:due===0?'paid':advance>0?'partial':'due',payment_history:paymentHistory,admission_date:now,start_date:start,end_date:end,status:membershipStatus,created_by:createdBy});
 await OfflineMembership.create({admission_id:admission._id,member_id,plan_id:plan._id,plan_name_snapshot:plan.name,plan_price_snapshot:Number(plan.price),discount_amount:discount,final_amount:finalAmount,duration_days:Number(plan.duration_days),membership_type:'initial',start_date:start,end_date:end,advance_paid:advance,total_paid:advance,amount_due:due,payment_status:due===0?'paid':advance>0?'partial':'due',payment_method:advance>0?method:'cash',payment_history:paymentHistory,status:membershipStatus,created_by:createdBy});
 if(measurementPayload){
  try{await OfflineBodyMeasurement.create({offline_admission_id:admission._id,created_by:createdBy,...measurementPayload});}
  catch(error){await Promise.all([OfflineMembership.deleteOne({admission_id:admission._id}),OfflineAdmission.deleteOne({_id:admission._id})]);throw error;}
 }
 return admission;
}
export async function updateOfflineAdmissionStartDate(id,d={},updatedBy){
 if(!mongoose.isValidObjectId(id))throw new ApiError(400,'Invalid offline admission ID');
 const input=String(d.start_date||'').trim();
 if(!/^\d{4}-\d{2}-\d{2}$/.test(input))throw new ApiError(400,'Select a valid membership start date');
 const start=new Date(`${input}T00:00:00+05:30`);
 if(Number.isNaN(start.getTime())||new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(start)!==input)throw new ApiError(400,'Select a valid membership start date');
 const admission=await OfflineAdmission.findById(id);
 if(!admission)throw new ApiError(404,'Offline admission not found');
 const renewalExists=await OfflineMembership.exists({admission_id:id,membership_type:'renewal'});
 if(renewalExists)throw new ApiError(409,'Start date cannot be changed after a renewal has been created.');
 const initial=await OfflineMembership.findOne({admission_id:id,membership_type:'initial'});
 if(!initial)throw new ApiError(404,'Initial membership record not found');
 const end=new Date(start);end.setUTCDate(end.getUTCDate()+Number(admission.duration_days));
 initial.start_date=start;initial.end_date=end;const now=new Date();initial.status=start>now?'scheduled':end<now?'expired':'active';await initial.save();
 admission.start_date=start;admission.end_date=end;admission.status=initial.status;await admission.save();
 return admission;
}
export async function activateOfflineAdmissionNow(id,activatedBy){
 if(!mongoose.isValidObjectId(id))throw new ApiError(400,'Invalid offline admission ID');
 const admission=await OfflineAdmission.findById(id);
 if(!admission)throw new ApiError(404,'Offline admission not found');
 if(admission.status==='inactive')throw new ApiError(409,'Inactive offline admission cannot be activated.');
 const renewalExists=await OfflineMembership.exists({admission_id:id,membership_type:'renewal'});
 if(renewalExists)throw new ApiError(409,'This admission already has a renewal. Manage its current membership from Offline Membership Renewals.');
 const initial=await OfflineMembership.findOne({admission_id:id,membership_type:'initial'});
 if(!initial)throw new ApiError(404,'Initial membership record not found');
 if(initial.status!=='scheduled')throw new ApiError(409,'Only a scheduled membership can be manually activated.');
 const now=new Date(); const end=new Date(now);
 end.setUTCDate(end.getUTCDate()+Number(initial.duration_days||admission.duration_days));
 initial.start_date=now; initial.end_date=end; initial.status='active'; await initial.save();
 admission.start_date=now; admission.end_date=end; admission.status='active'; await admission.save();
 return admission;
}

export async function collectOfflineAdmissionPayment(id,d={},receivedBy){
 if(!mongoose.isValidObjectId(id))throw new ApiError(400,'Invalid offline admission ID');
 const amount=Number(d.amount),method=d.payment_method||'cash',note=String(d.note||'').trim();
 if(!Number.isFinite(amount)||amount<=0||Math.round(amount*100)!==amount*100)throw new ApiError(400,'Enter a valid payment amount with up to 2 decimal places');
 if(!['cash','upi','card','bank_transfer','other'].includes(method))throw new ApiError(400,'Choose a valid payment method');
 if(note.length>500)throw new ApiError(400,'Payment note cannot exceed 500 characters');
 const receipt=receiptNo(),receivedAt=new Date(),record={receipt_no:receipt,type:'due_payment',amount,method,received_at:receivedAt,received_by:receivedBy,note};
 const updated=await OfflineAdmission.findOneAndUpdate({_id:id,amount_due:{$gte:amount}},[{$set:{
  amount_due:{$subtract:['$amount_due',amount]},
  total_paid:{$add:[{$ifNull:['$total_paid','$advance_paid']},amount]},
  payment_history:{$concatArrays:[{$ifNull:['$payment_history',[]]},[{$literal:record}]]},
  payment_method:method,
  payment_status:{$cond:[{$eq:[{$subtract:['$amount_due',amount]},0]},'paid','partial']}
 }}],{new:true});
 if(updated){
  await OfflineMembership.findOneAndUpdate({admission_id:id,membership_type:'initial',amount_due:{$gte:amount}},[{$set:{
   amount_due:{$subtract:['$amount_due',amount]},
   total_paid:{$add:[{$ifNull:['$total_paid','$advance_paid']},amount]},
   payment_history:{$concatArrays:[{$ifNull:['$payment_history',[]]},[{$literal:record}]]},
   payment_method:method,
   payment_status:{$cond:[{$eq:[{$subtract:['$amount_due',amount]},0]},'paid','partial']}
  }}],{new:true});
  return updated;
 }
 const existing=await OfflineAdmission.findById(id).select('_id amount_due');
 if(!existing)throw new ApiError(404,'Offline admission not found');
 throw new ApiError(400,`Payment exceeds outstanding due of ₹${Number(existing.amount_due||0).toFixed(2)}`);
}
