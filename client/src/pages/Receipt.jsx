import { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api/axios';
import toast from 'react-hot-toast';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import {
  ArrowLeft, Printer, Download, FileText, Receipt as ReceiptIcon,
  Phone, Mail, MapPin, Share2, Eye, ZoomIn,
} from 'lucide-react';

const fmt = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function Receipt() {
  const { id } = useParams();
  const [sale, setSale] = useState(null);
  const [settings, setSettings] = useState(null);
  const [format, setFormat] = useState('80mm'); // Default to 80mm (thermal) for phone
  const [downloading, setDownloading] = useState(false);
  const [zoom, setZoom] = useState(false);
  const printRef = useRef(null);

  useEffect(() => {
    Promise.all([api.get(`/sales/${id}`), api.get('/settings')])
      .then(([s, st]) => { setSale(s.data); setSettings(st.data); })
      .catch(() => toast.error('Failed to load receipt'));
  }, [id]);

  if (!sale || !settings) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-electric-500 border-t-transparent" />
      </div>
    );
  }

  const symbol = settings.currencySymbol || 'Rs.';

  // ============ PRINT (mobile-friendly, no popup) ============
  const handlePrint = () => {
    const content = printRef.current?.innerHTML;
    if (!content) return toast.error('Nothing to print');

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(`
      <html>
        <head>
          <title>${sale.invoiceNo}</title>
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <script src="https://cdn.tailwindcss.com"></script>
          <style>
            * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            body { margin: 0; padding: 0; background: #fff; color: #000; font-family: 'Inter', Arial, sans-serif; }
            @page { size: ${format === 'a4' ? 'A4' : format === '80mm' ? '80mm auto' : '58mm auto'}; margin: ${format === 'a4' ? '0' : '3mm'}; }
            @media print {
              html, body { width: ${format === 'a4' ? '210mm' : format === '80mm' ? '80mm' : '58mm'}; }
              .no-print { display: none !important; }
            }
            .invoice-wrapper { width: 100%; max-width: ${format === 'a4' ? '210mm' : format === '80mm' ? '80mm' : '58mm'}; margin: 0 auto; }
          </style>
        </head>
        <body>
          <div class="invoice-wrapper">${content}</div>
        </body>
      </html>
    `);
    doc.close();

    setTimeout(() => {
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      } catch (err) {
        toast.error('Print failed — try PDF instead');
      }
      setTimeout(() => document.body.removeChild(iframe), 1000);
    }, 600);
  };

  // ============ PDF (mobile-friendly) ============
  const handlePDF = async () => {
    if (!printRef.current) return;
    setDownloading(true);
    try {
      const node = printRef.current;
      const canvas = await html2canvas(node, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
        windowWidth: node.scrollWidth,
        windowHeight: node.scrollHeight,
      });
      const imgData = canvas.toDataURL('image/jpeg', 0.95);

      let pdf;
      if (format === 'a4') {
        pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
        const pageW = pdf.internal.pageSize.getWidth();
        const pageH = pdf.internal.pageSize.getHeight();
        const imgH = (canvas.height * pageW) / canvas.width;
        if (imgH <= pageH) {
          pdf.addImage(imgData, 'JPEG', 0, 0, pageW, imgH);
        } else {
          let heightLeft = imgH, position = 0;
          pdf.addImage(imgData, 'JPEG', 0, position, pageW, imgH);
          heightLeft -= pageH;
          while (heightLeft > 0) {
            position = heightLeft - imgH;
            pdf.addPage();
            pdf.addImage(imgData, 'JPEG', 0, position, pageW, imgH);
            heightLeft -= pageH;
          }
        }
      } else {
        const pw = format === '80mm' ? 80 : 58;
        const imgH = (canvas.height * pw) / canvas.width;
        const ph = Math.max(imgH + 10, 100);
        pdf = new jsPDF({ unit: 'mm', format: [pw, ph], orientation: 'portrait' });
        pdf.addImage(imgData, 'JPEG', 0, 2, pw, imgH);
      }

      const filename = `${sale.invoiceNo}-${format}.pdf`;

      // ✅ Mobile-friendly: try Web Share API first, fallback to download
      const blob = pdf.output('blob');
      const file = new File([blob], filename, { type: 'application/pdf' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: filename,
            text: `Invoice ${sale.invoiceNo}`,
          });
          toast.success('Shared successfully');
        } catch (err) {
          if (err.name !== 'AbortError') {
            pdf.save(filename);
            toast.success('PDF downloaded');
          }
        }
      } else {
        pdf.save(filename);
        toast.success('PDF downloaded');
      }
    } catch (err) {
      console.error(err);
      toast.error('PDF failed — try Print');
    } finally {
      setDownloading(false);
    }
  };

  // ============ SHARE ============
  const handleShare = async () => {
    if (!navigator.share) {
      return toast.error('Share not supported on this device');
    }
    try {
      await navigator.share({
        title: `Invoice ${sale.invoiceNo}`,
        text: `Invoice ${sale.invoiceNo} — ${symbol} ${fmt(sale.grandTotal)}\nThank you for shopping with us!`,
        url: window.location.href,
      });
    } catch (err) {
      if (err.name !== 'AbortError') toast.error('Share failed');
    }
  };

  return (
    <div className="space-y-4 animate-fade-in pb-24 md:pb-0">
      {/* Top bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
        <Link to="/sales" className="btn-ghost self-start">
          <ArrowLeft className="w-4 h-4" /> Back
        </Link>
        <div className="hidden sm:flex flex-wrap gap-2">
          <FormatPicker format={format} setFormat={setFormat} />
          <button onClick={handlePrint} className="btn-secondary">
            <Printer className="w-4 h-4" /> Print
          </button>
          <button onClick={handlePDF} disabled={downloading} className="btn-primary">
            <Download className="w-4 h-4" /> {downloading ? '…' : 'PDF'}
          </button>
          <button onClick={handleShare} className="btn-secondary">
            <Share2 className="w-4 h-4" /> Share
          </button>
        </div>
      </div>

      {/* Preview — scrollable, mobile-friendly */}
      <div className="relative">
        <div
          className={`bg-navy-800/40 rounded-2xl p-2 sm:p-4 overflow-auto ${
            zoom ? 'max-h-[80vh]' : 'max-h-[60vh] sm:max-h-none'
          }`}
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'flex-start',
          }}
        >
          {/* Wrapper with responsive scale for A4 on mobile */}
          <div
            style={{
              transform: format === 'a4' ? 'scale(var(--scale, 0.4))' : 'scale(1)',
              transformOrigin: 'top center',
              width: format === 'a4' ? '210mm' : 'auto',
            }}
            className="a4-scale-wrapper"
          >
            <div ref={printRef}>
              {format === 'a4'
                ? <A4Invoice sale={sale} settings={settings} symbol={symbol} />
                : <ThermalReceipt sale={sale} settings={settings} symbol={symbol} format={format} />}
            </div>
          </div>
        </div>

        {/* Zoom toggle */}
        <button
          onClick={() => setZoom((z) => !z)}
          className="absolute bottom-3 right-3 p-2 rounded-full bg-navy-700/90 hover:bg-navy-600 text-white shadow-lg no-print"
          title={zoom ? 'Zoom out' : 'Zoom in'}
        >
          <ZoomIn className="w-4 h-4" />
        </button>
      </div>

      {/* Mobile bottom action bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-navy-800/95 backdrop-blur border-t border-navy-700 p-3 z-30 no-print">
        <div className="flex flex-col gap-2">
          <FormatPicker format={format} setFormat={setFormat} fullWidth />
          <div className="grid grid-cols-3 gap-2">
            <button onClick={handlePrint} className="btn-secondary text-xs py-2">
              <Printer className="w-4 h-4" /> Print
            </button>
            <button onClick={handlePDF} disabled={downloading} className="btn-primary text-xs py-2">
              <Download className="w-4 h-4" /> {downloading ? '…' : 'PDF'}
            </button>
            <button onClick={handleShare} className="btn-secondary text-xs py-2">
              <Share2 className="w-4 h-4" /> Share
            </button>
          </div>
        </div>
      </div>

      {/* Responsive scale CSS for A4 preview on mobile */}
      <style>{`
        .a4-scale-wrapper {
          --scale: 1;
        }
        @media (max-width: 768px) {
          .a4-scale-wrapper {
            --scale: 0.42;
          }
        }
        @media (max-width: 480px) {
          .a4-scale-wrapper {
            --scale: 0.36;
          }
        }
      `}</style>
    </div>
  );
}

