import { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api/axios';
import toast from 'react-hot-toast';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ArrowLeft,
  Printer,
  Download,
  FileText,
  Receipt as ReceiptIcon,
} from 'lucide-react';

const fmt = (n) =>
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function Receipt() {
  const { id } = useParams();
  const [sale, setSale] = useState(null);
  const [settings, setSettings] = useState(null);
  const [format, setFormat] = useState('80mm'); // '58mm' | '80mm' | 'a4'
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

  const symbol = settings.currencySymbol || 'KSh';

  const handlePrint = () => {
    const w = format === '58mm' ? 220 : format === '80mm' ? 300 : 900;
    const win = window.open('', '_blank', `width=${w},height=800`);
    if (!win) return toast.error('Popup blocked. Allow popups to print.');
    const content = printRef.current.innerHTML;
    const base = document.head.querySelector('style')?.innerHTML || '';
    win.document.write(`
      <html>
        <head>
          <title>${sale.invoiceNo}</title>
          <style>
            body { font-family: 'Courier New', monospace; margin: 0; padding: 8px; color: #000; }
            .receipt { width: ${format === 'a4' ? '100%' : format === '80mm' ? '80mm' : '58mm'}; margin: 0 auto; font-size: ${format === 'a4' ? '12px' : format === '80mm' ? '12px' : '10px'}; }
            table { width: 100%; border-collapse: collapse; }
            th, td { padding: 2px 0; }
            .text-center { text-align: center; }
            .text-right { text-align: right; }
            .font-bold { font-weight: bold; }
            .border-t { border-top: 1px dashed #000; padding-top: 4px; margin-top: 4px; }
            .border-b { border-bottom: 1px dashed #000; padding-bottom: 4px; margin-bottom: 4px; }
            .flex { display: flex; justify-content: space-between; }
            h1 { font-size: 16px; margin: 0; }
            img { max-height: 60px; }
            .a4-table { border: 1px solid #000; }
            .a4-table th, .a4-table td { border: 1px solid #000; padding: 4px 8px; }
            @media print { @page { margin: 4mm; size: auto; } }
          </style>
        </head>
        <body>${content}</body>
      </html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => {
      win.print();
    }, 300);
  };

  const handlePDF = () => {
    const doc = new jsPDF({
      unit: format === 'a4' ? 'mm' : 'mm',
      format: format === 'a4' ? 'a4' : format === '80mm' ? [80, 200] : [58, 200],
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    let y = 10;

    if (settings.logoBase64) {
      try {
        const logoW = format === 'a4' ? 30 : 15;
        doc.addImage(settings.logoBase64, 'PNG', pageWidth / 2 - logoW / 2, y, logoW, logoW);
        y += logoW + 4;
      } catch {}
    }

    doc.setFontSize(format === 'a4' ? 16 : 11);
    doc.setFont('helvetica', 'bold');
    doc.text(settings.businessName || 'NIMNEX BRAND POS', pageWidth / 2, y, { align: 'center' });
    y += 5;

    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    if (settings.businessPhone) {
      doc.text(`Tel: ${settings.businessPhone}`, pageWidth / 2, y, { align: 'center' });
      y += 4;
    }
    if (settings.businessAddress) {
      const addr = doc.splitTextToSize(settings.businessAddress, pageWidth - 16);
      doc.text(addr, pageWidth / 2, y, { align: 'center' });
      y += addr.length * 4;
    }
    y += 2;
    doc.text(`Invoice: ${sale.invoiceNo}`, 6, y);
    doc.text(`${new Date(sale.createdAt).toLocaleString()}`, pageWidth - 6, y, { align: 'right' });
    y += 5;
    doc.text(`Customer: ${sale.customerName}`, 6, y);
    y += 5;

    const rows = sale.items.map((it) => [
      it.name + (it.size ? ` (${it.size})` : '') + (it.color ? ` ${it.color}` : ''),
      it.quantity,
      fmt(it.price),
      fmt(it.total),
    ]);

    autoTable(doc, {
      startY: y,
      head: [['Item', 'Qty', 'Price', 'Total']],
      body: rows,
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [30, 64, 175] },
      margin: { left: 4, right: 4 },
    });

    y = doc.lastAutoTable.finalY + 6;
    const totalsX = 6;
    const rightX = pageWidth - 6;

    doc.setFontSize(9);
    doc.text('Subtotal:', totalsX, y);
    doc.text(`${symbol} ${fmt(sale.subtotal)}`, rightX, y, { align: 'right' });
    y += 5;
    if (sale.discountAmount > 0) {
      doc.text('Discount:', totalsX, y);
      doc.text(`- ${symbol} ${fmt(sale.discountAmount)}`, rightX, y, { align: 'right' });
      y += 5;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Grand Total:', totalsX, y);
    doc.text(`${symbol} ${fmt(sale.grandTotal)}`, rightX, y, { align: 'right' });
    y += 6;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text('Paid:', totalsX, y);
    doc.text(`${symbol} ${fmt(sale.paidAmount)}`, rightX, y, { align: 'right' });
    y += 4;
    doc.text('Balance Due:', totalsX, y);
    doc.text(`${symbol} ${fmt(sale.balanceDue)}`, rightX, y, { align: 'right' });
    y += 4;
    doc.text('Method:', totalsX, y);
    doc.text(sale.paymentMethod.toUpperCase(), rightX, y, { align: 'right' });
    y += 8;
    doc.setFontSize(8);
    doc.text(settings.receiptFooter || 'Thank you!', pageWidth / 2, y, { align: 'center' });

    doc.save(`${sale.invoiceNo}.pdf`);
    toast.success('PDF downloaded');
  };

  const ReceiptContent = () => (
    <div ref={printRef}>
      <div
        className={`receipt mx-auto bg-white text-black ${
          format === 'a4'
            ? 'w-full p-8 rounded-lg'
            : format === '80mm'
            ? 'w-[80mm] p-3'
            : 'w-[58mm] p-2 text-[10px]'
        }`}
      >
        {/* Header */}
        <div className="text-center border-b border-dashed border-black pb-2 mb-2">
          {settings.logoBase64 && (
            <img
              src={settings.logoBase64}
              alt="logo"
              className={`mx-auto object-contain ${format === 'a4' ? 'h-16' : 'h-12'}`}
            />
          )}
          <h1 className={`font-bold ${format === 'a4' ? 'text-2xl mt-2' : 'text-base'}`}>
            {settings.businessName || 'NIMNEX BRAND POS'}
          </h1>
          {settings.businessPhone && <p className="text-xs">{settings.businessPhone}</p>}
          {settings.businessEmail && <p className="text-xs">{settings.businessEmail}</p>}
          {settings.businessAddress && <p className="text-xs">{settings.businessAddress}</p>}
        </div>

        {/* Meta */}
        <div className="text-xs mb-2">
          <div className="flex justify-between">
            <span className="font-bold">Invoice:</span>
            <span className="font-mono">{sale.invoiceNo}</span>
          </div>
          <div className="flex justify-between">
            <span className="font-bold">Date:</span>
            <span>{new Date(sale.createdAt).toLocaleString()}</span>
          </div>
          <div className="flex justify-between">
            <span className="font-bold">Customer:</span>
            <span>{sale.customerName}</span>
          </div>
        </div>

        {/* Items */}
        {format === 'a4' ? (
          <table className="w-full border-collapse border border-black text-xs mb-3">
            <thead>
              <tr className="bg-black text-white">
                <th className="border border-black px-2 py-1 text-left">Item</th>
                <th className="border border-black px-2 py-1 text-center">Qty</th>
                <th className="border border-black px-2 py-1 text-right">Price</th>
                <th className="border border-black px-2 py-1 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {sale.items.map((it, idx) => (
                <tr key={idx}>
                  <td className="border border-black px-2 py-1">
                    {it.name}
                    {it.size && ` (${it.size})`}
                    {it.color && ` ${it.color}`}
                    {it.warranty && (
                      <span className="block text-[10px] text-gray-600">
                        Warranty: {it.warranty}
                      </span>
                    )}
                    {it.serialNumber && (
                      <span className="block text-[10px] text-gray-600">
                        S/N: {it.serialNumber}
                      </span>
                    )}
                  </td>
                  <td className="border border-black px-2 py-1 text-center">{it.quantity}</td>
                  <td className="border border-black px-2 py-1 text-right">{fmt(it.price)}</td>
                  <td className="border border-black px-2 py-1 text-right">{fmt(it.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="border-t border-b border-dashed border-black py-2 mb-2 text-xs">
            {sale.items.map((it, idx) => (
              <div key={idx} className="mb-1">
                <div className="font-bold">{it.name}</div>
                {it.size && <span className="text-[10px]">Size: {it.size} </span>}
                {it.color && <span className="text-[10px]">Color: {it.color}</span>}
                <div className="flex justify-between">
                  <span>
                    {it.quantity} × {fmt(it.price)}
                  </span>
                  <span className="font-bold">{fmt(it.total)}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Totals */}
        <div className="text-xs border-t border-dashed border-black pt-2">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{symbol} {fmt(sale.subtotal)}</span>
          </div>
          {sale.discountAmount > 0 && (
            <div className="flex justify-between">
              <span>Discount</span>
              <span>- {symbol} {fmt(sale.discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-sm border-t border-black mt-1 pt-1">
            <span>GRAND TOTAL</span>
            <span>{symbol} {fmt(sale.grandTotal)}</span>
          </div>
          <div className="flex justify-between">
            <span>Paid</span>
            <span>{symbol} {fmt(sale.paidAmount)}</span>
          </div>
          {sale.balanceDue > 0 && (
            <div className="flex justify-between font-bold">
              <span>Balance Due</span>
              <span>{symbol} {fmt(sale.balanceDue)}</span>
            </div>
          )}
          {sale.changeGiven > 0 && (
            <div className="flex justify-between">
              <span>Change</span>
              <span>{symbol} {fmt(sale.changeGiven)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>Payment</span>
            <span className="uppercase font-bold">{sale.paymentMethod}</span>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center text-xs border-t border-dashed border-black pt-2 mt-2">
          <p>{settings.receiptFooter || 'Thank you for shopping with us!'}</p>
          {sale.note && <p className="text-[10px] mt-1 italic">Note: {sale.note}</p>}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Top bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <Link to="/sales" className="btn-ghost self-start">
          <ArrowLeft className="w-4 h-4" /> Back to Sales
        </Link>
        <div className="flex flex-wrap gap-2">
          <div className="flex bg-navy-800 rounded-xl p-1 border border-navy-600">
            {[
              { v: '58mm', l: '58mm', icon: ReceiptIcon },
              { v: '80mm', l: '80mm', icon: ReceiptIcon },
              { v: 'a4', l: 'A4', icon: FileText },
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
          <button onClick={handlePDF} className="btn-primary">
            <Download className="w-4 h-4" /> PDF
          </button>
        </div>
      </div>

      {/* Receipt preview */}
      <div className="flex justify-center">
        <ReceiptContent />
      </div>
    </div>
  );
}
