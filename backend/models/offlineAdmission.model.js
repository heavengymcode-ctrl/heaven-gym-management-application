import mongoose from 'mongoose';
const schema=new mongoose.Schema({
 member_id:{type:String,required:true,unique:true,trim:true},full_name:{type:String,required:true,trim:true,maxlength:100},phone:{type:String,required:true,trim:true,maxlength:30},
 email:{type:String,default:'',trim:true,lowercase:true,maxlength:254},address:{type:String,default:'',trim:true,maxlength:1000},is_18_plus:{type:Boolean,required:true},
 emergency_contact_name:{type:String,default:'',trim:true,maxlength:100},emergency_contact_phone:{type:String,default:'',trim:true,maxlength:30},notes:{type:String,default:'',maxlength:2000},
 plan_id:{type:mongoose.Schema.Types.ObjectId,ref:'MembershipPlan',required:true},plan_name_snapshot:{type:String,required:true},plan_price_snapshot:{type:Number,required:true,min:0},discount_amount:{type:Number,default:0,min:0},final_amount:{type:Number,default:null,min:0},duration_days:{type:Number,required:true,min:1},
 advance_paid:{type:Number,default:0,min:0},total_paid:{type:Number,default:0,min:0},amount_due:{type:Number,required:true,min:0},payment_method:{type:String,enum:['cash','upi','card','bank_transfer','other'],default:'cash'},payment_status:{type:String,enum:['due','partial','paid'],default:'due',index:true},
 payment_history:[{receipt_no:{type:String,required:true},type:{type:String,enum:['admission_advance','due_payment'],required:true},amount:{type:Number,required:true,min:0.01},method:{type:String,enum:['cash','upi','card','bank_transfer','other'],required:true},received_at:{type:Date,default:Date.now},received_by:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},note:{type:String,default:'',maxlength:500}}],
 admission_date:{type:Date,default:Date.now},start_date:{type:Date,required:true},end_date:{type:Date,required:true},status:{type:String,enum:['active','scheduled','inactive','expired'],default:'active',index:true},created_by:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true}
},{timestamps:true});
schema.index({full_name:1});schema.index({phone:1});schema.index({status:1,createdAt:-1});
export default mongoose.model('OfflineAdmission',schema);