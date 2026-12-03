export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function formatDate(dateStr: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(dateStr));
}

export function formatDateTime(dateStr: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(dateStr));
}

export function generateInvoiceNumber(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const rand = String(Math.floor(100 + Math.random() * 900));
  return `INV-${yyyy}${mm}${dd}-${rand}`;
}

export function normalizeWhatsapp(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function buildWhatsappOrderUrl(
  storeWhatsapp: string,
  productName: string,
  series: string,
  condition: string,
  price: number
): string {
  const phone = normalizeWhatsapp(storeWhatsapp);
  const text = `Halo admin nntoys.id! Saya mau order diecast ini:\n\n• *${productName}*\n• Seri: ${series}\n• Kondisi: ${condition}\n• Harga: ${formatRupiah(price)}\n\nApakah masih ready stock?`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

/**
 * Otomatis mengubah link share Google Drive menjadi direct image URL
 * agar bisa tampil di tag <img>.
 * Syarat: file/folder Google Drive harus di-set "Anyone with the link (Viewer)".
 */
export function normalizeImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  // Format: https://drive.google.com/file/d/FILE_ID/view?...
  const fileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch?.[1]) {
    return `https://drive.google.com/thumbnail?id=${fileMatch[1]}&sz=w1000`;
  }

  // Format: https://drive.google.com/open?id=FILE_ID atau uc?id=FILE_ID
  const idMatch = trimmed.match(/drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([a-zA-Z0-9_-]+)/);
  if (idMatch?.[1]) {
    return `https://drive.google.com/thumbnail?id=${idMatch[1]}&sz=w1000`;
  }

  return trimmed;
}

