import { useCallback, useEffect, useState } from 'react';
import { Search, FileDown, ChevronLeft, ChevronRight, MessageCircle, ArrowLeft, CalendarDays, ReceiptText } from 'lucide-react';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import EmptyState from '@/components/ui/EmptyState';
import { offlineReceiptService } from '@/services/offlineReceiptService';
import { formatCurrency, formatDate } from '@/utils/formatters';

const money = (value) => formatCurrency(Number(value || 0));
const date = (value) => value ? formatDate(value) : '—';
const phoneDigits = (value = '') => String(value).replace(/\D/g, '').replace(/^0/, '').replace(/^91(?=\d{10}$)/, '');
const safeName = (value = 'member') => String(value).replace(/[^a-z0-9-_]/gi, '-');
const paymentLabel = (value) => String(value || 'cash').replaceAll('_', ' ').toUpperCase();

function Status({ value }) {
  const tone = value === 'paid' ? 'success' : value === 'partial' ? 'warning' : 'neutral';
  return <Badge tone={tone}>{value || 'due'}</Badge>;
}

function createReceiptPdf(receipt, member) {
  const isAdmission = receipt.membership_type === 'initial';
  const payments = receipt.payment_history || [];
  const finalAmount = Number(receipt.final_amount ?? (Number(receipt.plan_price_snapshot || 0) - Number(receipt.discount_amount || 0)));
  const lines = [
    { text: 'HEAVEN GYM', size: 22, bold: true, color: [255, 255, 255] },
    { text: isAdmission ? 'OFFLINE ADMISSION RECEIPT' : 'OFFLINE MEMBERSHIP RENEWAL RECEIPT', size: 12, bold: true, color: [235, 245, 239] },
    { text: 'OFFICIAL MEMBERSHIP PAYMENT RECORD', size: 8, color: [215, 230, 220] },
    { gap: 18 },
    { text: 'RECEIPT DETAILS', size: 11, bold: true, color: [25, 55, 45] },
    { text: 'Receipt number: ' + (receipt.receipt_no || 'N/A'), size: 10 },
    { text: 'Receipt date: ' + date(receipt.receipt_date || receipt.createdAt || receipt.start_date), size: 10 },
    { text: 'Receipt type: ' + (isAdmission ? 'Admission' : 'Renewal'), size: 10 },
    { gap: 14 },
    { text: 'MEMBER DETAILS', size: 11, bold: true, color: [25, 55, 45] },
    { text: 'Name: ' + (member.full_name || 'N/A'), size: 10 },
    { text: 'Member ID: ' + (member.member_id || receipt.member_id || 'N/A'), size: 10 },
    { text: 'Phone: ' + (member.phone || 'N/A'), size: 10 },
    { text: 'Email: ' + (member.email || 'N/A'), size: 10 },
    { gap: 14 },
    { text: 'MEMBERSHIP DETAILS', size: 11, bold: true, color: [25, 55, 45] },
    { text: 'Plan: ' + (receipt.plan_name_snapshot || 'N/A'), size: 10 },
    { text: 'Duration: ' + Number(receipt.duration_days || 0) + ' days', size: 10 },
    { text: 'Membership period: ' + date(receipt.start_date) + ' to ' + date(receipt.end_date), size: 10 },
    { gap: 14 },
    { text: 'PAYMENT SUMMARY', size: 11, bold: true, color: [25, 55, 45] },
    { text: 'Plan price: ' + money(receipt.plan_price_snapshot), size: 10 },
    { text: 'Discount: -' + money(receipt.discount_amount), size: 10 },
    { text: 'Final membership amount: ' + money(finalAmount), size: 10, bold: true },
    { text: 'Total received: ' + money(receipt.total_paid ?? receipt.advance_paid), size: 10 },
    { text: 'Outstanding due: ' + money(receipt.amount_due), size: 10 },
    { text: 'Payment status: ' + String(receipt.payment_status || 'due').toUpperCase(), size: 10, bold: true },
    { gap: 14 },
    { text: 'PAYMENT HISTORY', size: 11, bold: true, color: [25, 55, 45] },
    ...(payments.length ? payments.slice(-8).map((payment, index) => ({
      text: (index + 1) + '. ' + money(payment.amount) + ' | ' + paymentLabel(payment.method) + ' | ' + date(payment.received_at) + ' | ' + (payment.receipt_no || '—'),
      size: 8,
    })) : [{ text: 'No payment entries recorded.', size: 9 }]),
    { gap: 14 },
    { text: 'Thank you for choosing Heaven Gym.', size: 10, bold: true, color: [25, 55, 45] },
    { text: 'Please keep this receipt for your records.', size: 8, color: [115, 125, 120] },
  ];

  const toPdfText = (value) => String(value).normalize('NFKD').replace(/[^\x20-\x7E]/g, '-').replace(/([\\()])/g, '\\$1');
  const commands = [
    '0.96 0.97 0.95 rg 0 0 595 842 re f',
    '1 1 1 rg 38 38 519 766 re f',
    '0.10 0.22 0.18 rg 38 710 519 94 re f',
  ];
  let y = 775;
  for (const line of lines) {
    if (line.gap) { y -= line.gap; continue; }
    const color = (line.color || [45, 55, 50]).map((value) => (value / 255).toFixed(3)).join(' ');
    commands.push(color + ' rg BT /' + (line.bold ? 'F2' : 'F1') + ' ' + line.size + ' Tf 58 ' + y + ' Td (' + toPdfText(line.text) + ') Tj ET');
    y -= line.size >= 18 ? 30 : line.size >= 12 ? 20 : 17;
  }
  commands.push('0.10 0.22 0.18 RG 1 w 58 88 m 537 88 l S');
  commands.push('0.45 0.50 0.47 rg BT /F1 8 Tf 58 70 Td (HEAVEN GYM | OFFLINE MEMBERSHIP RECEIPT) Tj ET');

  const encoder = new TextEncoder();
  const stream = commands.join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
    '<< /Length ' + encoder.encode(stream).length + ' >>\nstream\n' + stream + '\nendstream',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(encoder.encode(pdf).length);
    pdf += (index + 1) + ' 0 obj\n' + object + '\nendobj\n';
  });
  const xrefOffset = encoder.encode(pdf).length;
  pdf += 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n';
  offsets.slice(1).forEach((offset) => { pdf += String(offset).padStart(10, '0') + ' 00000 n \n'; });
  pdf += 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xrefOffset + '\n%%EOF\n';
  return new Blob([encoder.encode(pdf)], { type: 'application/pdf' });
}

