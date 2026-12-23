import { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api/axios';
import toast from 'react-hot-toast';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import {
  ArrowLeft,
  Printer,
  Download,
  FileText,
  Receipt as ReceiptIcon,
  Phone,
  Mail,
  MapPin,
  Truck,
  CheckCircle2,
} from 'lucide-react';

const fmt = (n) =>
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function Receipt() {
  const { id } = useParams();
  const [sale, setSale] = useState(null);
  const [settings, setSettings] = useState(null);
  const [format, setFormat] = useState('a4'); // '58mm' | '80mm' | 'a4'
  const [downloading, setDownloading] = useState(false);
  const printRef = useRef(null);

  useEffect(() => {
    Promise.all([api.get(`/sales/${id}`), api.get('/settings')])
      .then(([s, st]) => {
        setSale(s.data);
        setSettings(st.data);
      })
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
  const delivery = Number(settings.deliveryCharge) || 0;
  const grandWithDelivery = sale.grandTotal + delivery;

  // -------------------- PRINT --------------------
  const handlePrint = () => {
    const w = format === '58mm' ? 240 : format === '80mm' ? 320 : 900;
    const win = window.open('', '_blank', `width=${w},height=900`);
    if (!win) return toast.error('Popup blocked. Allow popups to print.');

    const content = printRef.current.innerHTML;
    win.document.write(`
      <html>
        <head>
          <title>${sale.invoiceNo}</title>
          <script src="https://cdn.tailwindcss.com"></script>
          <style>
            body { margin: 0; padding: 0; background: #fff; color: #000; font-family: 'Inter', Arial, sans-serif; }
            .no-print { display: none !important; }
            @media print {
              @page { margin: ${format === 'a4' ? '0' : '4mm'}; size: auto; }
            }
            .invoice-wrapper { width: ${format === 'a4' ? '100%' : format === '80mm' ? '80mm' : '58mm'}; margin: 0 auto; }
            .diagonal-stripes {
              background-image: repeating-linear-gradient(-45deg, #000, #000 12px, #fff 12px, #fff 24px);
            }
          </style>
        </head>
        <body>
          <div class="invoice-wrapper">${content}</div>
        </body>
      </html>
    `);
    win.document.close();
    setTimeout(() => {
      win.focus();
      win.print();
    }, 800);
  };

  // -------------------- PDF (html2canvas → jsPDF) --------------------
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
      });
      const imgData = canvas.toDataURL('image/jpeg', 0.95);

      let pdf;
      if (format === 'a4') {
        pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
        const pageW = pdf.internal.pageSize.getWidth();
        const pageH = pdf.internal.pageSize.getHeight();
        const imgW = pageW;
        const imgH = (canvas.height * imgW) / canvas.width;

        if (imgH <= pageH) {
          pdf.addImage(imgData, 'JPEG', 0, 0, imgW, imgH);
        } else {
          // Multi-page split
          let heightLeft = imgH;
          let position = 0;
          pdf.addImage(imgData, 'JPEG', 0, position, imgW, imgH);
          heightLeft -= pageH;
          while (heightLeft > 0) {
            position = heightLeft - imgH;
            pdf.addPage();
            pdf.addImage(imgData, 'JPEG', 0, position, imgW, imgH);
            heightLeft -= pageH;
          }
        }
      } else {
        const pageWidth = format === '80mm' ? 80 : 58;
        const imgW = pageWidth;
        const imgH = (canvas.height * imgW) / canvas.width;
        const pageH = Math.max(imgH + 10, 100);
        pdf = new jsPDF({ unit: 'mm', format: [pageWidth, pageH], orientation: 'portrait' });
        pdf.addImage(imgData, 'JPEG', 0, 2, imgW, imgH);
      }

      pdf.save(`${sale.invoiceNo}-${format}.pdf`);
      toast.success('PDF downloaded');
    } catch (err) {
      console.error(err);
      toast.error('PDF failed — try printing instead');
    } finally {
      setDownloading(false);
    }
  };

  // -------------------- SHARED --------------------
  const InvoiceContent = () => (
    <div ref={printRef}>
      {format === 'a4' ? (
        <A4Invoice sale={sale} settings={settings} symbol={symbol} delivery={delivery} grandWithDelivery={grandWithDelivery} />
      ) : (
        <ThermalReceipt sale={sale} settings={settings} symbol={symbol} format={format} delivery={delivery} grandWithDelivery={grandWithDelivery} />
      )}
    </div>
  );

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Top bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
        <Link to="/sales" className="btn-ghost self-start">
          <ArrowLeft className="w-4 h-4" /> Back to Sales
        </Link>
        <div className="flex flex-wrap gap-2">
          <div className="flex bg-navy-800 rounded-xl p-1 border border-navy-600">
            {[
              { v: '58mm', l: '58mm', icon: ReceiptIcon },
              { v: '80mm', l: '80mm', icon: ReceiptIcon },
              { v: 'a4', l: 'A4 Invoice', icon: FileText },
            ].map(({ v, l, icon: Icon }) => (
              <button
                key={v}
                onClick={() => setFormat(v)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 ${
                  format === v ? 'bg-electric-500 text-white' : 'text-gray-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {l}
              </button>
            ))}
          </div>
          <button onClick={handlePrint} className="btn-secondary">
            <Printer className="w-4 h-4" /> Print
          </button>
          <button onClick={handlePDF} disabled={downloading} className="btn-primary">
            <Download className="w-4 h-4" /> {downloading ? 'Generating…' : 'PDF'}
          </button>
        </div>
      </div>

      {/* Preview */}
      <div className="flex justify-center overflow-x-auto">
        <InvoiceContent />
      </div>
    </div>
  );
}

