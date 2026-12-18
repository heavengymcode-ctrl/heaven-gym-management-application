import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Plus, Pencil, Trash2, FileDown, ChevronLeft, ChevronRight, X, ArrowLeft } from 'lucide-react';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import EmptyState from '@/components/ui/EmptyState';
import { offlineBodyMeasurementService } from '@/services/offlineBodyMeasurementService';
import { formatDate } from '@/utils/formatters';

const EMPTY = { age: '', height: '', weight: '', stomach: '', chest: '', biceps: '', back: '', legs: '', body_fat: '', muscle_mass: '', notes: '', measurement_date: '' };
const FIELDS = [
  ['age', 'Age', 'years'], ['height', 'Height', 'cm'], ['weight', 'Weight', 'kg'],
  ['chest', 'Chest', 'in'], ['stomach', 'Waist / stomach', 'in'], ['biceps', 'Biceps', 'in'],
  ['back', 'Back', 'in'], ['legs', 'Legs', 'in'], ['body_fat', 'Body fat', '%'], ['muscle_mass', 'Muscle mass', 'kg'],
];
const dateInput = (value = new Date()) => { const d = new Date(value); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const monthName = (value) => new Date(value).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
const phoneDigits = (value = '') => String(value).replace(/\D/g, '').replace(/^0/, '').replace(/^91(?=\d{10}$)/, '');

export default function AdminOfflineBodyMeasurements() {
  const [members, setMembers] = useState([]), [memberTotal, setMemberTotal] = useState(0), [memberPages, setMemberPages] = useState(1);
  const [memberPage, setMemberPage] = useState(1), [memberLimit, setMemberLimit] = useState(10), [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null), [records, setRecords] = useState([]), [recordTotal, setRecordTotal] = useState(0), [recordPages, setRecordPages] = useState(1);
  const [recordPage, setRecordPage] = useState(1), [recordLimit, setRecordLimit] = useState(10);
  const [loadingMembers, setLoadingMembers] = useState(true), [loadingRecords, setLoadingRecords] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [formOpen, setFormOpen] = useState(false), [editing, setEditing] = useState(null), [form, setForm] = useState(EMPTY), [saving, setSaving] = useState(false);

  const loadMembers = useCallback(async () => {
    setLoadingMembers(true); setError('');
    try {
      const data = await offlineBodyMeasurementService.listMembers({ q: search, page: memberPage, limit: memberLimit });
      setMembers(data.rows || []); setMemberTotal(data.total || 0); setMemberPages(Math.max(1, data.pages || 1));
    } catch (e) { setError(e?.response?.data?.error || 'Could not load offline members'); }
    finally { setLoadingMembers(false); }
  }, [search, memberPage, memberLimit]);

  const loadRecords = useCallback(async (admissionId, page = 1) => {
    if (!admissionId) return;
    setLoadingRecords(true); setError('');
    try {
      const data = await offlineBodyMeasurementService.list(admissionId, { page, limit: recordLimit });
      setSelected(data.member); setRecords(data.rows || []); setRecordTotal(data.total || 0); setRecordPages(Math.max(1, data.pages || 1)); setRecordPage(page);
    } catch (e) { setError(e?.response?.data?.error || 'Could not load measurement history'); }
    finally { setLoadingRecords(false); }
  }, [recordLimit]);

  useEffect(() => { const timer = setTimeout(loadMembers, 250); return () => clearTimeout(timer); }, [loadMembers]);
  useEffect(() => { if (selected?._id) loadRecords(selected._id, 1); }, [selected?._id, recordLimit, loadRecords]);

  const groups = useMemo(() => {
    const grouped = new Map();
    records.forEach((record) => {
      const key = new Date(record.measurement_date).toLocaleDateString('en-CA').slice(0, 7);
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(record);
    });
    return [...grouped.entries()].map(([key, items]) => ({ key, label: monthName(`${key}-01T12:00:00`), items }));
  }, [records]);

  function openAdd() { setEditing(null); setForm({ ...EMPTY, measurement_date: dateInput() }); setError(''); setFormOpen(true); }
  function openEdit(record) {
    setEditing(record);
    setForm({ ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).map((key) => [key, record[key] ?? ''])), measurement_date: dateInput(record.measurement_date) });
    setError(''); setFormOpen(true);
  }
  async function saveMeasurement(event) {
    event.preventDefault();
    if (!form.measurement_date || !FIELDS.some(([key]) => String(form[key]).trim() !== '' && Number(form[key]) > 0)) {
      setError('Measurement date aur kam se kam ek measurement value zaroori hai.'); return;
    }
    setSaving(true); setError('');
    try {
      const payload = { ...form, measurement_date: new Date(`${form.measurement_date}T12:00:00`).toISOString() };
      if (editing) await offlineBodyMeasurementService.update(selected._id, editing._id, payload);
      else await offlineBodyMeasurementService.create(selected._id, payload);
      setFormOpen(false); setEditing(null); setNotice(editing ? 'Measurement updated successfully.' : 'Measurement saved successfully.');
      await loadRecords(selected._id, 1);
    } catch (e) { setError(e?.response?.data?.error || 'Could not save measurement'); }
    finally { setSaving(false); }
  }
  async function removeRecord(record) {
    if (!window.confirm('Delete this measurement record permanently?')) return;
    try {
      await offlineBodyMeasurementService.remove(selected._id, record._id);
      setNotice('Measurement deleted successfully.');
      await loadRecords(selected._id, Math.min(recordPage, recordPages));
    } catch (e) { setError(e?.response?.data?.error || 'Could not delete measurement'); }
  }
  function createReceiptPdf(record) {
    const month = monthName(record.measurement_date);
    const phone = phoneDigits(selected.phone);
    const lines = [
      { text: 'HEAVEN GYM', size: 22, bold: true, color: [255, 255, 255] },
      { text: 'BODY MEASUREMENT REPORT', size: 12, bold: true, color: [235, 245, 239] },
      { text: 'MONTHLY PROGRESS TRACKING', size: 8, color: [215, 230, 220] },
      { gap: 18 },
      { text: 'MEMBER DETAILS', size: 11, bold: true, color: [25, 55, 45] },
      { text: \`Name: \${selected.full_name || 'N/A'}\`, size: 10 },
      { text: \`Member ID: \${selected.member_id || 'N/A'}\`, size: 10 },
      { text: \`Phone: \${selected.phone || 'N/A'}\`, size: 10 },
      { text: \`Report month: \${month}\`, size: 10 },
      { text: \`Measurement date: \${formatDate(record.measurement_date)}\`, size: 10 },
      { gap: 14 },
      { text: 'BODY MEASUREMENTS', size: 11, bold: true, color: [25, 55, 45] },
      ...FIELDS.map(([key, label, unit]) => ({ text: \`\${label}: \${record[key] !== '' && record[key] != null ? \`\${record[key]} \${unit}\` : 'Not recorded'}\`, size: 10 })),
      { gap: 12 },
      { text: 'TRAINER NOTES', size: 11, bold: true, color: [25, 55, 45] },
      { text: record.notes || 'No additional notes.', size: 9 },
      { gap: 18 },
      { text: 'Thank you for being a part of Heaven Gym.', size: 10, bold: true, color: [25, 55, 45] },
      { text: 'This report is based on measurements recorded by the gym.', size: 8, color: [115, 125, 120] },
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
      commands.push(\`\${color} rg BT /\${line.bold ? 'F2' : 'F1'} \${line.size} Tf 58 \${y} Td (\${toPdfText(line.text)}) Tj ET\`);
      y -= line.size >= 18 ? 30 : line.size >= 12 ? 20 : 17;
    }

    commands.push('0.10 0.22 0.18 RG 1 w 58 88 m 537 88 l S');
    commands.push('0.45 0.50 0.47 rg BT /F1 8 Tf 58 70 Td (HEAVEN GYM | BODY MEASUREMENT RECORD) Tj ET');

    const encoder = new TextEncoder();
    const stream = commands.join('\n');
    const streamLength = encoder.encode(stream).length;
    const objects = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
      \`<< /Length \${streamLength} >>\nstream\n\${stream}\nendstream\`,
    ];

    let pdf = '%PDF-1.4\n';
    const offsets = [0];
    objects.forEach((object, index) => {
      offsets.push(encoder.encode(pdf).length);
      pdf += \`\${index + 1} 0 obj\n\${object}\nendobj\n\`;
    });
    const xrefOffset = encoder.encode(pdf).length;
    pdf += \`xref\n0 \${objects.length + 1}\n0000000000 65535 f \n\`;
    offsets.slice(1).forEach((offset) => {
      pdf += \`\${String(offset).padStart(10, '0')} 00000 n \n\`;
    });
    pdf += \`trailer\n<< /Size \${objects.length + 1} /Root 1 0 R >>\nstartxref\n\${xrefOffset}\n%%EOF\n\`;

    const blob = new Blob([encoder.encode(pdf)], { type: 'application/pdf' });
    const safeName = String(selected.full_name || 'member').replace(/[^a-z0-9-_]/gi, '-');
    const file = new File([blob], \`Heaven-Gym-\${safeName}-\${month.replace(/[^a-z0-9]/gi, '-')}-Measurement.pdf\`, { type: 'application/pdf' });
    return { blob, file, phone };
  }
  function shareReceipt(record) {
    try {
      const { blob, file, phone } = createReceiptPdf(record);
      if (!phone || phone.length !== 10) {
        setError('Member ka valid 10-digit WhatsApp number available nahi hai. Pehle member phone number update karein.');
        return;
      }
      const message = `Hello ${selected.full_name || 'Member'},\n\nI am sharing your monthly body measurement report for ${monthName(record.measurement_date)} from Heaven Gym. Please find the PDF report attached for your reference.\n\nRegards,\nHeaven Gym Team`;
      const whatsappUrl = `https://wa.me/91${phone}?text=${encodeURIComponent(message)}`;
      const whatsappWindow = window.open(whatsappUrl, '_blank');
      if (!whatsappWindow) {
        setError('Browser ne WhatsApp popup block kar diya. Is site ke liye popups allow karke dobara try karein.');
        return;
      }

      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = file.name;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
      setNotice('Member ka WhatsApp chat direct open ho gaya hai aur PDF download ho gayi hai. Ab chat mein downloaded PDF attach karke Send karein.');
    } catch {
      setError('Could not create the PDF receipt. Please try again.');
    }
  }

  return <div className="space-y-5 sm:space-y-6">
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="text-sm text-surface-500">Monthly progress tracking for walk-in members</p><h1 className="mt-1 font-display text-2xl font-extrabold text-ink-950 dark:text-white">Offline Body Measurements</h1></div>
      {selected && <Button variant="outline" onClick={() => { setSelected(null); setRecords([]); setRecordPage(1); setNotice(''); }}><ArrowLeft size={15}/> All offline members</Button>}
    </div>

    {!selected && <>
      <Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="font-bold text-ink-950 dark:text-white">Select Offline Member</h2><p className="mt-1 text-xs text-surface-500">{memberTotal} offline admission records</p></div>
          <div className="relative w-full sm:max-w-sm"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-400"/><input value={search} onChange={(e) => { setSearch(e.target.value); setMemberPage(1); }} placeholder="Search name, phone, email or member ID" className="w-full rounded-xl border border-surface-300 bg-white py-3 pl-10 pr-3 text-sm dark:border-surface-700 dark:bg-surface-950"/></div>
        </div>
      </Card>
      {loadingMembers ? <Card><p className="py-8 text-center text-sm text-surface-500">Loading offline members…</p></Card> : members.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {members.map((member) => <button key={member._id} onClick={() => { setSelected(member); setRecordPage(1); setNotice(''); }} className="rounded-2xl border border-surface-200 bg-white p-4 text-left transition hover:border-brand-400 hover:shadow-md dark:border-surface-800 dark:bg-surface-900">
          <div className="flex items-start justify-between gap-2"><div><p className="font-bold text-ink-950 dark:text-white">{member.full_name}</p><p className="mt-1 text-xs text-surface-500">{member.phone}</p></div><Badge>{member.status || 'offline'}</Badge></div>
          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-surface-100 pt-3 text-xs dark:border-surface-800"><div><span className="text-surface-500">Member ID</span><p className="mt-1 font-semibold">{member.member_id}</p></div><div><span className="text-surface-500">Admission</span><p className="mt-1 font-semibold">{formatDate(member.admission_date)}</p></div></div>
          <p className="mt-3 text-xs font-bold text-brand-600">Open measurement history →</p>
        </button>)}
      </div> : <EmptyState title="No offline members found" description="Only members with an offline admission appear here."/>}
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-surface-500"><span>{memberTotal} members</span><div className="flex items-center gap-2"><select value={memberLimit} onChange={(e) => { setMemberLimit(Number(e.target.value)); setMemberPage(1); }} className="rounded-lg border border-surface-300 bg-white px-2 py-2 dark:border-surface-700 dark:bg-surface-950"><option value={10}>10 / page</option><option value={20}>20 / page</option><option value={50}>50 / page</option></select><Button size="sm" variant="outline" disabled={memberPage <= 1} onClick={() => setMemberPage((v) => v - 1)}><ChevronLeft size={14}/> Prev</Button><span>{memberPage} / {memberPages}</span><Button size="sm" variant="outline" disabled={memberPage >= memberPages} onClick={() => setMemberPage((v) => v + 1)}>Next <ChevronRight size={14}/></Button></div></div>
    </>}

    {selected && <>
      <Card><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold text-ink-950 dark:text-white">{selected.full_name}</h2><p className="mt-1 text-sm text-surface-500">{selected.phone} · {selected.member_id}</p><p className="mt-1 text-xs text-surface-500">{selected.email || 'Email not provided'} · Offline admission: {formatDate(selected.admission_date)}</p></div><Button onClick={openAdd}><Plus size={15}/> Add Measurement</Button></div></Card>
      {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">{notice}</p>}
      {error && !formOpen && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-display text-lg font-bold text-ink-950 dark:text-white">Monthly Measurement History</h2><p className="text-xs text-surface-500">{recordTotal} records · newest first</p></div><select value={recordLimit} onChange={(e) => setRecordLimit(Number(e.target.value))} className="rounded-lg border border-surface-300 bg-white px-2 py-2 text-sm dark:border-surface-700 dark:bg-surface-950"><option value={10}>10 / page</option><option value={20}>20 / page</option><option value={50}>50 / page</option></select></div>
      {loadingRecords ? <Card><p className="py-8 text-center text-sm text-surface-500">Loading measurement history…</p></Card> : groups.length ? groups.map((group) => <Card key={group.key} padding={false}>
        <div className="flex items-center justify-between border-b border-surface-200 px-4 py-4 dark:border-surface-800"><div><h3 className="font-bold text-ink-950 dark:text-white">{group.label}</h3><p className="mt-1 text-xs text-surface-500">{group.items.length} record(s) on this page</p></div><Badge>{group.key}</Badge></div>
        {group.items.map((record) => <div key={record._id} className="border-b border-surface-100 p-4 last:border-0 dark:border-surface-800">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-semibold text-ink-950 dark:text-white">{formatDate(record.measurement_date)}</p><p className="text-xs text-surface-500">Recorded {formatDate(record.createdAt)}</p></div><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => shareReceipt(record)}><FileDown size={14}/> Share PDF on WhatsApp</Button><Button size="sm" variant="outline" onClick={() => openEdit(record)}><Pencil size={13}/> Edit</Button><Button size="sm" variant="danger" onClick={() => removeRecord(record)}><Trash2 size={13}/> Delete</Button></div></div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{FIELDS.map(([key, label, unit]) => <div key={key} className="rounded-xl bg-surface-50 p-3 dark:bg-surface-800/60"><p className="text-[11px] text-surface-500">{label}</p><p className="mt-1 text-sm font-bold text-ink-900 dark:text-white">{record[key] || '—'} <span className="text-[10px] font-medium text-surface-500">{unit}</span></p></div>)}</div>
          {record.notes && <p className="mt-3 rounded-lg bg-surface-50 p-3 text-sm text-surface-600 dark:bg-surface-800/60">{record.notes}</p>}
        </div>)}
      </Card>) : <EmptyState title="No measurements recorded yet" description="Add the first monthly body measurement for this offline member."/>}
      <div className="flex items-center justify-end gap-2 text-sm text-surface-500"><Button size="sm" variant="outline" disabled={recordPage <= 1} onClick={() => loadRecords(selected._id, recordPage - 1)}><ChevronLeft size={14}/> Prev</Button><span>{recordPage} / {recordPages}</span><Button size="sm" variant="outline" disabled={recordPage >= recordPages} onClick={() => loadRecords(selected._id, recordPage + 1)}>Next <ChevronRight size={14}/></Button></div>
    </>}

    {formOpen && <div className="fixed inset-0 z-[10000] grid place-items-center overflow-y-auto bg-black/60 p-3 sm:p-5" onMouseDown={(e) => { if (e.target === e.currentTarget) setFormOpen(false); }}><section role="dialog" aria-modal="true" className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl dark:bg-surface-900">
      <header className="sticky top-0 flex items-center justify-between border-b border-surface-200 bg-white px-5 py-4 dark:border-surface-800 dark:bg-surface-900"><div><h2 className="font-bold text-ink-950 dark:text-white">{editing ? 'Edit Measurement' : 'Add Monthly Measurement'}</h2><p className="text-xs text-surface-500">{selected?.full_name}</p></div><button onClick={() => setFormOpen(false)} aria-label="Close"><X size={18}/></button></header>
      <form onSubmit={saveMeasurement} className="space-y-4 p-5"><label className="block space-y-1 text-sm"><span className="font-medium">Measurement date *</span><input required type="date" value={form.measurement_date} onChange={(e) => setForm((v) => ({ ...v, measurement_date: e.target.value }))} className="w-full rounded-xl border border-surface-300 bg-white px-3 py-3 dark:border-surface-700 dark:bg-surface-950"/></label>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{FIELDS.map(([key, label, unit]) => <label key={key} className="space-y-1 text-sm"><span className="font-medium">{label} ({unit})</span><input type="number" min="0" step={key === 'age' ? '1' : '0.01'} value={form[key]} onChange={(e) => setForm((v) => ({ ...v, [key]: e.target.value }))} className="w-full rounded-xl border border-surface-300 bg-white px-3 py-2.5 dark:border-surface-700 dark:bg-surface-950"/></label>)}</div>
        <label className="block space-y-1 text-sm"><span className="font-medium">Notes (optional)</span><textarea rows={3} maxLength={2000} value={form.notes} onChange={(e) => setForm((v) => ({ ...v, notes: e.target.value }))} className="w-full rounded-xl border border-surface-300 bg-white px-3 py-3 dark:border-surface-700 dark:bg-surface-950"/></label>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-surface-200 pt-4 dark:border-surface-800"><Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button><Button type="submit" loading={saving}>{editing ? 'Save Changes' : 'Save Measurement'}</Button></div>
      </form>
    </section></div>}
  </div>;
}
