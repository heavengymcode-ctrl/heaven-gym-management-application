import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Eye, ImagePlus, X, Salad, Save, EyeOff } from 'lucide-react';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import EmptyState from '@/components/ui/EmptyState';
import Input from '@/components/ui/Input';
import { dietPlanService } from '@/services/dietPlanService';

const TYPES = [
  ['balanced', 'General balanced'],
  ['vegetarian', 'Vegetarian'],
  ['non_vegetarian', 'Non-vegetarian'],
  ['vegan', 'Vegan'],
  ['other', 'Other'],
];
const blank = () => ({ title: '', diet_type: 'balanced', description: '', duration_days: '7', meals: [{ name: 'Breakfast', time: '', foods: [''], notes: '' }, { name: 'Lunch', time: '', foods: [''], notes: '' }, { name: 'Evening snack', time: '', foods: [''], notes: '' }, { name: 'Dinner', time: '', foods: [''], notes: '' }], additional_notes: '', reviewed_by: '', is_published: false, display_order: '0', image: null });
const typeLabel = value => TYPES.find(x => x[0] === value)?.[1] || 'Other';

export default function AdminDietPlans() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [data, setData] = useState(blank());
  const [imagePreview, setImagePreview] = useState('');
  const [view, setView] = useState(null);

  const load = async () => { setLoading(true); setError(''); try { setPlans(await dietPlanService.getAdmin()); } catch (e) { setError(e.response?.data?.error || 'Could not load diet plans'); } finally { setLoading(false); } };
  useEffect(() => { load(); }, []);

  const update = (key, value) => setData(old => ({ ...old, [key]: value }));
  const updateMeal = (index, key, value) => setData(old => ({ ...old, meals: old.meals.map((meal, i) => i === index ? { ...meal, [key]: value } : meal) }));
  const updateFood = (mealIndex, foodIndex, value) => setData(old => ({ ...old, meals: old.meals.map((meal, i) => i === mealIndex ? { ...meal, foods: meal.foods.map((food, j) => j === foodIndex ? value : food) } : meal) }));
  const openCreate = () => { setEditing(null); setData(blank()); setImagePreview(''); setError(''); setFormOpen(true); };
  const openEdit = plan => {
    setEditing(plan); setData({ title: plan.title, diet_type: plan.diet_type, description: plan.description || '', duration_days: String(plan.duration_days), meals: plan.meals.map(m => ({ name: m.name, time: m.time || '', foods: m.foods?.length ? m.foods : [''], notes: m.notes || '' })), additional_notes: plan.additional_notes || '', reviewed_by: plan.reviewed_by || '', is_published: plan.is_published, display_order: String(plan.display_order || 0), image: null });
    setImagePreview(plan.cover_image?.url || ''); setError(''); setFormOpen(true);
  };
  const submit = async e => {
    e.preventDefault(); setError('');
    const meals = data.meals.map(m => ({ ...m, foods: m.foods.map(x => x.trim()).filter(Boolean) }));
    if (!meals.length || meals.some(m => !m.name.trim() || !m.foods.length)) { setError('Har meal ke liye naam aur kam se kam ek food item add karein.'); return; }
    setSaving(true);
    try {
      const payload = { ...data, meals, duration_days: Number(data.duration_days), display_order: Number(data.display_order || 0) };
      if (editing) await dietPlanService.update(editing._id, payload); else await dietPlanService.create(payload);
      setFormOpen(false); setEditing(null); await load();
    } catch (e) { setError(e.response?.data?.error || 'Could not save diet plan'); }
    finally { setSaving(false); }
  };
  const remove = async plan => {
    if (!window.confirm(`Delete "${plan.title}"? This cannot be undone.`)) return;
    try { await dietPlanService.delete(plan._id); await load(); } catch (e) { setError(e.response?.data?.error || 'Could not delete diet plan'); }
  };
  const addMeal = () => update('meals', [...data.meals, { name: '', time: '', foods: [''], notes: '' }]);
  const removeMeal = index => update('meals', data.meals.filter((_, i) => i !== index));

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="font-display text-2xl font-bold">Diet Plans</h1><p className="mt-1 text-sm text-surface-500">Create, edit, publish and manage diet plan guides shown on the public website.</p></div><Button onClick={openCreate}><Plus size={16}/> Create Diet Plan</Button></div>
    {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>}
    {loading ? <Card className="p-10 text-center text-sm text-surface-500">Loading diet plans…</Card> : plans.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{plans.map(plan => <Card key={plan._id} className="overflow-hidden p-0"><div className="relative aspect-[16/9] bg-surface-100 dark:bg-white/[0.04]">{plan.cover_image?.url ? <img src={plan.cover_image.url} alt={plan.title} className="h-full w-full object-cover"/> : <div className="flex h-full items-center justify-center text-surface-400"><Salad size={40}/></div>}<div className="absolute left-3 top-3"><Badge tone={plan.is_published?'success':'neutral'}>{plan.is_published?'Published':'Draft'}</Badge></div></div><div className="space-y-3 p-4"><div><h3 className="font-bold">{plan.title}</h3><p className="mt-1 text-xs text-surface-500">{typeLabel(plan.diet_type)} · {plan.duration_days} days · {plan.meals?.length || 0} meals</p><p className="mt-2 line-clamp-2 text-sm text-surface-500">{plan.description}</p></div><div className="flex flex-wrap gap-2 border-t border-surface-200 pt-3 dark:border-white/10"><Button size="sm" variant="outline" onClick={()=>setView(plan)}><Eye size={14}/> Preview</Button><Button size="sm" variant="outline" onClick={()=>openEdit(plan)}><Pencil size={14}/> Edit</Button><Button size="sm" variant="outline" onClick={()=>remove(plan)}><Trash2 size={14}/> Delete</Button></div></div></Card>)}</div> : <EmptyState title="No diet plans yet" description="Create the first diet plan. It can remain a draft until you publish it."/>}
    {formOpen && <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-3"><div className="max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl dark:bg-[#11131b] sm:p-7"><div className="mb-5 flex items-start justify-between"><div><h2 className="text-xl font-extrabold">{editing?'Update Diet Plan':'Create Diet Plan'}</h2><p className="mt-1 text-sm text-surface-500">Add plan details, cover image and meal-wise food list.</p></div><button type="button" onClick={()=>setFormOpen(false)} aria-label="Close"><X size={20}/></button></div>
      <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2"><Input label="Diet plan title *" value={data.title} onChange={e=>update('title',e.target.value)} required maxLength={120} placeholder="e.g. General Balanced Diet"/><label className="block space-y-2"><span className="text-sm font-semibold">Diet type *</span><select value={data.diet_type} onChange={e=>update('diet_type',e.target.value)} className="w-full rounded-xl border border-surface-300 bg-white px-3 py-3 dark:border-surface-700 dark:bg-surface-950">{TYPES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label><Input label="Duration (days) *" type="number" min="1" max="90" value={data.duration_days} onChange={e=>update('duration_days',e.target.value)} required/><Input label="Display order" type="number" value={data.display_order} onChange={e=>update('display_order',e.target.value)}/></div>
        <label className="block space-y-2"><span className="text-sm font-semibold">Short description</span><textarea value={data.description} onChange={e=>update('description',e.target.value)} maxLength={1200} rows={3} className="w-full rounded-xl border border-surface-300 bg-white p-3 text-sm dark:border-surface-700 dark:bg-surface-950"/></label>
        <div><label className="mb-2 block text-sm font-semibold">Cover photo (JPG, PNG or WEBP; max 5 MB)</label><label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-surface-300 p-4 dark:border-surface-700"><ImagePlus size={22}/><span className="text-sm">{data.image?.name || 'Choose cover image'}</span><input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={e=>{const file=e.target.files?.[0];if(file){update('image',file);setImagePreview(URL.createObjectURL(file));}}}/></label>{imagePreview&&<img src={imagePreview} alt="Diet cover preview" className="mt-3 h-40 w-full rounded-xl object-cover"/>}</div>
        <div className="space-y-3"><div className="flex items-center justify-between"><h3 className="font-bold">Meal schedule</h3><Button type="button" size="sm" variant="outline" onClick={addMeal}><Plus size={14}/> Add meal</Button></div>{data.meals.map((meal,index)=><div key={index} className="space-y-3 rounded-xl border border-surface-200 p-4 dark:border-white/10"><div className="flex items-center justify-between"><b className="text-sm">Meal {index+1}</b>{data.meals.length>1&&<button type="button" onClick={()=>removeMeal(index)} className="text-red-500"><Trash2 size={16}/></button>}</div><div className="grid gap-3 sm:grid-cols-2"><Input label="Meal name *" value={meal.name} onChange={e=>updateMeal(index,'name',e.target.value)} required placeholder="Breakfast"/><Input label="Suggested time (optional)" value={meal.time} onChange={e=>updateMeal(index,'time',e.target.value)} placeholder="e.g. Morning"/></div><div><label className="mb-2 block text-sm font-medium">Food items (one per line) *</label><textarea value={meal.foods.join('\n')} onChange={e=>updateMeal(index,'foods',e.target.value.split('\n'))} rows={3} required placeholder={'Food item and serving\nAnother food item'} className="w-full rounded-xl border border-surface-300 bg-white p-3 text-sm dark:border-surface-700 dark:bg-surface-950"/></div><Input label="Meal notes (optional)" value={meal.notes} onChange={e=>updateMeal(index,'notes',e.target.value)} placeholder="Optional general note"/></div>)}</div>
        <label className="block space-y-2"><span className="text-sm font-semibold">Additional notes</span><textarea value={data.additional_notes} onChange={e=>update('additional_notes',e.target.value)} rows={3} maxLength={2000} className="w-full rounded-xl border border-surface-300 bg-white p-3 text-sm dark:border-surface-700 dark:bg-surface-950"/></label>
        <Input label="Reviewed by (qualified professional, optional)" value={data.reviewed_by} onChange={e=>update('reviewed_by',e.target.value)} placeholder="Name / qualification"/>
        <label className="flex items-start gap-3 rounded-xl bg-surface-100 p-3 text-sm dark:bg-white/[0.04]"><input type="checkbox" checked={data.is_published} onChange={e=>update('is_published',e.target.checked)} className="mt-1"/><span><b>Publish this diet plan</b><span className="mt-1 block text-xs text-surface-500">If unchecked, only admins can see it. Published plans appear on the public website.</span></span></label>
        <p className="rounded-xl border border-amber-300/40 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">Health note: Publish only content reviewed by an appropriately qualified professional. This general information is not a personalised medical diet or a substitute for professional advice.</p>
        {error&&<p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-surface-200 pt-4 dark:border-white/10"><Button type="button" variant="ghost" onClick={()=>setFormOpen(false)}>Cancel</Button><Button disabled={saving}><Save size={15}/>{saving?'Saving…':'Save Diet Plan'}</Button></div>
      </form></div></div>}
    {view&&<div className="fixed inset-0 z-[125] flex items-center justify-center bg-black/60 p-3"><div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 dark:bg-[#11131b]">{view.cover_image?.url&&<img src={view.cover_image.url} alt={view.title} className="mb-4 max-h-64 w-full rounded-xl object-cover"/>}<div className="flex justify-between gap-3"><div><h2 className="text-xl font-extrabold">{view.title}</h2><p className="text-sm text-surface-500">{typeLabel(view.diet_type)} · {view.duration_days} days</p></div><button onClick={()=>setView(null)} aria-label="Close"><X/></button></div><p className="my-4 text-sm">{view.description}</p>{view.meals?.map((m,i)=><div key={m._id||i} className="mb-3 rounded-xl border border-surface-200 p-3 dark:border-white/10"><b>{m.name}</b>{m.time&&<span className="ml-2 text-xs text-surface-500">{m.time}</span>}<ul className="mt-2 list-disc pl-5 text-sm">{m.foods.map((food,j)=><li key={j}>{food}</li>)}</ul>{m.notes&&<p className="mt-2 text-xs text-surface-500">{m.notes}</p>}</div>)}{view.additional_notes&&<p className="text-sm">{view.additional_notes}</p>}</div></div>}
  </div>;
}
