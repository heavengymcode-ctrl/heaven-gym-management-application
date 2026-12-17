import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Eye, ChevronLeft, ChevronRight, X, Wallet, RefreshCw, Phone, MessageCircle, CalendarClock } from 'lucide-react';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import EmptyState from '@/components/ui/EmptyState';
import { offlineAdmissionService } from '@/services/offlineAdmissionService';
import { membershipPlanService } from '@/services/membershipPlanService';
import { formatCurrency } from '@/utils/formatters';

const money = (n) => formatCurrency(Number(n || 0));
const date = (v) => v ? new Date(v).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const daysLabel = (n, status) => status === 'scheduled' ? 'Upcoming' : status === 'expired' ? 'Expired' : n === 0 ? 'Expires today' : `${n} days left`;
const phoneDigits = (phone = '') => String(phone).replace(/\D/g, '').replace(/^0/, '').replace(/^91(?=\d{10}$)/, '');
function Status({ value }) {
  const tone = value === 'active' || value === 'paid' ? 'success' : value === 'partial' || value === 'scheduled' ? 'warning' : 'neutral';
  return <Badge tone={tone}>{value || '—'}</Badge>;
}

export default function AdminOfflineMembershipRenewals() {
  const [rows, setRows] = useState([]), [total, setTotal] = useState(0), [pages, setPages] = useState(1);
  const [page, setPage] = useState(1), [limit, setLimit] = useState(10), [q, setQ] = useState('');
  const [status, setStatus] = useState('all'), [pay, setPay] = useState('all'), [expiry, setExpiry] = useState('all');
  const [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [plans, setPlans] = useState([]), [details, setDetails] = useState(null), [detailsLoading, setDetailsLoading] = useState(false);
  const [renewOpen, setRenewOpen] = useState(false), [planId, setPlanId] = useState(''), [discount, setDiscount] = useState('0'), [advance, setAdvance] = useState('0');
  const [method, setMethod] = useState('cash'), [note, setNote] = useState(''), [renewError, setRenewError] = useState(''), [renewSaving, setRenewSaving] = useState(false);
  const [collectTarget, setCollectTarget] = useState(null), [collectAmount, setCollectAmount] = useState(''), [collectMethod, setCollectMethod] = useState('cash'), [collectNote, setCollectNote] = useState(''), [collectError, setCollectError] = useState(''), [collectSaving, setCollectSaving] = useState(false);

  const selectedPlan = useMemo(() => plans.find((p) => p._id === planId), [plans, planId]);
  const discountNumber = Number(discount);
  const advanceNumber = Number(advance);
  const renewalFinalAmount = Math.max(0, Number(selectedPlan?.price || 0) - (Number.isFinite(discountNumber) ? discountNumber : 0));
  const renewalDue = Math.max(0, renewalFinalAmount - (Number.isFinite(advanceNumber) ? advanceNumber : 0));
  const orderedTerms = useMemo(() => [...(details?.terms || [])].sort((a, b) => new Date(a.start_date) - new Date(b.start_date)), [details]);
  const latestTerm = orderedTerms.at(-1);
  const previewStart = latestTerm && new Date(latestTerm.end_date) >= new Date() ? new Date(latestTerm.end_date) : new Date();
  const previewEnd = selectedPlan ? (() => { const d = new Date(previewStart); d.setDate(d.getDate() + Number(selectedPlan.duration_days)); return d; })() : null;

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const result = await offlineAdmissionService.listRenewals({ q, status, payment_status: pay, expiry, page, limit });
      setRows(result.rows || []); setTotal(result.total || 0); setPages(Math.max(1, result.pages || 1));
    } catch (e) { setError(e?.response?.data?.error || 'Could not load offline membership renewals'); }
    finally { setLoading(false); }
  }, [q, status, pay, expiry, page, limit]);

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  useEffect(() => { membershipPlanService.getAll().then((data) => setPlans((data || []).filter((p) => p.is_active !== false))).catch(() => setError('Could not load membership plans')); }, []);

  async function openDetails(id) {
    setDetails(null); setDetailsLoading(true);
    try { setDetails(await offlineAdmissionService.getRenewalDetails(id)); }
    catch (e) { setError(e?.response?.data?.error || 'Could not load member details'); }
    finally { setDetailsLoading(false); }
  }
  function openRenewal() {
    setPlanId(plans[0]?._id || ''); setDiscount('0'); setAdvance('0'); setMethod('cash'); setNote(''); setRenewError(''); setRenewOpen(true);
  }
  async function submitRenewal(e) {
    e.preventDefault(); setRenewError('');
    if (!planId) return setRenewError('Select a membership plan');
    if (!Number.isFinite(discountNumber) || discountNumber < 0 || discountNumber > Number(selectedPlan?.price || 0) || Math.round(discountNumber * 100) !== discountNumber * 100) return setRenewError('Discount must be between ₹0 and plan price');
    if (!Number.isFinite(advanceNumber) || advanceNumber < 0 || advanceNumber > renewalFinalAmount || Math.round(advanceNumber * 100) !== advanceNumber * 100) return setRenewError('Advance cannot exceed final membership amount after discount');
    setRenewSaving(true);
    try {
      await offlineAdmissionService.renew(details.admission._id, { plan_id: planId, discount_amount: discountNumber, advance_paid: advanceNumber, payment_method: method, note });
      setRenewOpen(false); await openDetails(details.admission._id); await load();
    } catch (e) { setRenewError(e?.response?.data?.error || 'Membership renewal failed'); }
    finally { setRenewSaving(false); }
  }
  function openCollect(term) {
    setCollectTarget(term); setCollectAmount(String(Number(term.amount_due || 0))); setCollectMethod('cash'); setCollectNote(''); setCollectError('');
  }
  async function submitCollect(e) {
    e.preventDefault(); setCollectError('');
    const amount = Number(collectAmount), due = Number(collectTarget?.amount_due || 0);
    if (!Number.isFinite(amount) || amount <= 0) return setCollectError('Enter a valid payment amount');
    if (amount > due) return setCollectError('Payment cannot exceed outstanding due');
    setCollectSaving(true);
    try {
      await offlineAdmissionService.collectMembershipDue(details.admission._id, collectTarget._id, { amount, payment_method: collectMethod, note: collectNote });
      setCollectTarget(null); await openDetails(details.admission._id); await load();
    } catch (e) { setCollectError(e?.response?.data?.error || 'Could not record payment'); }
    finally { setCollectSaving(false); }
  }

  const phone = details?.admission?.phone || '';
  const whatsapp = phoneDigits(phone);
  const waMessage = encodeURIComponent(`Namaste ${details?.admission?.full_name || ''}, Heaven Gym ki taraf se aapki membership ke sambandh mein sampark kar rahe hain.`);

  return <div className="space-y-6">
    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div><p className="text-sm text-surface-500">Manage renewals for walk-in members</p><h2 className="mt-1 font-display text-2xl font-extrabold">Offline Membership Renewal</h2></div>
      <div className="rounded-xl bg-surface-100 px-4 py-2 text-sm dark:bg-white/[0.04]"><b>{total}</b> offline members</div>
    </div>
    <Card className="p-4">
      <div className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_170px_170px_160px_120px]">
        <div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-400"/><input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search name, phone, email, member ID" className="w-full rounded-xl border border-surface-300 bg-white py-3 pl-10 pr-3 text-sm dark:border-surface-700 dark:bg-surface-950"/></div>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="rounded-xl border border-surface-300 bg-white px-3 py-3 text-sm dark:border-surface-700 dark:bg-surface-950"><option value="all">All membership status</option><option value="active">Active</option><option value="expiring_7">Expires in 7 days</option><option value="expiring_30">Expires in 30 days</option><option value="expired">Expired</option><option value="scheduled">Upcoming renewal</option></select>
        <select value={pay} onChange={(e) => { setPay(e.target.value); setPage(1); }} className="rounded-xl border border-surface-300 bg-white px-3 py-3 text-sm dark:border-surface-700 dark:bg-surface-950"><option value="all">All payment status</option><option value="paid">Paid</option><option value="partial">Partial</option><option value="due">Due</option></select>
        <select value={expiry} onChange={(e) => { setExpiry(e.target.value); setPage(1); }} className="rounded-xl border border-surface-300 bg-white px-3 py-3 text-sm dark:border-surface-700 dark:bg-surface-950"><option value="all">All expiry dates</option><option value="today">Expires today</option><option value="7">Within 7 days</option><option value="30">Within 30 days</option><option value="expired">Already expired</option></select>
        <select value={limit} onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }} className="rounded-xl border border-surface-300 bg-white px-3 py-3 text-sm dark:border-surface-700 dark:bg-surface-950"><option value={10}>10 / page</option><option value={20}>20 / page</option><option value={50}>50 / page</option></select>
      </div>
    </Card>
    {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>}
    <Card className="overflow-hidden">
      {loading ? <p className="p-10 text-center text-sm text-surface-500">Loading offline memberships…</p> : !rows.length ? <EmptyState title="No offline memberships found" description="Try changing filters or create an offline admission first."/> : <div className="overflow-x-auto"><table className="w-full min-w-[980px] text-left text-sm"><thead className="bg-surface-100 text-xs uppercase text-surface-500 dark:bg-white/[0.04]"><tr>{['Member','Member ID','Current / next plan','Membership end','Remaining','Payment','Status',''].map((x) => <th key={x} className="px-4 py-4">{x}</th>)}</tr></thead><tbody className="divide-y divide-surface-200 dark:divide-white/[0.06]">{rows.map((r) => <tr key={r._id}>
        <td className="px-4 py-4 font-semibold">{r.full_name}<p className="text-xs font-normal text-surface-500">{r.phone}</p></td>
        <td className="px-4 py-4 font-mono text-xs">{r.member_id}</td>
        <td className="px-4 py-4">{r.current?.plan_name_snapshot}<p className="text-xs text-surface-500">{r.upcoming ? `Next: ${r.upcoming.plan_name_snapshot}` : `${r.current?.duration_days || 0} days plan`}</p></td>
        <td className="px-4 py-4">{date(r.current?.end_date)}{r.upcoming&&<p className="text-xs text-surface-500">Renewal starts {date(r.upcoming.start_date)}</p>}</td>
        <td className="px-4 py-4 font-semibold">{daysLabel(r.remaining_days,r.membership_status)}</td>
        <td className="px-4 py-4"><Status value={r.current?.payment_status}/><p className="text-xs text-amber-600">Due {money(r.current?.amount_due)}</p></td>
        <td className="px-4 py-4"><Status value={r.membership_status}/></td>
        <td className="px-4 py-4"><Button size="sm" variant="outline" onClick={() => openDetails(r._id)}><Eye size={15}/> View</Button></td>
      </tr>)}</tbody></table></div>}
      {!loading && total > 0 && <div className="flex flex-col items-center justify-between gap-3 border-t border-surface-200 px-4 py-3 text-sm dark:border-white/[0.06] sm:flex-row"><p className="text-surface-500">Showing {(page-1)*limit+1}–{Math.min(page*limit,total)} of {total}</p><div className="flex items-center gap-2"><Button size="sm" variant="outline" disabled={page<=1} onClick={() => setPage((p) => p-1)}><ChevronLeft size={15}/> Previous</Button><span>{page} / {pages}</span><Button size="sm" variant="outline" disabled={page>=pages} onClick={() => setPage((p) => p+1)}>Next <ChevronRight size={15}/></Button></div></div>}
    </Card>

    {(details || detailsLoading) && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-3"><div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#11131b]">
      {detailsLoading ? <p className="p-8 text-center">Loading member details…</p> : <>
        <div className="mb-5 flex items-start justify-between"><div><h3 className="text-xl font-extrabold">{details.admission.full_name}</h3><p className="text-xs text-surface-500">{details.admission.member_id} · Offline member</p></div><button onClick={() => setDetails(null)} aria-label="Close"><X size={18}/></button></div>
        <div className="mb-4 flex flex-wrap gap-2"><a href={`tel:${details.admission.phone}`} className="inline-flex items-center gap-2 rounded-xl bg-surface-100 px-3 py-2 text-sm font-semibold dark:bg-white/[0.06]"><Phone size={15}/> Call</a>{whatsapp && <a href={`https://wa.me/${whatsapp}?text=${waMessage}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-surface-100 px-3 py-2 text-sm font-semibold dark:bg-white/[0.06]"><MessageCircle size={15}/> WhatsApp</a>}</div>
        <div className="grid gap-3 sm:grid-cols-2"><Info label="Phone" value={details.admission.phone}/><Info label="Email" value={details.admission.email||'—'}/><Info label="Address" value={details.admission.address||'—'}/><Info label="Emergency contact" value={details.admission.emergency_contact_name ? `${details.admission.emergency_contact_name} · ${details.admission.emergency_contact_phone}` : '—'}/></div>
        <div className="mt-5 rounded-xl border border-surface-200 p-4 dark:border-white/10"><div className="mb-3 flex items-center justify-between"><h4 className="font-bold">Current membership</h4><Status value={details.membership_status}/></div><div className="grid gap-3 sm:grid-cols-3"><Info label="Plan" value={details.current.plan_name_snapshot}/><Info label="Plan price" value={money(details.current.plan_price_snapshot)}/><Info label="Duration" value={`${details.current.duration_days} days`}/><Info label="Start" value={date(details.current.start_date)}/><Info label="End" value={date(details.current.end_date)}/><Info label="Remaining" value={daysLabel(details.remaining_days,details.membership_status)}/><Info label="Total paid" value={money(details.current.total_paid ?? details.current.advance_paid)}/><Info label="Due" value={money(details.current.amount_due)}/><Info label="Payment status" value={details.current.payment_status}/></div>
          {Number(details.current.amount_due)>0&&details.current._id&&<div className="mt-4"><Button onClick={() => openCollect(details.current)}><Wallet size={15}/> Collect Due</Button></div>}
        </div>
        {details.upcoming&&<div className="mt-4 rounded-xl bg-amber-50 p-4 dark:bg-amber-500/10"><div className="flex items-center gap-2 font-bold"><CalendarClock size={16}/> Upcoming renewal</div><div className="mt-2 grid gap-2 sm:grid-cols-3"><Info label="Plan" value={details.upcoming.plan_name_snapshot}/><Info label="Starts" value={date(details.upcoming.start_date)}/><Info label="Ends" value={date(details.upcoming.end_date)}/><Info label="Due" value={money(details.upcoming.amount_due)}/><Info label="Payment status" value={details.upcoming.payment_status}/></div>{Number(details.upcoming.amount_due)>0&&<div className="mt-3"><Button size="sm" onClick={() => openCollect(details.upcoming)}><Wallet size={14}/> Collect upcoming renewal due</Button></div>}</div>}
        <div className="mt-5"><h4 className="mb-3 font-bold">Membership history</h4>{orderedTerms.length?<div className="space-y-3">{orderedTerms.map((t,i)=><div key={t._id||i} className="rounded-xl bg-surface-100 p-4 dark:bg-white/[0.04]"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold">{t.membership_type==='initial'?'Admission membership':`Renewal #${i}`} · {t.plan_name_snapshot}</p><p className="text-xs text-surface-500">{date(t.start_date)} – {date(t.end_date)} · {t.duration_days} days</p></div><Status value={t.payment_status}/></div><div className="mt-2 grid gap-2 sm:grid-cols-4"><Info label="Price" value={money(t.plan_price_snapshot)}/><Info label="Discount" value={money(t.discount_amount)}/><Info label="Final amount" value={money(t.final_amount ?? (Number(t.plan_price_snapshot || 0) - Number(t.discount_amount || 0)))}/><Info label="Paid" value={money(t.total_paid??t.advance_paid)}/><Info label="Due" value={money(t.amount_due)}/><Info label="Status" value={t.status}/></div>{(t.payment_history||[]).length>0&&<div className="mt-3 space-y-1">{t.payment_history.map((p,j)=><p key={p.receipt_no||j} className="text-xs text-surface-500">{p.receipt_no} · {date(p.received_at)} · {p.type?.replaceAll('_',' ')} · {money(p.amount)} · {p.method}</p>)}</div>}</div>)}</div>:<p className="text-sm text-surface-500">No membership history recorded yet.</p>}</div>
        <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-surface-200 pt-4 dark:border-white/10"><Button variant="outline" onClick={() => setDetails(null)}>Close</Button><Button onClick={openRenewal}><RefreshCw size={15}/> Renew Membership</Button></div>
      </>}
    </div></div>}

    {renewOpen&&details&&<div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-3"><div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#11131b]"><div className="mb-5 flex items-start justify-between"><div><h3 className="text-xl font-extrabold">Renew Membership</h3><p className="text-sm text-surface-500">{details.admission.full_name} · {details.admission.member_id}</p></div><button onClick={() => setRenewOpen(false)} aria-label="Close"><X size={18}/></button></div><form onSubmit={submitRenewal} className="space-y-4"><label className="block space-y-2"><span className="text-sm font-medium">Membership plan *</span><select required value={planId} onChange={(e) => setPlanId(e.target.value)} className="w-full rounded-xl border border-surface-300 bg-white px-3 py-3 text-sm dark:border-surface-700 dark:bg-surface-950"><option value="">Select plan</option>{plans.map((p) => <option key={p._id} value={p._id}>{p.name} · {money(p.price)} · {p.duration_days} days</option>)}</select></label><div className="grid gap-3 sm:grid-cols-3"><label className="block space-y-2"><span className="text-sm font-medium">Discount (₹)</span><input type="number" min="0" max={selectedPlan?.price||0} step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} className="w-full rounded-xl border border-surface-300 bg-white px-3 py-3 text-sm dark:border-surface-700 dark:bg-surface-950"/></label><label className="block space-y-2"><span className="text-sm font-medium">Advance received (₹)</span><input type="number" min="0" max={renewalFinalAmount} step="0.01" value={advance} onChange={(e) => setAdvance(e.target.value)} className="w-full rounded-xl border border-surface-300 bg-white px-3 py-3 text-sm dark:border-surface-700 dark:bg-surface-950"/></label><label className="block space-y-2"><span className="text-sm font-medium">Payment method</span><select value={method} onChange={(e) => setMethod(e.target.value)} className="w-full rounded-xl border border-surface-300 bg-white px-3 py-3 text-sm dark:border-surface-700 dark:bg-surface-950"><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option><option value="other">Other</option></select></label></div><div className="grid grid-cols-2 gap-3 rounded-xl bg-surface-100 p-3 text-sm dark:bg-white/[0.04]"><Info label="Plan price" value={money(selectedPlan?.price)}/><Info label="Discount" value={money(discountNumber)}/><Info label="Final amount" value={money(renewalFinalAmount)}/><Info label="Advance" value={money(advanceNumber)}/><Info label="Due" value={money(renewalDue)}/><Info label="Duration" value={selectedPlan?`${selectedPlan.duration_days} days`:'—'}/><Info label="Renewal starts" value={date(previewStart)}/><Info label="Renewal ends" value={date(previewEnd)}/></div><label className="block space-y-2"><span className="text-sm font-medium">Note (optional)</span><textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} className="w-full rounded-xl border border-surface-300 bg-white px-3 py-3 text-sm dark:border-surface-700 dark:bg-surface-950"/></label>{renewError&&<p className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{renewError}</p>}<div className="flex justify-end gap-2 border-t border-surface-200 pt-4 dark:border-white/10"><Button type="button" variant="outline" onClick={() => setRenewOpen(false)}>Cancel</Button><Button type="submit" loading={renewSaving} disabled={!plans.length}><RefreshCw size={15}/> Confirm renewal</Button></div></form></div></div>}

    {collectTarget&&details&&<div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-3"><div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#11131b]"><div className="mb-5 flex items-start justify-between"><div><h3 className="text-xl font-extrabold">Receive Membership Payment</h3><p className="text-sm text-surface-500">{collectTarget.plan_name_snapshot} · {details.admission.full_name}</p></div><button onClick={() => setCollectTarget(null)} aria-label="Close"><X size={18}/></button></div><div className="mb-4 grid grid-cols-2 gap-3"><Info label="Outstanding due" value={money(collectTarget.amount_due)}/><Info label="Already paid" value={money(collectTarget.total_paid??collectTarget.advance_paid)}/></div><form onSubmit={submitCollect} className="space-y-4"><label className="block space-y-2"><span className="text-sm font-medium">Amount received (₹) *</span><input type="number" min="0.01" max={collectTarget.amount_due} step="0.01" required value={collectAmount} onChange={(e) => setCollectAmount(e.target.value)} className="w-full rounded-xl border border-surface-300 bg-white px-3 py-3 text-sm dark:border-surface-700 dark:bg-surface-950"/></label><label className="block space-y-2"><span className="text-sm font-medium">Payment method *</span><select value={collectMethod} onChange={(e) => setCollectMethod(e.target.value)} className="w-full rounded-xl border border-surface-300 bg-white px-3 py-3 text-sm dark:border-surface-700 dark:bg-surface-950"><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option><option value="other">Other</option></select></label><label className="block space-y-2"><span className="text-sm font-medium">Note (optional)</span><textarea value={collectNote} onChange={(e) => setCollectNote(e.target.value)} maxLength={500} rows={2} className="w-full rounded-xl border border-surface-300 bg-white px-3 py-3 text-sm dark:border-surface-700 dark:bg-surface-950"/></label>{collectError&&<p className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{collectError}</p>}<div className="flex justify-end gap-2 border-t border-surface-200 pt-4 dark:border-white/10"><Button type="button" variant="outline" onClick={() => setCollectTarget(null)}>Cancel</Button><Button type="submit" loading={collectSaving}>Confirm payment</Button></div></form></div></div>}
  </div>;
}

function Info({ label, value }) {
  return <div className="rounded-lg bg-surface-100 p-3 dark:bg-white/[0.04]"><p className="text-xs text-surface-500">{label}</p><p className="mt-1 break-words text-sm font-semibold">{value ?? '—'}</p></div>;
}
