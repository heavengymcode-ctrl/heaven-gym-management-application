import { useEffect, useState } from 'react';
import { ArrowLeft, Download, Salad, Clock } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { dietPlanService } from '@/services/dietPlanService';

const labels = { balanced: 'General balanced', vegetarian: 'Vegetarian', non_vegetarian: 'Non-vegetarian', vegan: 'Vegan', other: 'Other' };

const createDietPlanPdf = async (plan) => {
  const pageWidth = 1240;
  const pageHeight = 1754;
  const margin = 88;
  const contentWidth = pageWidth - margin * 2;
  const pages = [];
  let canvas;
  let ctx;
  let y;

  const roundedRect = (x, top, width, height, radius, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, top, width, height, radius);
    ctx.fill();
  };

  const startPage = (continued = false) => {
    canvas = document.createElement('canvas');
    canvas.width = pageWidth;
    canvas.height = pageHeight;
    ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f7f8f5';
    ctx.fillRect(0, 0, pageWidth, pageHeight);
    ctx.fillStyle = '#173d32';
    ctx.fillRect(0, 0, pageWidth, 22);
    y = 100;
    if (continued) {
      ctx.font = 'bold 20px Arial';
      ctx.fillStyle = '#537166';
      ctx.fillText('DIET PLAN  /  ' + String(plan.title || '').toUpperCase(), margin, y);
      y += 62;
    }
    pages.push(canvas);
  };

  const ensureSpace = (height) => {
    if (y + height > pageHeight - 125) startPage(true);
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
  roundedRect(margin, y, contentWidth, 390, 30, '#173d32');
  ctx.fillStyle = '#d8b66a';
  ctx.fillRect(margin + 42, y + 42, 76, 7);
  ctx.font = 'bold 22px Arial';
  ctx.fillStyle = '#e8d6a8';
  ctx.fillText((labels[plan.diet_type] || 'DIET GUIDE').toUpperCase(), margin + 42, y + 100);
  ctx.font = 'bold 58px Arial';
  ctx.fillStyle = '#ffffff';
  const titleWords = String(plan.title || 'Diet Plan').split(/\s+/);
  let titleLine = '';
  let titleY = y + 190;
  for (const word of titleWords) {
    const candidate = titleLine ? titleLine + ' ' + word : word;
    if (ctx.measureText(candidate).width > contentWidth - 84) {
      ctx.fillText(titleLine, margin + 42, titleY);
      titleY += 72;
      titleLine = word;
    } else titleLine = candidate;
  }
  if (titleLine) ctx.fillText(titleLine, margin + 42, titleY);
  ctx.font = '24px Arial';
  ctx.fillStyle = '#dce8e1';
  ctx.fillText((plan.duration_days || '') + ' DAYS     •     ' + (plan.meals || []).length + ' MEALS', margin + 42, y + 330);
  y += 435;

  if (plan.cover_image?.url) {
    try {
      const cover = new Image();
      cover.crossOrigin = 'anonymous';
      cover.src = plan.cover_image.url;
      await new Promise((resolve, reject) => {
        cover.onload = resolve;
        cover.onerror = reject;
      });
      const maxHeight = 330;
      const ratio = Math.min(contentWidth / cover.width, maxHeight / cover.height);
      const width = cover.width * ratio;
      const height = cover.height * ratio;
      ensureSpace(height + 35);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(margin, y, width, height, 22);
      ctx.clip();
      ctx.drawImage(cover, margin, y, width, height);
      ctx.restore();
      y += height + 38;
    } catch {
      // Cover image is optional; keep generating the rest of the PDF.
    }
  }

  ctx.font = 'bold 25px Arial';
  ctx.fillStyle = '#173d32';
  ctx.fillText('OVERVIEW', margin, y);
  y += 22;
  ctx.fillStyle = '#d8b66a';
  ctx.fillRect(margin, y, 54, 5);
  y += 38;
  drawWrapped(plan.description, margin, contentWidth, '24px Arial', '#45534c', 38);
  y += 34;

  for (const meal of plan.meals || []) {
    const foods = meal.foods || [];
    const cardTop = y;
    ensureSpace(150);
    const actualTop = y;
    roundedRect(margin, actualTop, contentWidth, 76, 18, '#e8eee9');
    ctx.fillStyle = '#173d32';
    ctx.fillRect(margin, actualTop + 16, 7, 44);
    ctx.font = 'bold 30px Arial';
    ctx.fillStyle = '#183b30';
    ctx.fillText(String(meal.name || 'Meal'), margin + 28, actualTop + 48);
    if (meal.time) {
      ctx.font = 'bold 19px Arial';
      ctx.fillStyle = '#967333';
      const timeWidth = ctx.measureText(meal.time).width;
      ctx.fillText(meal.time, pageWidth - margin - timeWidth - 26, actualTop + 46);
    }
    y = actualTop + 104;
    for (const food of foods) {
      drawWrapped('•  ' + food, margin + 30, contentWidth - 60, '23px Arial', '#34443c', 36);
    }
    if (meal.notes) {
      y += 5;
      drawWrapped(meal.notes, margin + 30, contentWidth - 60, '19px Arial', '#718078', 29);
    }
    y += 26;
    if (y === cardTop) y += 26;
  }

  if (plan.additional_notes) {
    ensureSpace(115);
    y += 12;
    roundedRect(margin, y, contentWidth, 12, 6, '#d8b66a');
    y += 52;
    ctx.font = 'bold 25px Arial';
    ctx.fillStyle = '#173d32';
    ctx.fillText('ADDITIONAL NOTES', margin, y);
    y += 42;
    drawWrapped(plan.additional_notes, margin, contentWidth, '22px Arial', '#45534c', 36);
  }

  if (plan.reviewed_by) {
    ensureSpace(70);
    y += 25;
    ctx.strokeStyle = '#d9dfda';
    ctx.beginPath();
    ctx.moveTo(margin, y);
    ctx.lineTo(pageWidth - margin, y);
    ctx.stroke();
    y += 42;
    ctx.font = '19px Arial';
    ctx.fillStyle = '#718078';
    ctx.fillText('Reviewed by: ' + plan.reviewed_by, margin, y);
  }

  pages.forEach((page, index) => {
    const pageCtx = page.getContext('2d');
    pageCtx.strokeStyle = '#e0e5e0';
    pageCtx.beginPath();
    pageCtx.moveTo(margin, pageHeight - 82);
    pageCtx.lineTo(pageWidth - margin, pageHeight - 82);
    pageCtx.stroke();
    pageCtx.font = '18px Arial';
    pageCtx.fillStyle = '#718078';
    pageCtx.fillText('HEALTH & WELLNESS  •  DIET PLAN', margin, pageHeight - 48);
    const pageLabel = (index + 1) + ' / ' + pages.length;
    pageCtx.fillText(pageLabel, pageWidth - margin - pageCtx.measureText(pageLabel).width, pageHeight - 48);
  });

  const jpegPages = await Promise.all(pages.map((page) => new Promise((resolve, reject) => {
    page.toBlob((blob) => blob ? resolve(blob) : reject(new Error('PDF page image could not be created')), 'image/jpeg', 0.94);
  })));
  const images = await Promise.all(jpegPages.map(async (blob) => new Uint8Array(await blob.arrayBuffer())));
  const encoder = new TextEncoder();
  const chunks = [];
  let byteLength = 0;
  const header = encoder.encode('%PDF-1.4\n');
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
  const pageIds = images.map((_, i) => 3 + i * 3);
  addObject(1, '<< /Type /Catalog /Pages 2 0 R >>');
  addObject(2, '<< /Type /Pages /Kids [' + pageIds.map((id) => id + ' 0 R').join(' ') + '] /Count ' + pageIds.length + ' >>');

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
  append('xref\n0 ' + (pageIds[pageIds.length - 1] + 3) + '\n0000000000 65535 f \n');
  for (let id = 1; id <= pageIds[pageIds.length - 1] + 2; id++) {
    append(String(offsets[id]).padStart(10, '0') + ' 00000 n \n');
  }
  append('trailer\n<< /Size ' + (pageIds[pageIds.length - 1] + 3) + ' /Root 1 0 R >>\nstartxref\n' + xrefOffset + '\n%%EOF');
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
