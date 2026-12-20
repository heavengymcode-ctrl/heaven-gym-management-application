import { useEffect, useState } from 'react';
import { ArrowLeft, Download, Salad, Clock } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { dietPlanService } from '@/services/dietPlanService';

const labels = { balanced: 'General balanced', vegetarian: 'Vegetarian', non_vegetarian: 'Non-vegetarian', vegan: 'Vegan', other: 'Other' };

const createDietPlanPdf = async (plan) => {
  const pageWidth = 1240;
  const pageHeight = 1754;
  const margin = 88;
  const pages = [];
  let canvas;
  let ctx;
  let y;

  const startPage = () => {
    canvas = document.createElement('canvas');
    canvas.width = pageWidth;
    canvas.height = pageHeight;
    ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pageWidth, pageHeight);
    y = 105;
    pages.push(canvas);
  };

  const ensureSpace = (height) => {
    if (y + height > pageHeight - 100) startPage();
  };

  const drawWrapped = (value, x, maxWidth, font, color, lineHeight) => {
    ctx.font = font;
    ctx.fillStyle = color;
    const words = String(value || '').split(/\s+/);
    let line = '';
    for (const word of words) {
      const candidate = line ? line + ' ' + word : word;
      if (line && ctx.measureText(candidate).width > maxWidth) {
        ensureSpace(lineHeight);
        ctx.fillText(line, x, y);
        y += lineHeight;
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) {
      ensureSpace(lineHeight);
      ctx.fillText(line, x, y);
      y += lineHeight;
    }
  };

  startPage();
  ctx.fillStyle = '#b7791f';
  ctx.fillRect(margin, y, 74, 8);
  y += 55;
  drawWrapped(labels[plan.diet_type] || 'Diet guide', margin, pageWidth - margin * 2, 'bold 25px Arial', '#9a6700', 36);
  drawWrapped(plan.title, margin, pageWidth - margin * 2, 'bold 54px Arial', '#111827', 66);
  drawWrapped(plan.duration_days + ' day guide  |  ' + (plan.meals || []).length + ' meals', margin, pageWidth - margin * 2, '24px Arial', '#4b5563', 34);
  y += 24;

  if (plan.cover_image?.url) {
    try {
      const cover = new Image();
      cover.crossOrigin = 'anonymous';
      cover.src = plan.cover_image.url;
      await new Promise((resolve, reject) => {
        cover.onload = resolve;
        cover.onerror = reject;
      });
      const maxHeight = 360;
      const ratio = Math.min((pageWidth - margin * 2) / cover.width, maxHeight / cover.height);
      const width = cover.width * ratio;
      const height = cover.height * ratio;
      ensureSpace(height + 35);
      ctx.drawImage(cover, margin, y, width, height);
      y += height + 35;
    } catch {
      // Continue the PDF without the optional cover image if it cannot be loaded.
    }
  }

  drawWrapped(plan.description, margin, pageWidth - margin * 2, '25px Arial', '#374151', 38);
  y += 30;

  for (const meal of plan.meals || []) {
    const foods = meal.foods || [];
    ensureSpace(100);
    ctx.fillStyle = '#f3f4f6';
    ctx.fillRect(margin, y - 35, pageWidth - margin * 2, 64);
    drawWrapped(meal.name || 'Meal', margin + 20, pageWidth - margin * 2 - 40, 'bold 29px Arial', '#111827', 38);
    if (meal.time) drawWrapped(meal.time, margin + 20, pageWidth - margin * 2 - 40, '20px Arial', '#9a6700', 28);
    y += 8;
    for (const food of foods) {
      drawWrapped('• ' + food, margin + 28, pageWidth - margin * 2 - 56, '23px Arial', '#374151', 35);
    }
    if (meal.notes) drawWrapped(meal.notes, margin + 28, pageWidth - margin * 2 - 56, '20px Arial', '#6b7280', 30);
    y += 24;
  }

  if (plan.additional_notes) {
    y += 10;
    drawWrapped('Additional notes', margin, pageWidth - margin * 2, 'bold 27px Arial', '#111827', 38);
    drawWrapped(plan.additional_notes, margin, pageWidth - margin * 2, '23px Arial', '#374151', 35);
  }
  y += 35;
  ensureSpace(130);
  ctx.strokeStyle = '#d1d5db';
  ctx.beginPath();
  ctx.moveTo(margin, y);
  ctx.lineTo(pageWidth - margin, y);
  ctx.stroke();
  y += 35;
  drawWrapped('Health information: This is a general educational guide, not a personalised medical diet or a substitute for advice from a qualified dietitian or healthcare professional. Individual needs, allergies and medical conditions vary.', margin, pageWidth - margin * 2, '18px Arial', '#6b7280', 27);
  if (plan.reviewed_by) {
    y += 12;
    drawWrapped('Reviewed by: ' + plan.reviewed_by, margin, pageWidth - margin * 2, '18px Arial', '#6b7280', 27);
  }

  const jpegPages = await Promise.all(pages.map((page) => new Promise((resolve) => page.toBlob((blob) => resolve(blob), 'image/jpeg', 0.92))));
  const images = await Promise.all(jpegPages.map(async (blob) => new Uint8Array(await blob.arrayBuffer())));
  const encoder = new TextEncoder();
  const chunks = [];
  let byteLength = 0;
  // A PDF reader requires the file header before the first indirect object.
  const header = new TextEncoder().encode('%PDF-1.4\\n');
  chunks.push(header);
  byteLength += header.length;
  const offsets = [0];
  const append = (chunk) => {
    const bytes = typeof chunk === 'string' ? encoder.encode(chunk) : chunk;
    chunks.push(bytes);
    byteLength += bytes.length;
  };
  const addObject = (id, body) => {
    offsets[id] = byteLength;
    append(id + ' 0 obj\n' + body + '\nendobj\n');
  };
  const pageCount = images.length;
  const pageIds = images.map((_, i) => 3 + i * 3);
  addObject(1, '<< /Type /Catalog /Pages 2 0 R >>');
  addObject(2, '<< /Type /Pages /Kids [' + pageIds.map((id) => id + ' 0 R').join(' ') + '] /Count ' + pageCount + ' >>');

  images.forEach((imageBytes, i) => {
    const pageId = pageIds[i];
    const imageId = pageId + 1;
    const contentId = pageId + 2;
    addObject(pageId, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ' + imageId + ' 0 R >> >> /Contents ' + contentId + ' 0 R >>');
    offsets[imageId] = byteLength;
    append(imageId + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + pageWidth + ' /Height ' + pageHeight + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + imageBytes.length + ' >>\nstream\n');
    append(imageBytes);
    append('\nendstream\nendobj\n');
    const stream = 'q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ';
    addObject(contentId, '<< /Length ' + encoder.encode(stream).length + ' >>\nstream\n' + stream + '\nendstream');
  });

  const xrefOffset = byteLength;
  append('xref\n0 ' + (pageIds[pageCount - 1] + 3) + '\n0000000000 65535 f \n');
  for (let id = 1; id <= pageIds[pageCount - 1] + 2; id++) {
    append(String(offsets[id]).padStart(10, '0') + ' 00000 n \n');
  }
  append('trailer\n<< /Size ' + (pageIds[pageCount - 1] + 3) + ' /Root 1 0 R >>\nstartxref\n' + xrefOffset + '\n%%EOF');
  const pdfBytes = new Uint8Array(byteLength);
  let cursor = 0;
  for (const chunk of chunks) {
    pdfBytes.set(chunk, cursor);
    cursor += chunk.length;
  }
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = (plan.slug || 'diet-plan') + '.pdf';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Keep the object URL alive briefly so the browser can start the download.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export default function DietPlanDetails() {
  const { slug } = useParams();
  const [plan, setPlan] = useState(null);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    dietPlanService.getPublicBySlug(slug)
      .then(setPlan)
      .catch((e) => setError(e.response?.data?.error || 'Diet plan not found'));
  }, [slug]);

  const downloadPdf = async () => {
    if (!plan || downloading) return;
    setDownloading(true);
    try {
      await createDietPlanPdf(plan);
    } catch (e) {
      setError('PDF could not be generated. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  if (error) return <main className="min-h-screen bg-[#07090d] px-5 pt-36 text-center text-white"><p>{error}</p><Link to="/diet-plans" className="mt-5 inline-block text-amber-400">Back to Diet Plans</Link></main>;
  if (!plan) return <main className="min-h-screen bg-[#07090d] pt-36 text-center text-white">Loading diet plan…</main>;

  return (
    <main className="min-h-screen bg-[#07090d] px-5 pb-24 pt-32 text-white">
      <div className="mx-auto max-w-4xl">
        <Link to="/diet-plans" className="mb-6 inline-flex items-center gap-2 text-sm text-surface-300 hover:text-white">
          <ArrowLeft size={16} /> All diet plans
        </Link>
        <article className="rounded-3xl border border-white/10 bg-[#11141c] p-5 sm:p-9">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-mono uppercase tracking-wider text-amber-400">{labels[plan.diet_type] || 'Diet guide'}</p>
              <h1 className="mt-2 font-display text-3xl font-black sm:text-4xl">{plan.title}</h1>
              <p className="mt-3 flex items-center gap-2 text-sm text-surface-400"><Clock size={15} />{plan.duration_days} day guide · {plan.meals.length} meals</p>
            </div>
            <Salad size={32} className="text-amber-400" />
          </div>
          {plan.cover_image?.url && <img src={plan.cover_image.url} alt={plan.title} className="mt-6 max-h-72 w-full rounded-2xl object-cover" />}
          <p className="mt-6 text-sm leading-relaxed text-surface-300">{plan.description}</p>
          <div className="mt-8 space-y-4">
            {plan.meals.map((meal, index) => (
              <section key={meal._id || index} className="rounded-2xl border border-white/10 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold">{meal.name}</h2>
                  {meal.time && <span className="text-xs text-amber-300">{meal.time}</span>}
                </div>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-surface-300">
                  {meal.foods.map((food, i) => <li key={i}>{food}</li>)}
                </ul>
                {meal.notes && <p className="mt-3 text-xs text-surface-400">{meal.notes}</p>}
              </section>
            ))}
          </div>
          {plan.additional_notes && <section className="mt-7 rounded-2xl bg-white/5 p-5 text-sm leading-relaxed text-surface-300"><h2 className="mb-2 font-bold text-white">Additional notes</h2>{plan.additional_notes}</section>}
          <p className="mt-8 border-t border-white/10 pt-4 text-xs leading-relaxed text-surface-500">Health information: This is a general educational guide, not a personalised medical diet or a substitute for advice from a qualified dietitian or healthcare professional. Individual needs, allergies and medical conditions vary.</p>
          {plan.reviewed_by && <p className="mt-3 text-xs text-surface-500">Reviewed by: {plan.reviewed_by}</p>}
        </article>
        <div className="mt-6">
          <button onClick={downloadPdf} disabled={downloading} className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-black hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60">
            <Download size={17} /> {downloading ? 'Preparing PDF…' : 'Download Diet Plan'}
          </button>
        </div>
      </div>
    </main>
  );
}