/* ============================================================
   A4 INVOICE — matches the NIMNEX sample design
   ============================================================ */
function A4Invoice({ sale, settings, symbol, delivery, grandWithDelivery }) {
  const date = new Date(sale.createdAt);
  const dateStr = date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const timeStr = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

  return (
    <div
      className="bg-white text-black shadow-2xl"
      style={{
        width: '210mm',
        minHeight: '297mm',
        fontFamily: "'Inter', Arial, sans-serif",
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* ============ TOP BLACK HEADER ============ */}
      <div
        style={{
          background: '#000',
          color: '#fff',
          padding: '28px 36px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Decorative diagonal stripes */}
        <div
          style={{
            position: 'absolute',
            top: -40,
            right: -40,
            width: 400,
            height: 400,
            backgroundImage:
              'repeating-linear-gradient(45deg, rgba(255,255,255,0.08), rgba(255,255,255,0.08) 8px, transparent 8px, transparent 16px)',
            transform: 'rotate(15deg)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: -40,
            left: '30%',
            width: 300,
            height: 300,
            backgroundImage:
              'repeating-linear-gradient(-30deg, rgba(255,255,255,0.05), rgba(255,255,255,0.05) 6px, transparent 6px, transparent 12px)',
          }}
        />

        {/* Left: Logo + brand */}
        <div style={{ position: 'relative', zIndex: 1 }}>
          {settings.logoBase64 ? (
            <img
              src={settings.logoBase64}
              alt="logo"
              style={{ height: 70, width: 'auto', objectFit: 'contain', marginBottom: 8 }}
            />
          ) : (
            <div
              style={{
                fontSize: 44,
                fontWeight: 900,
                letterSpacing: 6,
                lineHeight: 1,
                marginBottom: 4,
              }}
            >
              NIMNEX
            </div>
          )}
          <div
            style={{
              fontSize: 11,
              letterSpacing: 8,
              fontWeight: 500,
              marginTop: 6,
              color: '#ccc',
            }}
          >
            {settings.businessTagline || 'WEAR THE DIFFERENCE'}
          </div>
        </div>

        {/* Right: tagline */}
        <div style={{ textAlign: 'right', position: 'relative', zIndex: 1 }}>
          <div style={{ fontSize: 12, letterSpacing: 4, color: '#aaa', fontWeight: 300 }}>
            CLOTHING BRAND
          </div>
        </div>
      </div>

      {/* ============ INVOICE TITLE ROW ============ */}
      <div style={{ padding: '24px 36px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 44,
                height: 44,
                background: '#000',
                borderRadius: 8,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontSize: 22,
                fontWeight: 700,
              }}
            >
              <FileText style={{ width: 24, height: 24 }} />
            </div>
            <div>
              <div style={{ fontSize: 34, fontWeight: 900, letterSpacing: 3, lineHeight: 1 }}>INVOICE</div>
              <div style={{ fontSize: 12, letterSpacing: 6, color: '#555', marginTop: 2 }}>BILL</div>
            </div>
          </div>
          <div
            style={{
              fontStyle: 'italic',
              fontSize: 14,
              marginTop: 12,
              borderBottom: '2px solid #000',
              display: 'inline-block',
              paddingBottom: 4,
              fontWeight: 500,
            }}
          >
            {settings.receiptFooter || 'Thank you for choosing NIMNEX!'}
          </div>
        </div>

        {/* Invoice meta box (black rounded) */}
        <div
          style={{
            background: '#000',
            color: '#fff',
            borderRadius: 12,
            padding: '14px 18px',
            fontSize: 12,
            minWidth: 240,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ opacity: 0.75 }}>Invoice No</span>
            <span style={{ fontWeight: 700 }}>{sale.invoiceNo}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ opacity: 0.75 }}>Date</span>
            <span style={{ fontWeight: 600 }}>{dateStr}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ opacity: 0.75 }}>Time</span>
            <span style={{ fontWeight: 600 }}>{timeStr}</span>
          </div>
        </div>
      </div>

      {/* ============ CUSTOMER BOX + THANK YOU SIGNATURE ============ */}
      <div style={{ padding: '20px 36px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        {/* Customer Details box */}
        <div
          style={{
            border: '1.5px solid #000',
            borderRadius: 12,
            padding: 0,
            minWidth: 340,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              background: '#000',
              color: '#fff',
              padding: '8px 14px',
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: 1,
            }}
          >
            👤 Customer Details
          </div>
          <div style={{ padding: '12px 16px', fontSize: 12, lineHeight: 1.8 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '70px 1fr' }}>
              <span style={{ color: '#555' }}>Name</span>
              <span style={{ fontWeight: 600 }}>: {sale.customerName || 'Walk-in Customer'}</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '70px 1fr' }}>
              <span style={{ color: '#555' }}>Phone</span>
              <span>: {sale.customerPhone || '—'}</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '70px 1fr' }}>
              <span style={{ color: '#555' }}>Email</span>
              <span>: {sale.customerEmail || '—'}</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '70px 1fr' }}>
              <span style={{ color: '#555' }}>Address</span>
              <span>: {sale.customerAddress || settings.businessAddress || '—'}</span>
            </div>
          </div>
        </div>

        {/* Thank You signature */}
        <div style={{ textAlign: 'right', paddingTop: 10 }}>
          <div
            style={{
              fontFamily: "'Brush Script MT', 'Segoe Script', cursive",
              fontSize: 46,
              fontWeight: 700,
              lineHeight: 1,
              color: '#000',
            }}
          >
            {settings.invoiceThankYou || 'Thank You!'}
          </div>
          <div
            style={{
              borderBottom: '2px solid #000',
              marginTop: 4,
              marginLeft: 'auto',
              width: 200,
            }}
          />
          <div style={{ fontSize: 12, fontStyle: 'italic', marginTop: 6 }}>
            {settings.invoiceThankYouSub || 'For shopping with NIMNEX'} ♡
          </div>
        </div>
      </div>

      {/* ============ ITEMS TABLE ============ */}
      <div style={{ padding: '20px 36px 0' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead>
            <tr style={{ background: '#000', color: '#fff' }}>
              <th style={{ padding: '10px 8px', textAlign: 'center', border: '1px solid #000', width: 40 }}>No</th>
              <th style={{ padding: '10px 8px', textAlign: 'left', border: '1px solid #000' }}>Product / Item</th>
              <th style={{ padding: '10px 8px', textAlign: 'center', border: '1px solid #000', width: 60 }}>Size</th>
              <th style={{ padding: '10px 8px', textAlign: 'center', border: '1px solid #000', width: 60 }}>Qty</th>
              <th style={{ padding: '10px 8px', textAlign: 'right', border: '1px solid #000', width: 110 }}>
                Unit Price ({symbol})
              </th>
              <th style={{ padding: '10px 8px', textAlign: 'right', border: '1px solid #000', width: 120 }}>
                Total ({symbol})
              </th>
            </tr>
          </thead>
          <tbody>
            {sale.items.map((it, idx) => (
              <tr key={idx} style={{ borderBottom: '1px solid #ccc' }}>
                <td style={{ padding: '10px 8px', textAlign: 'center', border: '1px solid #ccc', fontWeight: 700 }}>
                  {idx + 1}
                </td>
                <td style={{ padding: '10px 8px', border: '1px solid #ccc' }}>
                  <div style={{ fontWeight: 700 }}>{it.name}</div>
                  {it.sku && <div style={{ fontSize: 10, color: '#666' }}>SKU: {it.sku}</div>}
                  {it.color && <div style={{ fontSize: 10, color: '#666' }}>Color: {it.color}</div>}
                  {it.warranty && <div style={{ fontSize: 10, color: '#666' }}>Warranty: {it.warranty}</div>}
                  {it.serialNumber && <div style={{ fontSize: 10, color: '#666' }}>S/N: {it.serialNumber}</div>}
                </td>
                <td style={{ padding: '10px 8px', textAlign: 'center', border: '1px solid #ccc' }}>
                  {it.size || '—'}
                </td>
                <td style={{ padding: '10px 8px', textAlign: 'center', border: '1px solid #ccc', fontWeight: 700 }}>
                  {it.quantity}
                </td>
                <td style={{ padding: '10px 8px', textAlign: 'right', border: '1px solid #ccc' }}>
                  {fmt(it.price)}
                </td>
                <td style={{ padding: '10px 8px', textAlign: 'right', border: '1px solid #ccc', fontWeight: 700 }}>
                  {fmt(it.total)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ============ DELIVERY + SUMMARY ============ */}
      <div style={{ padding: '20px 36px 0', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {/* Delivery box */}
        <div style={{ border: '1.5px solid #000', borderRadius: 12, overflow: 'hidden' }}>
          <div
            style={{
              background: '#000',
              color: '#fff',
              padding: '8px 14px',
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: 1,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Truck style={{ width: 16, height: 16 }} /> Delivery Method
          </div>
          <div style={{ padding: '14px 16px', textAlign: 'center' }}>
            <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 2 }}>
              {settings.deliveryMethodLabel || 'Normal Delivery'}
            </div>
            <div style={{ fontSize: 11, fontStyle: 'italic', color: '#555' }}>
              {settings.deliverySubLabel || '(One Delivery – All Items)'}
            </div>
          </div>
          <div
            style={{
              background: '#000',
              color: '#fff',
              padding: '8px 14px',
              fontSize: 11,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <CheckCircle2 style={{ width: 14, height: 14, flexShrink: 0 }} />
            <span>{settings.deliveryNote || 'Your order will be delivered soon.'}</span>
          </div>
        </div>

        {/* Summary */}
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 6 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              padding: '10px 14px',
              border: '1px solid #000',
              borderRadius: 8,
              fontSize: 13,
            }}
          >
            <span style={{ fontWeight: 600 }}>Subtotal</span>
            <span style={{ fontWeight: 700 }}>: {symbol} {fmt(sale.subtotal)}</span>
          </div>
          {sale.discountAmount > 0 && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '8px 14px',
                border: '1px solid #000',
                borderRadius: 8,
                fontSize: 13,
              }}
            >
              <span style={{ fontWeight: 600 }}>Discount</span>
              <span style={{ fontWeight: 700 }}>: - {symbol} {fmt(sale.discountAmount)}</span>
            </div>
          )}
          {delivery > 0 && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '10px 14px',
                border: '1px solid #000',
                borderRadius: 8,
                fontSize: 13,
              }}
            >
              <span style={{ fontWeight: 600 }}>Delivery Charge</span>
              <span style={{ fontWeight: 700 }}>: {symbol} {fmt(delivery)}</span>
            </div>
          )}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              padding: '12px 16px',
              background: '#000',
              color: '#fff',
              borderRadius: 10,
              fontSize: 16,
              fontWeight: 800,
            }}
          >
            <span>Total Amount</span>
            <span>: {symbol} {fmt(grandWithDelivery)}</span>
          </div>
        </div>
      </div>

      {/* ============ CONTACT ROW ============ */}
      <div style={{ padding: '24px 36px 0', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {/* Left contacts */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 28, height: 28, background: '#000', color: '#fff', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Phone style={{ width: 14, height: 14 }} />
            </div>
            <span style={{ fontWeight: 700 }}>{settings.businessPhone || '—'}</span>
            <div style={{ width: 1, height: 20, background: '#ccc', marginLeft: 8 }} />
            <div style={{ width: 28, height: 28, background: '#000', color: '#fff', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Mail style={{ width: 14, height: 14 }} />
            </div>
            <span style={{ fontWeight: 700 }}>{settings.businessEmail || '—'}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 28, height: 28, background: '#000', color: '#fff', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700 }}>
              ♪
            </div>
            <div>
              <div style={{ fontSize: 10, color: '#555' }}>TikTok</div>
              <div style={{ fontWeight: 700 }}>{settings.tiktokHandle || '@nimnexbrand'}</div>
            </div>
            <div style={{ width: 1, height: 30, background: '#ccc', marginLeft: 8 }} />
            <div style={{ width: 28, height: 28, background: '#000', color: '#fff', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700 }}>
              f
            </div>
            <div>
              <div style={{ fontSize: 10, color: '#555' }}>Facebook</div>
              <div style={{ fontWeight: 700 }}>{settings.facebookHandle || '/NIMNEX Brand'}</div>
            </div>
          </div>
        </div>

        {/* Right diagonal banner */}
        <div
          style={{
            background: '#000',
            color: '#fff',
            borderRadius: 12,
            padding: '16px 20px',
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'flex-end',
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundImage:
                'repeating-linear-gradient(45deg, rgba(255,255,255,0.08), rgba(255,255,255,0.08) 10px, transparent 10px, transparent 20px)',
            }}
          />
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ fontFamily: "'Brush Script MT', cursive", fontSize: 26, fontWeight: 700, lineHeight: 1 }}>
              Stay Connected
            </div>
            <div style={{ fontSize: 14, marginTop: 4, textAlign: 'right' }}>
              with <span style={{ fontWeight: 900, letterSpacing: 2 }}>NIMNEX</span>
            </div>
          </div>
        </div>
      </div>

      {/* ============ FOOTER ============ */}
      <div
        style={{
          marginTop: 24,
          background: '#000',
          color: '#fff',
          padding: '16px 36px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: 12,
          letterSpacing: 2,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ fontSize: 20, fontWeight: 900, letterSpacing: 4 }}>NIMNEX</div>
          <div style={{ fontSize: 10, letterSpacing: 4, color: '#aaa' }}>CLOTHING BRAND</div>
        </div>
        <div style={{ display: 'flex', gap: 16, fontSize: 10, letterSpacing: 3, color: '#ccc' }}>
          <span>FASHION</span>
          <span>|</span>
          <span>STYLE</span>
          <span>|</span>
          <span>CONFIDENCE</span>
        </div>
        <div style={{ fontSize: 11, letterSpacing: 2, fontWeight: 700 }}>#NIMNEX</div>
      </div>
    </div>
  );
}

