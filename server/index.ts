import PDFDocument from "pdfkit";

// ── Theme tokens ──────────────────────────────────────────────────────────────
const THEMES: Record<string, { primary: string; accent: string; light: string; isLight: boolean }> = {
  navy:    { primary: "#010A13", accent: "#68A0DB", light: "#EBF3FC", isLight: false },
  minimal: { primary: "#f8fafc", accent: "#010A13", light: "#f1f5f9", isLight: true  },
  ocean:   { primary: "#010A13", accent: "#68A0DB", light: "#EBF3FC", isLight: false },
};

// ── Helpers ───────────────────────────────────────────────────────────────────
function formatCurrency(amount: number, currency: string): string {
  if (currency === "IDR") return `Rp ${amount.toLocaleString("id-ID")}`;
  return new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: 0 }).format(amount);
}

function calculateTotals(body: any) {
  const subtotal: number = (body.items ?? []).reduce(
    (sum: number, item: any) => sum + (item.quantity ?? 0) * (item.unitPrice ?? 0), 0
  );
  const discountAmount =
    body.discountType === "percent" ? (subtotal * (body.discount ?? 0)) / 100 : body.discount ?? 0;
  return { subtotal, discountAmount, total: subtotal - discountAmount };
}

function base64ToBuffer(dataUrl: string): Buffer | null {
  try {
    const parts = dataUrl.split(",");
    return parts.length >= 2 ? Buffer.from(parts[1], "base64") : null;
  } catch { return null; }
}