export default function AdminOfflineReceipts() {
  const [members, setMembers] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState(null);
  const [history, setHistory] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadMembers = useCallback(async () => {
    setLoadingMembers(true);
    setError('');
    try {
      const result = await offlineReceiptService.listMembers({ q, page, limit });
      setMembers(result.rows || []);
      setTotal(result.total || 0);
      setPages(Math.max(1, result.pages || 1));
    } catch (e) {
      setError(e?.response?.data?.error || 'Could not load offline admission members');
    } finally {
      setLoadingMembers(false);
    }
  }, [q, page, limit]);

  useEffect(() => {
    const timer = setTimeout(loadMembers, 250);
    return () => clearTimeout(timer);
  }, [loadMembers]);

  const openMember = async (member) => {
    setSelected(member);
    setHistory([]);
    setNotice('');
    setError('');
    setLoadingHistory(true);
    try {
      const result = await offlineReceiptService.getMemberHistory(member._id);
      setSelected(result.member || member);
      setHistory(result.rows || []);
    } catch (e) {
      setError(e?.response?.data?.error || 'Could not load this member receipt history');
    } finally {
      setLoadingHistory(false);
    }
  };

  function backToMembers() {
    setSelected(null);
    setHistory([]);
    setError('');
    setNotice('');
  }

  function shareReceipt(receipt) {
    try {
      const member = selected || {};
      const phone = phoneDigits(member.phone);
      const blob = createReceiptPdf(receipt, member);
      const fileName = 'Heaven-Gym-' + safeName(member.full_name) + '-' + safeName(receipt.receipt_no || 'receipt') + '.pdf';
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);

      if (!phone || phone.length !== 10) {
        setNotice('PDF download ho gayi. Member ka valid 10-digit WhatsApp number nahi mila.');
        return;
      }
      const kind = receipt.membership_type === 'initial' ? 'admission' : 'membership renewal';
      const message = 'Hello ' + (member.full_name || 'Member') + ',\n\nHeaven Gym ki taraf se aapki offline ' + kind + ' receipt (' + receipt.receipt_no + ') share kar rahe hain. Kripya attached PDF check karein.\n\nRegards,\nHeaven Gym Team';
      const whatsappWindow = window.open('https://wa.me/91' + phone + '?text=' + encodeURIComponent(message), '_blank');
      if (!whatsappWindow) {
        setNotice('PDF download ho gayi, lekin browser ne WhatsApp popup block kar diya. Popups allow karke dobara try karein.');
        return;
      }
      setNotice('Receipt PDF download ho gayi aur member ka WhatsApp chat open ho gaya. Downloaded PDF ko chat mein manually attach karke Send karein.');
    } catch {
      setError('Receipt PDF create nahi ho payi. Dobara try karein.');
    }
  }

  return <div className="space-y-6">
    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div>
        <p className="text-sm text-surface-500">Offline admissions ke member-wise receipt records</p>
        <h2 className="mt-1 font-display text-2xl font-extrabold">Offline Receipts</h2>
      </div>
      {selected && <Button variant="outline" onClick={backToMembers}><ArrowLeft size={15} /> All offline members</Button>}
    </div>

    {!selected && <>
      <Card className="p-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div><h3 className="font-bold">Offline Admission Members</h3><p className="mt-1 text-xs text-surface-500">{total} members</p></div>
          <div className="relative w-full sm:max-w-md">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-400" />
            <input value={q} onChange={(event) => { setQ(event.target.value); setPage(1); }} placeholder="Search name, phone, email or member ID" className="w-full rounded-xl border border-surface-300 bg-white py-3 pl-10 pr-3 text-sm dark:border-surface-700 dark:bg-surface-950" />
          </div>
        </div>
      </Card>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>}
      {loadingMembers ? <Card><p className="p-10 text-center text-sm text-surface-500">Loading offline members…</p></Card> : members.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {members.map((member) => <button key={member._id} onClick={() => openMember(member)} className="rounded-2xl border border-surface-200 bg-white p-4 text-left transition hover:border-brand-400 hover:shadow-md dark:border-surface-800 dark:bg-surface-900">
            <div className="flex items-start justify-between gap-2"><div><p className="font-bold">{member.full_name}</p><p className="mt-1 text-xs text-surface-500">{member.phone}</p></div><Badge>{member.status || 'offline'}</Badge></div>
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-surface-100 pt-3 text-xs dark:border-surface-800">
              <div><span className="text-surface-500">Member ID</span><p className="mt-1 font-semibold">{member.member_id}</p></div>
              <div><span className="text-surface-500">Admission date</span><p className="mt-1 font-semibold">{date(member.admission_date || member.createdAt)}</p></div>
            </div>
            <p className="mt-3 text-xs font-bold text-brand-600">View all receipts →</p>
          </button>)}
        </div>
      ) : <EmptyState title="No offline admission members found" description="Offline admission users will appear here." />}
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-surface-500">
        <span>{total ? 'Showing ' + ((page - 1) * limit + 1) + '–' + Math.min(page * limit, total) + ' of ' + total : '0 members'}</span>
        <div className="flex items-center gap-2">
          <select value={limit} onChange={(event) => { setLimit(Number(event.target.value)); setPage(1); }} className="rounded-lg border border-surface-300 bg-white px-2 py-2 dark:border-surface-700 dark:bg-surface-950"><option value={10}>10 / page</option><option value={20}>20 / page</option><option value={50}>50 / page</option></select>
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}><ChevronLeft size={14} /> Prev</Button>
          <span>{page} / {pages}</span>
          <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next <ChevronRight size={14} /></Button>
        </div>
      </div>
    </>}

    {selected && <>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h3 className="text-lg font-bold">{selected.full_name}</h3><p className="mt-1 text-sm text-surface-500">{selected.phone} · {selected.member_id}</p><p className="mt-1 text-xs text-surface-500">{selected.email || 'Email not provided'} · Admission: {date(selected.admission_date || selected.createdAt)}</p></div>
          <Badge>{history.length} receipt(s)</Badge>
        </div>
      </Card>
      {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">{notice}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>}
      <div className="flex items-center justify-between"><div><h3 className="font-display text-lg font-bold">Complete Receipt History</h3><p className="text-xs text-surface-500">Admission se latest renewal tak chronological order mein</p></div><span className="text-xs text-surface-500"><CalendarDays size={14} className="mr-1 inline" /> Oldest first</span></div>
      {loadingHistory ? <Card><p className="p-10 text-center text-sm text-surface-500">Loading complete receipt history…</p></Card> : history.length ? (
        <div className="space-y-4">
          {history.map((receipt, index) => {
            const isAdmission = receipt.membership_type === 'initial';
            const payments = receipt.payment_history || [];
            const finalAmount = receipt.final_amount ?? (Number(receipt.plan_price_snapshot || 0) - Number(receipt.discount_amount || 0));
            return <Card key={receipt._id || receipt.receipt_no} className="overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-surface-200 pb-4 dark:border-surface-800">
                <div className="flex items-start gap-3"><div className="rounded-xl bg-surface-100 p-2 dark:bg-white/[0.05]"><ReceiptText size={20} /></div><div><div className="flex flex-wrap items-center gap-2"><h4 className="font-bold">{isAdmission ? 'Admission Receipt' : 'Renewal Receipt'} #{index + 1}</h4><Badge tone={isAdmission ? 'info' : 'neutral'}>{isAdmission ? 'Admission' : 'Renewal'}</Badge><Status value={receipt.payment_status} /></div><p className="mt-1 font-mono text-xs text-surface-500">{receipt.receipt_no}</p><p className="mt-1 text-xs text-surface-500">Receipt created: {date(receipt.receipt_date || receipt.createdAt || receipt.start_date)}</p></div></div>
                <Button size="sm" onClick={() => shareReceipt(receipt)}><FileDown size={14} /><MessageCircle size={14} /> PDF + WhatsApp</Button>
              </div>
              <div className="grid gap-4 pt-4 sm:grid-cols-2 lg:grid-cols-4">
                <div><p className="text-xs text-surface-500">Plan</p><p className="mt-1 font-semibold">{receipt.plan_name_snapshot || '—'}</p><p className="text-xs text-surface-500">{receipt.duration_days || 0} days</p></div>
                <div><p className="text-xs text-surface-500">Membership period</p><p className="mt-1 font-semibold">{date(receipt.start_date)}</p><p className="text-xs text-surface-500">to {date(receipt.end_date)}</p></div>
                <div><p className="text-xs text-surface-500">Final amount</p><p className="mt-1 font-semibold">{money(finalAmount)}</p><p className="text-xs text-surface-500">Plan {money(receipt.plan_price_snapshot)} · Discount {money(receipt.discount_amount)}</p></div>
                <div><p className="text-xs text-surface-500">Paid / Outstanding</p><p className="mt-1 font-semibold text-emerald-600">{money(receipt.total_paid ?? receipt.advance_paid)} paid</p><p className="text-xs text-amber-600">{money(receipt.amount_due)} due</p></div>
              </div>
              <div className="mt-4 rounded-xl bg-surface-50 p-3 dark:bg-white/[0.03]">
                <div className="mb-2 flex items-center justify-between"><p className="text-sm font-semibold">Payment history</p><span className="text-xs text-surface-500">{payments.length} payment(s)</span></div>
                {payments.length ? <div className="space-y-2">{payments.map((payment, paymentIndex) => <div key={payment._id || payment.receipt_no || paymentIndex} className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-200 pt-2 first:border-0 first:pt-0 dark:border-surface-700"><div><p className="text-sm font-medium">{money(payment.amount)} · {paymentLabel(payment.method)}</p><p className="text-xs text-surface-500">{date(payment.received_at)} · {payment.receipt_no || 'No payment reference'}</p></div><span className="text-xs text-surface-500">{payment.type ? paymentLabel(payment.type) : 'Payment received'}</span></div>)}</div> : <p className="text-xs text-surface-500">No separate payment entries recorded for this membership.</p>}
              </div>
            </Card>;
          })}
        </div>
      ) : <EmptyState title="No receipt history found" description="This offline member has no admission or renewal receipt records yet." />}
    </>}
  </div>;
}