/* ============================================================
   THERMAL RECEIPT (58mm / 80mm)
   ============================================================ */
function ThermalReceipt({ sale, settings, symbol, format, delivery, grandWithDelivery }) {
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
      {/* Header */}
      <div style={{ textAlign: 'center', borderBottom: '1px dashed #000', paddingBottom: 8, marginBottom: 8 }}>
        {settings.logoBase64 && (
          <img
            src={settings.logoBase64}
            alt="logo"
            style={{ maxHeight: is58 ? 34 : 44, margin: '0 auto 4px', display: 'block' }}
          />
        )}
        <div style={{ fontSize: is58 ? 13 : 16, fontWeight: 900, letterSpacing: 1 }}>
          {settings.businessName || 'NIMNEX BRAND POS'}
        </div>
        {settings.businessTagline && (
          <div style={{ fontSize: is58 ? 7 : 9, letterSpacing: 1, marginTop: 1 }}>
            {settings.businessTagline}
          </div>
        )}
        {settings.businessPhone && <div style={{ fontSize: is58 ? 8 : 10 }}>Tel: {settings.businessPhone}</div>}
        {settings.businessAddress && <div style={{ fontSize: is58 ? 7 : 9 }}>{settings.businessAddress}</div>}
      </div>

      {/* Meta */}
      <div style={{ fontSize: is58 ? 8 : 10, marginBottom: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>Invoice:</span>
          <span style={{ fontWeight: 700 }}>{sale.invoiceNo}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>Date:</span>
          <span>{date.toLocaleString()}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>Customer:</span>
          <span>{sale.customerName}</span>
        </div>
      </div>

      {/* Items */}
      <div style={{ borderTop: '1px dashed #000', borderBottom: '1px dashed #000', padding: '6px 0', marginBottom: 6 }}>
        {sale.items.map((it, idx) => (
          <div key={idx} style={{ marginBottom: 4 }}>
            <div style={{ fontWeight: 700 }}>
              {it.name}
              {it.size && ` (${it.size})`}
              {it.color && ` ${it.color}`}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>
                {it.quantity} × {fmt(it.price)}
              </span>
              <span style={{ fontWeight: 700 }}>{fmt(it.total)}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Totals */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>Subtotal</span>
          <span>{symbol} {fmt(sale.subtotal)}</span>
        </div>
        {sale.discountAmount > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Discount</span>
            <span>- {symbol} {fmt(sale.discountAmount)}</span>
          </div>
        )}
        {delivery > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Delivery</span>
            <span>{symbol} {fmt(delivery)}</span>
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900, fontSize: is58 ? 11 : 13, borderTop: '1px solid #000', marginTop: 4, paddingTop: 4 }}>
          <span>TOTAL</span>
          <span>{symbol} {fmt(grandWithDelivery)}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>Paid</span>
          <span>{symbol} {fmt(sale.paidAmount)}</span>
        </div>
        {sale.balanceDue > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
            <span>Balance Due</span>
            <span>{symbol} {fmt(sale.balanceDue)}</span>
          </div>
        )}
        {sale.changeGiven > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Change</span>
            <span>{symbol} {fmt(sale.changeGiven)}</span>
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>Payment</span>
          <span style={{ fontWeight: 700, textTransform: 'uppercase' }}>{sale.paymentMethod}</span>
        </div>
      </div>

      {/* Footer */}
      <div style={{ textAlign: 'center', borderTop: '1px dashed #000', paddingTop: 8, marginTop: 8, fontSize: is58 ? 8 : 10 }}>
        <div style={{ fontWeight: 700, marginBottom: 2 }}>★ THANK YOU ★</div>
        <div>{settings.receiptFooter || 'Come again!'}</div>
        {settings.businessWebsite && <div style={{ marginTop: 2 }}>{settings.businessWebsite}</div>}
      </div>
    </div>
  );
}
