import { useCallback, useEffect, useState } from 'react';
import { Search, FileDown, ChevronLeft, ChevronRight, MessageCircle } from 'lucide-react';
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

function paymentLabel(value) {
  return String(value || 'cash').replaceAll('_', ' ').toUpperCase();
}

function createReceiptPdf(receipt) {
  const member = receipt.admission || {};
  const isAdmission = receipt.membership_type === 'initial';
  const payments = receipt.payment_history || [];
  const finalAmount = Number(receipt.final_amount ?? (Number(receipt.plan_price_snapshot || 0) - Number(receipt.discount_amount || 0)));
  const lines = [
    { text: 'HEAVEN GYM', size: 22, bold: true, color: [255, 255, 255] },
    { text: isAdmission ? 'OFFLINE ADMISSION RECEIPT' : 'OFFLINE MEMBERSHIP RENEWAL RECEIPT', size: 12, bold: true, color: [235, 245, 239] },
    { text: 'OFFICIAL MEMBERSHIP PAYMENT RECORD', size: 8, color: [215, 230, 220] },
    { gap: 18 },
    { text: 'RECEIPT DETAILS', size: 11, bold: true, color: [25, 55, 45] },
    { text: `Receipt number: ${receipt.receipt_no}`, size: 10 },
    { text: `Receipt date: ${date(receipt.receipt_date)}`, size: 10 },
    { text: `Receipt type: ${isAdmission ? 'Admission' : 'Renewal'}`, size: 10 },
    { gap: 14 },
    { text: 'MEMBER DETAILS', size: 11, bold: true, color: [25, 55, 45] },
    { text: `Name: ${member.full_name || 'N/A'}`, size: 10 },
    { text: `Member ID: ${member.member_id || receipt.member_id || 'N/A'}`, size: 10 },
    { text: `Phone: ${member.phone || 'N/A'}`, size: 10 },
    { text: `Email: ${member.email || 'N/A'}`, size: 10 },
    { gap: 14 },
    { text: 'MEMBERSHIP DETAILS', size: 11, bold: true, color: [25, 55, 45] },
    { text: `Plan: ${receipt.plan_name_snapshot || 'N/A'}`, size: 10 },
    { text: `Duration: ${receipt.duration_days || 0} days`, size: 10 },
    { text: `Membership period: ${date(receipt.start_date)} to ${date(receipt.end_date)}`, size: 10 },
    { gap: 14 },
    { text: 'PAYMENT SUMMARY', size: 11, bold: true, color: [25, 55, 45] },
    { text: `Plan price: ${money(receipt.plan_price_snapshot)}`, size: 10 },
    { text: `Discount: -${money(receipt.discount_amount)}`, size: 10 },
    { text: `Final membership amount: ${money(finalAmount)}`, size: 10, bold: true },
    { text: `Total received: ${money(receipt.total_paid ?? receipt.advance_paid)}`, size: 10 },
    { text: `Outstanding due: ${money(receipt.amount_due)}`, size: 10 },
    { text: `Payment status: ${String(receipt.payment_status || 'due').toUpperCase()}`, size: 10, bold: true },
    { gap: 14 },
    { text: 'PAYMENT ENTRIES', size: 11, bold: true, color: [25, 55, 45] },
    ...(payments.length ? payments.slice(-8).map((payment, index) => ({
      text: `${index + 1}. ${money(payment.amount)} | ${paymentLabel(payment.method)} | ${date(payment.received_at)} | ${payment.receipt_no || '—'}`,
      size: 8,
    })).concat(payments.length > 8 ? [{ text: 'Showing the latest 8 payment entries.', size: 8 }] : []) : [{ text: 'No payment has been recorded yet. This receipt confirms the membership charge and current due.', size: 8 }]),
    { gap: 14 },
    { text: 'Thank you for choosing Heaven Gym.', size: 10, bold: true, color: [25, 55, 45] },
    { text: 'Please keep this receipt for your records.', size: 8, color: [115, 125, 120] },
  ];

  const toPdfText = (value) => String(value)
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '-')
    .replace(/([\\()])/g, '\\$1');
  const commands = [
    '0.96 0.97 0.95 rg 0 0 595 842 re f',
    '1 1 1 rg 38 38 519 766 re f',
    '0.10 0.22 0.18 rg 38 710 519 94 re f',
  ];
  let y = 775;
  for (const line of lines) {
    if (line.gap) {
      y -= line.gap;
      continue;
    }
    const color = (line.color || [45, 55, 50]).map((value) => (value / 255).toFixed(3)).join(' ');
    commands.push(`${color} rg BT /${line.bold ? 'F2' : 'F1'} ${line.size} Tf 58 ${y} Td (${toPdfText(line.text)}) Tj ET`);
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
    `<< /Length ${encoder.encode(stream).length} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(encoder.encode(pdf).length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = encoder.encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => { pdf += `${String(offset).padStart(10, '0')} 00000 n \n`; });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return new Blob([encoder.encode(pdf)], { type: 'application/pdf' });
}

function Status({ value }) {
  const tone = value === 'paid' ? 'success' : value === 'partial' ? 'warning' : 'neutral';
  return <Badge tone={tone}>{value || 'due'}</Badge>;
}

export default function AdminOfflineReceipts() {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [q, setQ] = useState('');
  const [type, setType] = useState('all');
  const [paymentStatus, setPaymentStatus] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await offlineReceiptService.list({ q, type, payment_status: paymentStatus, page, limit });
      setRows(result.rows || []);
      setTotal(result.total || 0);
      setPages(Math.max(1, result.pages || 1));
    } catch (e) {
      setError(e?.response?.data?.error || 'Could not load offline receipts');
    } finally {
      setLoading(false);
    }
  }, [q, type, paymentStatus, page, limit]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  function shareReceipt(receipt) {
    try {
      const member = receipt.admission || {};
      const phone = phoneDigits(member.phone);
      const blob = createReceiptPdf(receipt);
      const fileName = `Heaven-Gym-${safeName(member.full_name)}-${receipt.receipt_no}.pdf`;
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);

      if (!phone || phone.length !== 10) {
        setNotice('PDF download ho gayi. Member ka valid 10-digit WhatsApp number nahi mila, isliye WhatsApp chat open nahi hui.');
        return;
      }
      const kind = receipt.membership_type === 'initial' ? 'admission' : 'membership renewal';
      const message = `Hello ${member.full_name || 'Member'},\n\nHeaven Gym ki taraf se aapki offline ${kind} receipt (${receipt.receipt_no}) share kar rahe hain. Kripya attached PDF check karein.\n\nRegards,\nHeaven Gym Team`;
      const whatsappWindow = window.open(`https://wa.me/91${phone}?text=${encodeURIComponent(message)}`, '_blank');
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
        <p className="text-sm text-surface-500">Admission aur har offline renewal ki receipt history</p>
        <h2 className="mt-1 font-display text-2xl font-extrabold">Offline Receipts</h2>
      </div>
      <div className="rounded-xl bg-surface-100 px-4 py-2 text-sm dark:bg-white/[0.04]"><b>{total}</b> receipts</div>
    </div>

    <Card className="p-4">
      <div className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_180px_180px_120px]">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-400" />
          <input value={q} onChange={(event) => { setQ(event.target.value); setPage(1); }} placeholder="Search member, phone, email or ID" className="w-full rounded-xl border border-surface-300 bg-white py-3 pl-10 pr-3 text-sm dark:border-surface-700 dark:bg-surface-950" />
        </div>
        <select value={type} onChange={(event) => { setType(event.target.value); setPage(1); }} className="rounded-xl border border-surface-300 bg-white px-3 py-3 text-sm dark:border-surface-700 dark:bg-surface-950">
          <option value="all">All receipt types</option><option value="admission">Admission</option><option value="renewal">Renewal</option>
        </select>
        <select value={paymentStatus} onChange={(event) => { setPaymentStatus(event.target.value); setPage(1); }} className="rounded-xl border border-surface-300 bg-white px-3 py-3 text-sm dark:border-surface-700 dark:bg-surface-950">
          <option value="all">All payment statuses</option><option value="paid">Paid</option><option value="partial">Partial</option><option value="due">Due</option>
        </select>
        <select value={limit} onChange={(event) => { setLimit(Number(event.target.value)); setPage(1); }} className="rounded-xl border border-surface-300 bg-white px-3 py-3 text-sm dark:border-surface-700 dark:bg-surface-950">
          <option value={10}>10 / page</option><option value={20}>20 / page</option><option value={50}>50 / page</option>
        </select>
      </div>
    </Card>

    {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>}
    {notice && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">{notice}</p>}

    <Card className="overflow-hidden">
      {loading ? <p className="p-10 text-center text-sm text-surface-500">Loading receipts…</p> : !rows.length ? (
        <EmptyState title="No offline receipts found" description="Offline admissions and renewals will appear here automatically." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left text-sm">
            <thead className="bg-surface-100 text-xs uppercase text-surface-500 dark:bg-white/[0.04]">
              <tr>{['Receipt','Member','Type','Plan','Membership period','Final amount','Paid / Due','Status',''].map((label) => <th key={label} className="px-4 py-4">{label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-surface-200 dark:divide-white/[0.06]">
              {rows.map((receipt) => {
                const member = receipt.admission || {};
                const isAdmission = receipt.membership_type === 'initial';
                const finalAmount = receipt.final_amount ?? (Number(receipt.plan_price_snapshot || 0) - Number(receipt.discount_amount || 0));
                return <tr key={receipt._id}>
                  <td className="px-4 py-4 font-mono text-xs">{receipt.receipt_no}<p className="mt-1 font-sans text-surface-500">{date(receipt.receipt_date)}</p></td>
                  <td className="px-4 py-4 font-semibold">{member.full_name || '—'}<p className="text-xs font-normal text-surface-500">{member.member_id || receipt.member_id} · {member.phone}</p></td>
                  <td className="px-4 py-4"><Badge tone={isAdmission ? 'info' : 'neutral'}>{isAdmission ? 'Admission' : 'Renewal'}</Badge></td>
                  <td className="px-4 py-4">{receipt.plan_name_snapshot || '—'}<p className="text-xs text-surface-500">{receipt.duration_days} days</p></td>
                  <td className="px-4 py-4">{date(receipt.start_date)}<p className="text-xs text-surface-500">to {date(receipt.end_date)}</p></td>
                  <td className="px-4 py-4 font-semibold">{money(finalAmount)}</td>
                  <td className="px-4 py-4"><span className="text-emerald-600">{money(receipt.total_paid ?? receipt.advance_paid)}</span><p className="text-xs text-amber-600">Due {money(receipt.amount_due)}</p></td>
                  <td className="px-4 py-4"><Status value={receipt.payment_status} /></td>
                  <td className="px-4 py-4"><Button size="sm" onClick={() => shareReceipt(receipt)}><FileDown size={15} /><MessageCircle size={15} /> PDF + WhatsApp</Button></td>
                </tr>;
              })}
            </tbody>
          </table>
        </div>
      )}
      {!loading && total > 0 && <div className="flex flex-col items-center justify-between gap-3 border-t border-surface-200 px-4 py-3 text-sm dark:border-white/[0.06] sm:flex-row">
        <p className="text-surface-500">Showing {(page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total}</p>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}><ChevronLeft size={15} /> Previous</Button>
          <span>{page} / {pages}</span>
          <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next <ChevronRight size={15} /></Button>
        </div>
      </div>}
    </Card>
  </div>;
}
