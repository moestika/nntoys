import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate, formatRupiah } from './format';
import { ORDER_STATUS_CONFIG, type Order, type StoreSettings } from '../types/database';

interface LoadedImage {
  dataUrl: string;
  width: number;
  height: number;
}

function loadImageAsPngDataUrl(url: string): Promise<LoadedImage | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 200;
        canvas.height = img.naturalHeight || 80;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        resolve({
          dataUrl: canvas.toDataURL('image/png'),
          width: canvas.width,
          height: canvas.height,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

async function resolveStoreLogo(settings: StoreSettings): Promise<LoadedImage | null> {
  const candidates = [
    ...(settings.logo_url ? [settings.logo_url] : []),
    './logo.png',
  ];
  for (const src of candidates) {
    const loaded = await loadImageAsPngDataUrl(src);
    if (loaded) return loaded;
  }
  return null;
}

export async function downloadInvoicePdf(order: Order, settings: StoreSettings): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 16;

  // Top Orange Accent Bar
  doc.setFillColor(234, 88, 12); // orange-600
  doc.rect(0, 0, pageWidth, 4, 'F');

  // Header Left: Logo + Store Info
  let headerLeftY = 14;
  const logo = await resolveStoreLogo(settings);

  if (logo) {
    const maxLogoH = 16;
    const maxLogoW = 48;
    const ratio = Math.min(maxLogoW / logo.width, maxLogoH / logo.height);
    const drawW = logo.width * ratio;
    const drawH = logo.height * ratio;
    doc.addImage(logo.dataUrl, 'PNG', margin, headerLeftY, drawW, drawH);
    headerLeftY += drawH + 4;
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(15, 23, 42);
    doc.text(settings.store_name, margin, headerLeftY + 7);
    headerLeftY += 11;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  if (logo) {
    doc.text(settings.store_name, margin, headerLeftY);
    headerLeftY += 4.5;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  if (settings.tagline) {
    doc.text(settings.tagline, margin, headerLeftY);
    headerLeftY += 4;
  }
  const contactParts = [
    settings.whatsapp ? `WA: ${settings.whatsapp}` : '',
    settings.instagram ? `IG: ${settings.instagram}` : '',
  ].filter(Boolean);
  if (contactParts.length) {
    doc.text(contactParts.join('  |  '), margin, headerLeftY);
    headerLeftY += 4;
  }
  if (settings.address) {
    doc.text(settings.address, margin, headerLeftY);
    headerLeftY += 4;
  }

  // Header Right: INVOICE Title & Meta
  const rightX = pageWidth - margin;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(234, 88, 12);
  doc.text('INVOICE', rightX, 20, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(order.invoice_number, rightX, 27, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Tanggal: ${formatDate(order.created_at)}`, rightX, 32.5, { align: 'right' });
  doc.text(`Pembayaran: ${order.payment_method || 'Transfer Bank'}`, rightX, 37.5, {
    align: 'right',
  });

  // Status Badge
  const statusInfo = ORDER_STATUS_CONFIG[order.status] || ORDER_STATUS_CONFIG.PENDING;
  const statusText = statusInfo.label.toUpperCase();
  const badgeW = doc.getTextWidth(statusText) + 10;
  const badgeX = rightX - badgeW;
  const badgeY = 41;
  if (order.status === 'PAID' || order.status === 'COMPLETED') {
    doc.setFillColor(209, 250, 229);
    doc.setTextColor(4, 120, 87);
  } else if (order.status === 'CANCELLED') {
    doc.setFillColor(254, 226, 226);
    doc.setTextColor(185, 28, 28);
  } else if (order.status === 'SHIPPED') {
    doc.setFillColor(219, 234, 254);
    doc.setTextColor(29, 78, 216);
  } else {
    doc.setFillColor(254, 243, 199);
    doc.setTextColor(180, 83, 9);
  }
  doc.roundedRect(badgeX, badgeY, badgeW, 6.5, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(statusText, badgeX + badgeW / 2, badgeY + 4.4, { align: 'center' });

  // Divider
  const dividerY = Math.max(headerLeftY + 3, 52);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(margin, dividerY, rightX, dividerY);

  // Customer Info Box
  const custY = dividerY + 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('DITAGIHKAN KEPADA:', margin, custY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(order.customer_name, margin, custY + 5.5);

  let nextCustY = custY + 10.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  if (order.customer_phone) {
    doc.text(`Telp / WA: ${order.customer_phone}`, margin, nextCustY);
    nextCustY += 4.5;
  }
  if (order.customer_address) {
    const addrLines = doc.splitTextToSize(order.customer_address, 110);
    doc.text(addrLines, margin, nextCustY);
    nextCustY += addrLines.length * 4.5;
  }

  // Items Table
  const items = order.order_items || [];
  autoTable(doc, {
    startY: nextCustY + 4,
    margin: { left: margin, right: margin },
    head: [['No', 'Item', 'Keterangan', 'Qty', 'Harga', 'Subtotal']],
    body: items.map((item, idx) => [
      String(idx + 1),
      item.product_name,
      [item.product_series, item.product_condition].filter(Boolean).join(' • ') || '-',
      String(item.quantity),
      formatRupiah(item.unit_price),
      formatRupiah(item.subtotal),
    ]),
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      cellPadding: 3.2,
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [30, 41, 59],
      cellPadding: 3,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      3: { halign: 'center', cellWidth: 14 },
      4: { halign: 'right', cellWidth: 28 },
      5: { halign: 'right', cellWidth: 30, fontStyle: 'bold' },
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const finalY = ((doc as any).lastAutoTable?.finalY as number | undefined) || nextCustY + 30;

  // Totals Block (Right) + Payment Info (Left)
  const summaryTopY = finalY + 8;

  // Left: Payment / Bank Info
  let leftBlockY = summaryTopY;
  if (settings.bank_info) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    const bankLines = doc.splitTextToSize(settings.bank_info, 86);
    const boxH = Math.max(18, bankLines.length * 4.5 + 11);
    doc.roundedRect(margin, leftBlockY, 94, boxH, 2.5, 2.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('INFORMASI PEMBAYARAN', margin + 4, leftBlockY + 5.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(bankLines, margin + 4, leftBlockY + 11);
    leftBlockY += boxH + 4;
  }

  if (order.notes) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('CATATAN:', margin, leftBlockY + 3);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    const noteLines = doc.splitTextToSize(order.notes, 94);
    doc.text(noteLines, margin, leftBlockY + 7.5);
  }

  // Right: Totals
  const labelX = pageWidth - margin - 62;
  let totalY = summaryTopY + 4;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);

  doc.text('Subtotal', labelX, totalY);
  doc.text(formatRupiah(order.subtotal), rightX, totalY, { align: 'right' });
  totalY += 6;

  doc.text('Ongkos Kirim', labelX, totalY);
  doc.text(
    order.shipping_cost > 0 ? formatRupiah(order.shipping_cost) : 'Gratis',
    rightX,
    totalY,
    { align: 'right' }
  );
  totalY += 6;

  if (order.discount > 0) {
    doc.setTextColor(22, 163, 74);
    doc.text('Diskon', labelX, totalY);
    doc.text(`- ${formatRupiah(order.discount)}`, rightX, totalY, { align: 'right' });
    totalY += 6;
  }

  // Grand Total Highlight Box
  doc.setFillColor(234, 88, 12);
  doc.roundedRect(labelX - 4, totalY - 2, 66, 10, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(255, 255, 255);
  doc.text('TOTAL', labelX, totalY + 4.5);
  doc.text(formatRupiah(order.total_amount), rightX - 3, totalY + 4.5, { align: 'right' });

  // Footer
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, pageHeight - 18, rightX, pageHeight - 18);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    settings.invoice_footer || `Terima kasih sudah berbelanja di ${settings.store_name}!`,
    pageWidth / 2,
    pageHeight - 11,
    { align: 'center' }
  );

  const safeName = order.customer_name.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 24);
  doc.save(`${order.invoice_number}-${safeName}.pdf`);
}

export function buildWhatsappInvoiceSummary(order: Order, settings: StoreSettings): string {
  const itemsText = (order.order_items || [])
    .map(
      (i, idx) =>
        `${idx + 1}. ${i.product_name} (${i.quantity}x) = ${formatRupiah(i.subtotal)}`
    )
    .join('\n');

  const lines = [
    `*INVOICE ${settings.store_name.toUpperCase()}*`,
    `No: ${order.invoice_number}`,
    `Tanggal: ${formatDate(order.created_at)}`,
    `Pembeli: ${order.customer_name}`,
    '',
    '*Daftar Pesanan:*',
    itemsText,
    '',
    `Subtotal: ${formatRupiah(order.subtotal)}`,
    `Ongkir: ${order.shipping_cost > 0 ? formatRupiah(order.shipping_cost) : 'Gratis'}`,
    ...(order.discount > 0 ? [`Diskon: -${formatRupiah(order.discount)}`] : []),
    `*TOTAL: ${formatRupiah(order.total_amount)}*`,
    '',
    ...(settings.bank_info ? [`*Pembayaran:*\n${settings.bank_info}`, ''] : []),
    settings.invoice_footer || `Terima kasih sudah order di ${settings.store_name}!`,
  ];

  return lines.join('\n');
}
