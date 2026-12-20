import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

/**
 * Renders any DOM element into a crisp PDF file using html2canvas + jsPDF.
 * This guarantees perfect rendering of Devanagari (Hindi) and Gujarati conjuncts
 * using the browser's native Noto Sans font shaping engine.
 */
export async function downloadElementAsPdf(
  element: HTMLElement,
  filename: string,
  options: { format?: 'a4' | 'thermal80'; orientation?: 'portrait' | 'landscape' } = {}
): Promise<void> {
  const { format = 'a4', orientation = 'portrait' } = options;

  // Wait for Google Fonts (Noto Sans Devanagari / Gujarati) to be ready
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: '#ffffff',
    logging: false
  });

  const imgData = canvas.toDataURL('image/png');

  if (format === 'thermal80') {
    const pdfWidthMm = 80;
    const pdfHeightMm = Math.max(120, (canvas.height * pdfWidthMm) / canvas.width + 6);
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [pdfWidthMm, pdfHeightMm]
    });
    pdf.addImage(imgData, 'PNG', 0, 2, pdfWidthMm, (canvas.height * pdfWidthMm) / canvas.width);
    pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
    return;
  }

  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 8;
  const usableWidth = pageWidth - margin * 2;
  const imgHeight = (canvas.height * usableWidth) / canvas.width;

  let heightLeft = imgHeight;
  let position = margin;

  pdf.addImage(imgData, 'PNG', margin, position, usableWidth, imgHeight);
  heightLeft -= pageHeight - margin * 2;

  while (heightLeft > 0) {
    position = heightLeft - imgHeight + margin;
    pdf.addPage();
    pdf.addImage(imgData, 'PNG', margin, position, usableWidth, imgHeight);
    heightLeft -= pageHeight - margin * 2;
  }

  pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export async function exportSimpleTablePdf(
  title: string,
  subtitle: string,
  headers: string[],
  rows: string[][],
  filename: string
): Promise<void> {
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-99999px';
  container.style.top = '0';
  container.style.width = '1020px';
  container.style.background = '#ffffff';
  container.style.color = '#0f172a';
  container.style.padding = '28px';
  container.style.fontFamily = '"Noto Sans", "Noto Sans Devanagari", "Noto Sans Gujarati", sans-serif';

  const headerCells = headers
    .map(
      (h) =>
        `<th style="border:1px solid #cbd5e1;padding:8px 10px;background:#1e3a8a;color:#fff;font-size:12px;text-align:left;">${escapeHtml(h)}</th>`
    )
    .join('');

  const bodyRows = rows
    .map(
      (r, idx) =>
        `<tr style="background:${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">${r
          .map((c) => `<td style="border:1px solid #e2e8f0;padding:7px 10px;font-size:11.5px;">${escapeHtml(c)}</td>`)
          .join('')}</tr>`
    )
    .join('');

  container.innerHTML = `
    <div style="border-bottom:3px solid #1e3a8a;padding-bottom:12px;margin-bottom:16px;">
      <div style="font-size:22px;font-weight:800;color:#1e3a8a;letter-spacing:0.3px;">${escapeHtml(title)}</div>
      <div style="font-size:12px;color:#475569;margin-top:4px;">${escapeHtml(subtitle)}</div>
    </div>
    <table style="width:100%;border-collapse:collapse;">
      <thead><tr>${headerCells}</tr></thead>
      <tbody>${bodyRows || `<tr><td colspan="${headers.length}" style="padding:16px;text-align:center;color:#64748b;">No records found</td></tr>`}</tbody>
    </table>
    <div style="margin-top:20px;font-size:10px;color:#64748b;text-align:right;">KRISHNA TRADERS & KRISHNA INTERIOR – Generated on ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</div>
  `;

  document.body.appendChild(container);
  try {
    await downloadElementAsPdf(container, filename, { format: 'a4', orientation: headers.length > 6 ? 'landscape' : 'portrait' });
  } finally {
    document.body.removeChild(container);
  }
}

function escapeHtml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
