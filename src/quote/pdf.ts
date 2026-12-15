export interface PdfImage {
  title: string;
  dataUrl: string;
}

export interface PdfDoc {
  title: string;
  ref: string;
  assessment: boolean;
  example: boolean;
  lines: string[];
  totals: string[];
  disclaimer: string;
  images: PdfImage[];
}

export async function downloadQuotePdf(doc: PdfDoc): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const margin = 40;
  let y = 46;

  pdf.setFillColor(255, 196, 0);
  pdf.rect(margin, 32, 36, 6, 'F');
  pdf.setFillColor(227, 27, 35);
  pdf.rect(margin, 62, 36, 6, 'F');
  pdf.setTextColor(20, 20, 20);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.text('BF', margin + 8, 56);
  pdf.setFontSize(13);
  pdf.text('Barry Field Crash Repairs', margin + 48, 50);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.text("Corban's Sq, Cork, T23 NV22", margin + 48, 64);

  y = 96;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.text(doc.title, margin, y);
  y += 16;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.text(doc.ref, margin, y);
  y += 16;
  if (doc.example) {
    pdf.setTextColor(120, 70, 0);
    pdf.text(doc.assessment ? 'In-person assessment — no online price' : 'Example prices — not a final invoice', margin, y);
    pdf.setTextColor(20, 20, 20);
    y += 16;
  }

  const writeBlock = (text: string) => {
    const wrapped = pdf.splitTextToSize(text, pageWidth - margin * 2) as string[];
    if (y + wrapped.length * 13 > 780) {
      pdf.addPage();
      y = 48;
    }
    pdf.text(wrapped, margin, y);
    y += wrapped.length * 13 + 4;
  };

  pdf.setFontSize(10);
  doc.lines.forEach(writeBlock);
  y += 6;
  pdf.setFont('helvetica', 'bold');
  doc.totals.forEach(writeBlock);
  pdf.setFont('helvetica', 'normal');
  y += 8;
  writeBlock(doc.disclaimer);

  for (const image of doc.images.slice(0, 8)) {
    if (y > 620) {
      pdf.addPage();
      y = 48;
    }
    writeBlock(image.title);
    try {
      const kind = image.dataUrl.includes('image/png') ? 'PNG' : 'JPEG';
      pdf.addImage(image.dataUrl, kind, margin, y, 220, 124);
      y += 136;
    } catch {
      writeBlock('(image unavailable)');
    }
  }

  const safeName = doc.ref.replace(/\s*·\s*/g, '-').replace(/[^\w.-]+/g, '-').replace(/-+/g, '-');
  pdf.save(`Barry-Field-${safeName}.pdf`);
}