// ── PDF Generator ─────────────────────────────────────────────────────────────
function generatePDF(body: any): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const doc = new PDFDocument({ size: "A4", margin: 0,
      info: { Title: `Invoice ${body.invoiceNumber ?? ""}`, Author: body.from?.name ?? "InvoiceKit" }
    });

    doc.on("data",  (c: Buffer) => chunks.push(c));
    doc.on("end",   ()          => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const margin = 50, pageWidth = 595.28, contentWidth = pageWidth - margin * 2;
    const { subtotal, discountAmount, total } = calculateTotals(body);
    const t   = THEMES[body.theme] ?? THEMES.navy;
    const txt = t.isLight ? "#010A13" : "#ffffff";

    // ── HEADER ────────────────────────────────────────────────
    doc.rect(0, 0, pageWidth, 130).fill(t.primary);
    if (body.theme === "ocean") doc.rect(pageWidth / 2, 0, pageWidth / 2, 130).fill("#1a3a5c");
    doc.rect(0, 130, pageWidth, 4).fill(t.accent);   // accent bar

    // Logo or initials
    const logoH = 48;
    if (body.logo) {
      const buf = base64ToBuffer(body.logo);
      if (buf) { try { doc.image(buf, margin, 28, { height: logoH }); } catch { drawInit(); } }
      else drawInit();
    } else drawInit();

    function drawInit() {
      doc.rect(margin, 28, logoH, logoH).fill(t.accent);
      const init = body.from?.name ? body.from.name.slice(0, 2).toUpperCase() : "CO";
      doc.fillColor(t.isLight ? "#fff" : "#010A13").fontSize(16).font("Helvetica-Bold");
      doc.text(init, margin + 4, 42, { width: logoH, align: "center" });
    }

    // Title
    doc.fillColor(t.accent).fontSize(26).font("Helvetica-Bold");
    doc.text("INVOICE", 0, 30, { align: "right", width: pageWidth - margin });

    doc.fillColor(txt).fontSize(10).font("Helvetica");
    doc.text(`#${body.invoiceNumber ?? ""}`, 0, 62, { align: "right", width: pageWidth - margin });

    const fmtDate = (d: string) => d
      ? new Date(d).toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" }) : "-";

    doc.fillColor(txt).fontSize(9).opacity(0.75);
    doc.text(`Date: ${fmtDate(body.date)}`,    0, 82, { align: "right", width: pageWidth - margin });
    doc.text(`Due:  ${fmtDate(body.dueDate)}`, 0, 96, { align: "right", width: pageWidth - margin });
    doc.opacity(1);

    // From info
    doc.fillColor(txt).fontSize(11).font("Helvetica-Bold");
    doc.text(body.from?.name ?? "Your Company", margin, 30);
    doc.font("Helvetica").fontSize(9).opacity(0.7);
    let fromY = 46;
    for (const f of ["email", "phone", "address"] as const) {
      if (body.from?.[f]) { doc.text(body.from[f], margin, fromY, { width: 220 }); fromY += f === "address" ? 20 : 14; }
    }
    doc.opacity(1);

    // ── BILL TO ───────────────────────────────────────────────
    const bY = 157;
    doc.rect(margin, bY, 3, 40).fill(t.accent);
    // Solid "BILL TO" badge
    doc.rect(margin + 10, bY, 46, 13).fill(t.accent);
    doc.fillColor("#ffffff").fontSize(7.5).font("Helvetica-Bold");
    doc.text("BILL TO", margin + 11, bY + 3, { width: 44 });

    doc.fillColor("#010A13").fontSize(12).font("Helvetica-Bold");
    doc.text(body.to?.name ?? "Client Name", margin + 10, bY + 18);

    doc.fillColor("#64748b").fontSize(9).font("Helvetica");
    let toY = bY + 34;
    for (const f of ["email", "phone", "address"] as const) {
      if (body.to?.[f]) { doc.text(body.to[f], margin + 10, toY, { width: 260 }); toY += f === "address" ? 20 : 13; }
    }

    // ── ITEMS TABLE ───────────────────────────────────────────
    const tY  = 244;
    const cW  = [contentWidth * 0.46, 55, 100, 90];
    const cX  = cW.reduce<number[]>((a, w, i) => { a.push(i === 0 ? margin : a[i-1] + cW[i-1]); return a; }, []);

    doc.rect(margin, tY, contentWidth, 22).fill(t.primary);
    doc.fillColor(txt).fontSize(8).font("Helvetica-Bold");
    ["DESCRIPTION","QTY","UNIT PRICE","AMOUNT"].forEach((h, i) => {
      const al: ("left"|"center"|"right")[] = ["left","center","right","right"];
      doc.text(h, cX[i] + 6, tY + 7, { width: cW[i] - 8, align: al[i] });
    });

    let rY = tY + 22;
    (body.items ?? []).forEach((item: any, idx: number) => {
      const rH = 24, amt = (item.quantity ?? 0) * (item.unitPrice ?? 0);
      if (idx % 2 === 1) doc.rect(margin, rY, contentWidth, rH).fill("#f9fafb");

      doc.fillColor("#1e293b").fontSize(9).font("Helvetica");
      doc.text(item.description || "-", cX[0]+6, rY+7, { width: cW[0]-12 });
      doc.text(String(item.quantity ?? 0), cX[1]+6, rY+7, { width: cW[1]-8, align: "center" });
      doc.fillColor("#475569");
      doc.text(formatCurrency(item.unitPrice??0, body.currency??"IDR"), cX[2]+6, rY+7, { width: cW[2]-8, align: "right" });
      doc.fillColor("#010A13").font("Helvetica-Bold");
      doc.text(formatCurrency(amt, body.currency??"IDR"), cX[3]+6, rY+7, { width: cW[3]-6, align: "right" });

      doc.moveTo(margin, rY+rH).lineTo(margin+contentWidth, rY+rH).strokeColor("#f1f5f9").lineWidth(0.5).stroke();
      rY += rH;
    });

    // ── SUMMARY ───────────────────────────────────────────────
    const sX = margin + contentWidth * 0.55, sW = contentWidth * 0.45;
    let sY = rY + 18;

    const drawRow = (label: string, value: string, isTotal = false) => {
      if (isTotal) {
        doc.rect(sX, sY, sW, 28).fill(t.accent);
        doc.fillColor("#fff").font("Helvetica-Bold").fontSize(10);
        doc.text(label, sX+8, sY+8, { width: sW*0.5 });
        doc.text(value, sX+sW*0.5, sY+8, { width: sW*0.5-8, align: "right" });
        sY += 28;
      } else {
        doc.fillColor("#64748b").font("Helvetica").fontSize(9);
        doc.text(label, sX+8, sY+4, { width: sW*0.5 });
        doc.fillColor("#010A13").font("Helvetica-Bold");
        doc.text(value, sX+sW*0.5, sY+4, { width: sW*0.5-8, align: "right" });
        sY += 20;
        doc.moveTo(sX, sY).lineTo(sX+sW, sY).strokeColor("#f1f5f9").lineWidth(0.5).stroke();
      }
    };

    drawRow("Subtotal", formatCurrency(subtotal, body.currency??"IDR"));
    if ((body.discount??0) > 0) {
      drawRow(
        body.discountType === "percent" ? `Discount (${body.discount}%)` : "Discount",
        `- ${formatCurrency(discountAmount, body.currency??"IDR")}`
      );
    }
    sY += 6;
    drawRow("TOTAL", formatCurrency(total, body.currency??"IDR"), true);

    // ── NOTES + SIGNATURE ─────────────────────────────────────
    const botY = sY + 30;
    if (body.notes) {
      doc.fillColor(t.accent).fontSize(8).font("Helvetica-Bold");
      doc.text("NOTES", margin, botY);
      doc.fillColor("#64748b").fontSize(9).font("Helvetica");
      doc.text(body.notes, margin, botY + 14, { width: contentWidth * 0.5 });
    }

    const sigX = margin + contentWidth - 150;
    if (body.signature) {
      const buf = base64ToBuffer(body.signature);
      if (buf) { try { doc.image(buf, sigX + 10, botY, { height: 44 }); } catch {} }
    }
    doc.moveTo(sigX, botY + 52).lineTo(sigX + 150, botY + 52).strokeColor(t.accent).lineWidth(1).stroke();
    doc.fillColor("#94a3b8").fontSize(9).font("Helvetica");
    doc.text(body.from?.name ?? "Authorized Signature", sigX, botY + 56, { width: 150, align: "center" });

    // ── FOOTER ────────────────────────────────────────────────
    doc.rect(0, 780, pageWidth, 62).fill(t.light);
    doc.fillColor("#94a3b8").fontSize(9).font("Helvetica");
    doc.text("Thank you for your business.", margin, 802, { width: contentWidth / 2 });
    doc.fillColor(t.accent).font("Helvetica-Bold");
    doc.text(`#${body.invoiceNumber ?? ""}`, margin, 802, { width: contentWidth, align: "right" });

    doc.end();
  });
}

// ── Bun HTTP Server ───────────────────────────────────────────────────────────
const CORS = {
  "Access-Control-Allow-Origin":  "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

Bun.serve({
  port: 3000,
  async fetch(req) {
    const { method, url } = req;
    const { pathname } = new URL(url);

    if (method === "OPTIONS") return new Response(null, { headers: CORS });

    if (method === "POST" && pathname === "/invoice") {
      try {
        const body = await req.json();
        const pdf  = await generatePDF(body);
        return new Response(pdf, {
          headers: {
            ...CORS,
            "Content-Type":        "application/pdf",
            "Content-Disposition": `attachment; filename="${body.invoiceNumber ?? "invoice"}.pdf"`,
          },
        });
      } catch (err) {
        console.error("PDF generation error:", err);
        return new Response(JSON.stringify({ error: String(err) }), {
          status: 500,
          headers: { ...CORS, "Content-Type": "application/json" },
        });
      }
    }

    return new Response(
      JSON.stringify({ status: "ok", service: "InvoiceKit PDF Server v2" }),
      { headers: { ...CORS, "Content-Type": "application/json" } }
    );
  },
});

console.log("🚀  InvoiceKit PDF Server  →  http://localhost:3000");