// ===== Format Picker =====
function FormatPicker({ format, setFormat, fullWidth }) {
  return (
    <div className={`flex bg-navy-800 rounded-xl p-1 border border-navy-600 ${fullWidth ? 'w-full' : ''}`}>
      {[
        { v: '58mm', l: '58mm', icon: ReceiptIcon },
        { v: '80mm', l: '80mm', icon: ReceiptIcon },
        { v: 'a4', l: 'A4', icon: FileText },
      ].map(({ v, l, icon: Icon }) => (
        <button
          key={v}
          onClick={() => setFormat(v)}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 flex-1 ${
            format === v ? 'bg-electric-500 text-white' : 'text-gray-400 hover:text-white'
          }`}
        >
          <Icon className="w-3.5 h-3.5" /> {l}
        </button>
      ))}
    </div>
  );
}

/* ============================================================
   A4 INVOICE (same as before)
   ============================================================ */
function A4Invoice({ sale, settings, symbol }) {
  const date = new Date(sale.createdAt);
  const dateStr = date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const timeStr = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

  return (
    <div className="bg-white text-black shadow-2xl" style={{ width: '210mm', minHeight: '297mm', fontFamily: "'Inter', Arial, sans-serif", position: 'relative', overflow: 'hidden' }}>
      <div style={{ background: '#000', color: '#fff', padding: '28px 36px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: -40, right: -40, width: 400, height: 400, backgroundImage: 'repeating-linear-gradient(45deg, rgba(255,255,255,0.08), rgba(255,255,255,0.08) 8px, transparent 8px, transparent 16px)', transform: 'rotate(15deg)' }} />
        <div style={{ position: 'relative', zIndex: 1 }}>
          {settings.logoBase64 ? (
            <img src={settings.logoBase64} alt="logo" style={{ height: 70, width: 'auto', objectFit: 'contain', marginBottom: 8 }} />
          ) : (
            <div style={{ fontSize: 44, fontWeight: 900, letterSpacing: 6, lineHeight: 1, marginBottom: 4 }}>{settings.businessName || 'NIMNEX'}</div>
          )}
          {settings.businessTagline && (
            <div style={{ fontSize: 11, letterSpacing: 8, fontWeight: 500, marginTop: 6, color: '#ccc' }}>{settings.businessTagline}</div>
          )}
        </div>
        <div style={{ textAlign: 'right', position: 'relative', zIndex: 1 }}>
          <div style={{ fontSize: 12, letterSpacing: 4, color: '#aaa', fontWeight: 300 }}>RETAIL STORE</div>
        </div>
      </div>

      <div style={{ padding: '24px 36px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 44, height: 44, background: '#000', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
              <FileText style={{ width: 24, height: 24 }} />
            </div>
            <div>
              <div style={{ fontSize: 34, fontWeight: 900, letterSpacing: 3, lineHeight: 1 }}>INVOICE</div>
              <div style={{ fontSize: 12, letterSpacing: 6, color: '#555', marginTop: 2 }}>BILL</div>
            </div>
          </div>
          <div style={{ fontStyle: 'italic', fontSize: 14, marginTop: 12, borderBottom: '2px solid #000', display: 'inline-block', paddingBottom: 4, fontWeight: 500 }}>
            {settings.receiptFooter || 'Thank you for choosing us!'}
          </div>
        </div>
        <div style={{ background: '#000', color: '#fff', borderRadius: 12, padding: '14px 18px', fontSize: 12, minWidth: 240 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><span style={{ opacity: 0.75 }}>Invoice No</span><span style={{ fontWeight: 700 }}>{sale.invoiceNo}</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><span style={{ opacity: 0.75 }}>Date</span><span style={{ fontWeight: 600 }}>{dateStr}</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ opacity: 0.75 }}>Time</span><span style={{ fontWeight: 600 }}>{timeStr}</span></div>
        </div>
      </div>

      <div style={{ padding: '20px 36px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ border: '1.5px solid #000', borderRadius: 12, minWidth: 340, overflow: 'hidden' }}>
          <div style={{ background: '#000', color: '#fff', padding: '8px 14px', fontSize: 13, fontWeight: 700, letterSpacing: 1 }}>👤 Customer Details</div>
          <div style={{ padding: '12px 16px', fontSize: 12, lineHeight: 1.8 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '70px 1fr' }}><span style={{ color: '#555' }}>Name</span><span style={{ fontWeight: 600 }}>: {sale.customerName || 'Walk-in Customer'}</span></div>
            <div style={{ display: 'grid', gridTemplateColumns: '70px 1fr' }}><span style={{ color: '#555' }}>Phone</span><span>: {sale.customerPhone || '—'}</span></div>
            <div style={{ display: 'grid', gridTemplateColumns: '70px 1fr' }}><span style={{ color: '#555' }}>Email</span><span>: {sale.customerEmail || '—'}</span></div>
            <div style={{ display: 'grid', gridTemplateColumns: '70px 1fr' }}><span style={{ color: '#555' }}>Address</span><span>: {sale.customerAddress || settings.businessAddress || '—'}</span></div>
          </div>
        </div>
        <div style={{ textAlign: 'right', paddingTop: 10 }}>
          <div style={{ fontFamily: "'Brush Script MT', 'Segoe Script', cursive", fontSize: 46, fontWeight: 700, lineHeight: 1 }}>{settings.invoiceThankYou || 'Thank You!'}</div>
          <div style={{ borderBottom: '2px solid #000', marginTop: 4, marginLeft: 'auto', width: 200 }} />
          <div style={{ fontSize: 12, fontStyle: 'italic', marginTop: 6 }}>{settings.invoiceThankYouSub || 'For shopping with us'} ♡</div>
        </div>
      </div>

      <div style={{ padding: '20px 36px 0' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead>
            <tr style={{ background: '#000', color: '#fff' }}>
              <th style={{ padding: '10px 8px', textAlign: 'center', border: '1px solid #000', width: 40 }}>No</th>
              <th style={{ padding: '10px 8px', textAlign: 'left', border: '1px solid #000' }}>Product / Item</th>
              <th style={{ padding: '10px 8px', textAlign: 'center', border: '1px solid #000', width: 60 }}>Size</th>
              <th style={{ padding: '10px 8px', textAlign: 'center', border: '1px solid #000', width: 60 }}>Qty</th>
              <th style={{ padding: '10px 8px', textAlign: 'right', border: '1px solid #000', width: 110 }}>Unit Price ({symbol})</th>
              <th style={{ padding: '10px 8px', textAlign: 'right', border: '1px solid #000', width: 120 }}>Total ({symbol})</th>
            </tr>
          </thead>
          <tbody>
            {sale.items.map((it, idx) => (
              <tr key={idx}>
                <td style={{ padding: '10px 8px', textAlign: 'center', border: '1px solid #ccc', fontWeight: 700 }}>{idx + 1}</td>
                <td style={{ padding: '10px 8px', border: '1px solid #ccc' }}>
                  <div style={{ fontWeight: 700 }}>{it.name}</div>
                  {it.sku && <div style={{ fontSize: 10, color: '#666' }}>SKU: {it.sku}</div>}
                  {it.color && <div style={{ fontSize: 10, color: '#666' }}>Color: {it.color}</div>}
                  {it.warranty && <div style={{ fontSize: 10, color: '#666' }}>Warranty: {it.warranty}</div>}
                  {it.serialNumber && <div style={{ fontSize: 10, color: '#666' }}>S/N: {it.serialNumber}</div>}
                </td>
                <td style={{ padding: '10px 8px', textAlign: 'center', border: '1px solid #ccc' }}>{it.size || '—'}</td>
                <td style={{ padding: '10px 8px', textAlign: 'center', border: '1px solid #ccc', fontWeight: 700 }}>{it.quantity}</td>
                <td style={{ padding: '10px 8px', textAlign: 'right', border: '1px solid #ccc' }}>{fmt(it.price)}</td>
                <td style={{ padding: '10px 8px', textAlign: 'right', border: '1px solid #ccc', fontWeight: 700 }}>{fmt(it.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ padding: '20px 36px 0', display: 'flex', justifyContent: 'flex-end' }}>
        <div style={{ width: '50%', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', border: '1px solid #000', borderRadius: 8, fontSize: 13 }}>
            <span style={{ fontWeight: 600 }}>Subtotal</span><span style={{ fontWeight: 700 }}>: {symbol} {fmt(sale.subtotal)}</span>
          </div>
          {sale.discountAmount > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 14px', border: '1px solid #000', borderRadius: 8, fontSize: 13 }}>
              <span style={{ fontWeight: 600 }}>Discount</span><span style={{ fontWeight: 700 }}>: - {symbol} {fmt(sale.discountAmount)}</span>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px', background: '#000', color: '#fff', borderRadius: 10, fontSize: 16, fontWeight: 800 }}>
            <span>Total Amount</span><span>: {symbol} {fmt(sale.grandTotal)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 14px', border: '1px solid #000', borderRadius: 8, fontSize: 12 }}>
            <span style={{ fontWeight: 600 }}>Paid ({sale.paymentMethod})</span><span style={{ fontWeight: 700 }}>: {symbol} {fmt(sale.paidAmount)}</span>
          </div>
          {sale.balanceDue > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 14px', border: '1px solid #000', borderRadius: 8, fontSize: 12 }}>
              <span style={{ fontWeight: 600 }}>Balance Due</span><span style={{ fontWeight: 700, color: '#c00' }}>: {symbol} {fmt(sale.balanceDue)}</span>
            </div>
          )}
        </div>
      </div>

      <div style={{ padding: '24px 36px 0' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12 }}>
          {settings.businessPhone && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 28, height: 28, background: '#000', color: '#fff', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Phone style={{ width: 14, height: 14 }} /></div>
              <span style={{ fontWeight: 700 }}>{settings.businessPhone}</span>
            </div>
          )}
          {settings.businessEmail && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 28, height: 28, background: '#000', color: '#fff', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Mail style={{ width: 14, height: 14 }} /></div>
              <span style={{ fontWeight: 700 }}>{settings.businessEmail}</span>
            </div>
          )}
          {settings.businessAddress && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 28, height: 28, background: '#000', color: '#fff', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><MapPin style={{ width: 14, height: 14 }} /></div>
              <span style={{ fontWeight: 700 }}>{settings.businessAddress}</span>
            </div>
          )}
        </div>
      </div>

      <div style={{ marginTop: 24, background: '#000', color: '#fff', padding: '16px 36px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, letterSpacing: 2 }}>
        <div style={{ fontSize: 20, fontWeight: 900, letterSpacing: 4 }}>{settings.businessName || 'NIMNEX'}</div>
        <div style={{ fontSize: 10, letterSpacing: 3, color: '#ccc' }}>THANK YOU FOR YOUR BUSINESS</div>
      </div>
    </div>
  );
}

/* ============================================================
   THERMAL RECEIPT (58mm / 80mm)
   ============================================================ */
function ThermalReceipt({ sale, settings, symbol, format }) {
  const is58 = format === '58mm';
  const date = new Date(sale.createdAt);

  return (
    <div
      style={{
        width: is58 ? '58mm' : '80mm',
        background: '#fff',
        color: '#000',
        padding: is58 ? '6mm 3mm' : '8mm 4mm',
        fontFamily: "'Courier New', monospace",
        fontSize: is58 ? 9 : 11,
        lineHeight: 1.4,
        boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
      }}
    >
      <div style={{ textAlign: 'center', borderBottom: '1px dashed #000', paddingBottom: 8, marginBottom: 8 }}>
        {settings.logoBase64 && <img src={settings.logoBase64} alt="logo" style={{ maxHeight: is58 ? 34 : 44, margin: '0 auto 4px', display: 'block' }} />}
        <div style={{ fontSize: is58 ? 13 : 16, fontWeight: 900, letterSpacing: 1 }}>{settings.businessName || 'NIMNEX BRAND POS'}</div>
        {settings.businessTagline && <div style={{ fontSize: is58 ? 7 : 9, letterSpacing: 1, marginTop: 1 }}>{settings.businessTagline}</div>}
        {settings.businessPhone && <div style={{ fontSize: is58 ? 8 : 10 }}>Tel: {settings.businessPhone}</div>}
        {settings.businessAddress && <div style={{ fontSize: is58 ? 7 : 9 }}>{settings.businessAddress}</div>}
      </div>

      <div style={{ fontSize: is58 ? 8 : 10, marginBottom: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Invoice:</span><span style={{ fontWeight: 700 }}>{sale.invoiceNo}</span></div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Date:</span><span>{date.toLocaleString()}</span></div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Customer:</span><span>{sale.customerName}</span></div>
      </div>

      <div style={{ borderTop: '1px dashed #000', borderBottom: '1px dashed #000', padding: '6px 0', marginBottom: 6 }}>
        {sale.items.map((it, idx) => (
          <div key={idx} style={{ marginBottom: 4 }}>
            <div style={{ fontWeight: 700 }}>{it.name}{it.size && ` (${it.size})`}{it.color && ` ${it.color}`}</div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>{it.quantity} × {fmt(it.price)}</span>
              <span style={{ fontWeight: 700 }}>{fmt(it.total)}</span>
            </div>
          </div>
        ))}
      </div>

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Subtotal</span><span>{symbol} {fmt(sale.subtotal)}</span></div>
        {sale.discountAmount > 0 && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Discount</span><span>- {symbol} {fmt(sale.discountAmount)}</span></div>}
        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900, fontSize: is58 ? 11 : 13, borderTop: '1px solid #000', marginTop: 4, paddingTop: 4 }}>
          <span>TOTAL</span><span>{symbol} {fmt(sale.grandTotal)}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Paid</span><span>{symbol} {fmt(sale.paidAmount)}</span></div>
        {sale.balanceDue > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}><span>Balance Due</span><span>{symbol} {fmt(sale.balanceDue)}</span></div>}
        {sale.changeGiven > 0 && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Change</span><span>{symbol} {fmt(sale.changeGiven)}</span></div>}
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Payment</span><span style={{ fontWeight: 700, textTransform: 'uppercase' }}>{sale.paymentMethod}</span></div>
      </div>

      <div style={{ textAlign: 'center', borderTop: '1px dashed #000', paddingTop: 8, marginTop: 8, fontSize: is58 ? 8 : 10 }}>
        <div style={{ fontWeight: 700, marginBottom: 2 }}>★ THANK YOU ★</div>
        <div>{settings.receiptFooter || 'Come again!'}</div>
        {settings.businessWebsite && <div style={{ marginTop: 2 }}>{settings.businessWebsite}</div>}
      </div>
    </div>
  );
}
