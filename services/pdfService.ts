
import { jsPDF } from "jspdf";
import { GeneratedImage } from "../types";

export const generateBookPDF = (
  images: GeneratedImage[],
  title: string,
  authorName: string,
  mode: string,
  coverImageUrl?: string | null
) => {
  // A4 size: 210 x 297 mm
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // --- Cover Page ---
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, pageHeight, "F");

  // If Cover Image exists, make it the background or main feature
  if (coverImageUrl) {
      // Draw image filling most of the page or centrally
      const imgMargin = 0; // Full bleed style or slight margin
      doc.addImage(coverImageUrl, "PNG", 0, 0, pageWidth, pageHeight, undefined, 'FAST');
      
      // Overlay a semi-transparent box for text legibility
      doc.setFillColor(255, 255, 255);
      doc.setGState(new (doc as any).GState({ opacity: 0.85 }));
      doc.roundedRect(20, pageHeight / 2 - 40, pageWidth - 40, 80, 5, 5, "F");
      doc.setGState(new (doc as any).GState({ opacity: 1.0 }));
      
      // Title logic updates to center inside the box
      doc.setFont("helvetica", "bold");
      doc.setTextColor(33, 33, 33);
      doc.setFontSize(32);
      
      // Split title if too long
      const splitTitle = doc.splitTextToSize(title.toUpperCase(), pageWidth - 60);
      let textY = pageHeight / 2 - 15;
      doc.text(splitTitle, pageWidth / 2, textY, { align: "center" });

      textY += (splitTitle.length * 12);
      
      doc.setFont("helvetica", "normal");
      doc.setFontSize(14);
      doc.setTextColor(50, 50, 50);
      doc.text("Coloring Book For", pageWidth / 2, textY, { align: "center" });
      
      textY += 10;
      doc.setFont("helvetica", "bolditalic");
      doc.setFontSize(24);
      doc.setTextColor(0, 0, 0);
      doc.text(authorName, pageWidth / 2, textY, { align: "center" });

  } else {
      // Fallback: Standard Decorative Layout
      if (mode === 'Kids') {
          doc.setFillColor(230, 230, 250);
          for(let i=0; i<20; i++) {
              const r = Math.random() * 15 + 5;
              const x = Math.random() * pageWidth;
              const y = Math.random() * pageHeight;
              doc.circle(x, y, r, 'F');
          }
          doc.setFillColor(255, 255, 255);
      } else {
          doc.setDrawColor(200, 200, 200);
          doc.setLineWidth(0.2);
          const step = 20;
          for (let x = 0; x <= pageWidth; x += step) doc.line(x, 0, x, pageHeight);
          for (let y = 0; y <= pageHeight; y += step) doc.line(0, y, pageWidth, y);
      }

      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(50, 50, 50);
      doc.setLineWidth(1);
      doc.roundedRect(20, 40, pageWidth - 40, pageHeight - 80, 5, 5, 'FD');

      doc.setDrawColor(33, 33, 33);
      doc.setLineWidth(1.5);
      doc.rect(25, 45, pageWidth - 50, pageHeight - 90);

      // Title
      doc.setFont("helvetica", "bold");
      doc.setTextColor(33, 33, 33);
      doc.setFontSize(40);
      doc.text(title.toUpperCase(), pageWidth / 2, 80, { align: "center", maxWidth: pageWidth - 70 });

      doc.setFont("helvetica", "normal");
      doc.setFontSize(16);
      doc.setTextColor(80, 80, 80);
      doc.text("A UNIQUE COLORING ADVENTURE FOR", pageWidth / 2, 115, { align: "center" });

      doc.setFont("helvetica", "bolditalic");
      doc.setFontSize(50);
      doc.setTextColor(0, 0, 0);
      doc.text(authorName, pageWidth / 2, 140, { align: "center" });
      
      doc.setLineWidth(1);
      doc.line(pageWidth/2 - 30, 155, pageWidth/2 + 30, 155);
  }

  // --- Content Pages ---
  images.forEach((img, index) => {
    doc.addPage();
    
    // Page Number
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(50, 50, 50);
    doc.text(`${index + 1}`, pageWidth - 15, pageHeight - 15, { align: "right" });
    
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.5);
    doc.circle(pageWidth - 14, pageHeight - 16, 6);

    const margin = 20;
    const maxImgWidth = pageWidth - (margin * 2);
    const maxImgHeight = pageHeight - (margin * 2) - 20;

    doc.addImage(img.url, "PNG", margin, margin, maxImgWidth, maxImgHeight, undefined, 'FAST');
    
    // Cut line
    doc.setDrawColor(200, 200, 200);
    doc.setLineDashPattern([2, 2], 0);
    doc.line(10, 0, 10, pageHeight);
    doc.setLineDashPattern([], 0);
  });

  doc.save(`${title.replace(/\s+/g, '_')}_Coloring_Book.pdf`);
};
