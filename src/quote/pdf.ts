export interface PdfPicture {
  caption: string;
  dataUrl: string;
}

export interface PdfLine {
  text: string;
  pictures: PdfPicture[];
}

export interface PdfDoc {
  title: string;
  ref: string;
  assessment: boolean;
  example: boolean;
  lines: PdfLine[];
  totals: string[];
  disclaimer: string;
  photosTitle: string;
  gallery: PdfPicture[];
}

export async function downloadQuotePdf(doc: PdfDoc): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const margin = 40;
  const contentWidth = pageWidth - margin * 2;
  let y = 46;
  let imageAlias = 0;

  const newPage = () => {
    pdf.addPage();
    y = 48;
  };

  const writeBlock = (text: string, size = 10) => {
    pdf.setFontSize(size);
    const wrapped = pdf.splitTextToSize(text, contentWidth) as string[];
    if (y + wrapped.length * 13 > 780) newPage();
    pdf.text(wrapped, margin, y);
    y += wrapped.length * 13 + 4;
  };

  const drawJpeg = (picture: PdfPicture, x: number, yPos: number, w: number, h: number) => {
    imageAlias += 1;
    const alias = `img${imageAlias}`;
    pdf.addImage(picture.dataUrl, 'JPEG', x, yPos, w, h, alias);
  };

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

  pdf.setFont('helvetica', 'normal');
  for (const line of doc.lines) {
    writeBlock(line.text);
    if (!line.pictures.length) continue;
    const thumbW = 108;
    const thumbH = 72;
    const gap = 8;
    let x = margin;
    for (const picture of line.pictures) {
      if (x + thumbW > margin + contentWidth) {
        x = margin;
        y += thumbH + 8;
      }
      if (y + thumbH > 780) {
        newPage();
        x = margin;
      }
      try {
        drawJpeg(picture, x, y, thumbW, thumbH);
      } catch {
        writeBlock('(image unavailable)');
      }
      x += thumbW + gap;
    }
    y += thumbH + 10;
  }

  y += 6;
  pdf.setFont('helvetica', 'bold');
  doc.totals.forEach((line) => writeBlock(line));
  pdf.setFont('helvetica', 'normal');
  y += 8;
  writeBlock(doc.disclaimer);

  if (doc.gallery.length) {
    y += 8;
    if (y > 700) newPage();
    pdf.setFont('helvetica', 'bold');
    writeBlock(doc.photosTitle, 14);
    pdf.setFont('helvetica', 'normal');
    const columns = 2;
    const gap = 12;
    const cellW = (contentWidth - gap) / columns;
    const cellH = cellW * 0.68;
    const captionH = 22;
    const blockH = captionH + cellH + 10;
    let column = 0;
    for (const picture of doc.gallery) {
      if (column === 0 && y + blockH > 790) newPage();
      const x = margin + column * (cellW + gap);
      const caption = pdf.splitTextToSize(picture.caption, cellW).slice(0, 2) as string[];
      pdf.setFontSize(8);
      pdf.text(caption, x, y + 9);
      try {
        drawJpeg(picture, x, y + captionH, cellW, cellH);
      } catch {
        pdf.setFontSize(9);
        pdf.text('(image unavailable)', x, y + captionH);
      }
      column += 1;
      if (column === columns) {
        column = 0;
        y += blockH;
      }
    }
  }

  const safeName = doc.ref.replace(/\s*·\s*/g, '-').replace(/[^\w.-]+/g, '-').replace(/-+/g, '-');
  if (new URLSearchParams(location.search).has('fresh')) {
    (window as Window & { __quotePdf?: string }).__quotePdf = pdf.output('datauristring');
  }
  pdf.save(`Barry-Field-${safeName}.pdf`);
}
