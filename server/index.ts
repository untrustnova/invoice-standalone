import PDFDocument from "pdfkit";

// ── Theme tokens ──────────────────────────────────────────────────────────────
const THEMES: Record<string, {
  primary:   string;
  accent:    string;
  light:     string;
  tableHead: string;
  isLight:   boolean;
}> = {
  navy:    { primary: "#010A13", accent: "#68A0DB", light: "#EBF3FC", tableHead: "#010A13", isLight: false },
  minimal: { primary: "#f8fafc", accent: "#010A13", light: "#f1f5f9", tableHead: "#1e293b", isLight: true  },
  ocean:   { primary: "#010A13", accent: "#68A0DB", light: "#EBF3FC", tableHead: "#1a3a5c", isLight: false },
};

// ── Helpers ───────────────────────────────────────────────────────────────────
function formatCurrency(amount: number, currency: string): string {
  if (currency === "IDR") return `Rp ${amount.toLocaleString("id-ID")}`;
  return new Intl.NumberFormat("en-US", {
    style: "currency", currency, minimumFractionDigits: 0,
  }).format(amount);
}

function calculateTotals(body: any) {
  const subtotal: number = (body.items ?? []).reduce(
    (sum: number, item: any) => sum + (item.quantity ?? 0) * (item.unitPrice ?? 0), 0
  );
  const discountAmount =
    body.discountType === "percent"
      ? (subtotal * (body.discount ?? 0)) / 100
      : body.discount ?? 0;
  return { subtotal, discountAmount, total: subtotal - discountAmount };
}

/**
 * Parse a base64 data URL and return { buffer, mimeType }.
 * Returns null if the data URL is malformed.
 * Only PNG and JPEG are supported by PDFKit natively.
 */
function parseDataUrl(dataUrl: string): { buffer: Buffer; mimeType: string } | null {
  try {
    // Expected format: "data:<mimeType>;base64,<data>"
    const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/s);
    if (!match) return null;
    const mimeType = match[1].toLowerCase();
    const buffer   = Buffer.from(match[2], "base64");
    return { buffer, mimeType };
  } catch {
    return null;
  }
}

/**
 * Check if a mime type is directly supported by PDFKit for embedding.
 * PDFKit supports: image/png, image/jpeg (image/jpg).
 */
function isPDFKitSupported(mimeType: string): boolean {
  return ["image/png", "image/jpeg", "image/jpg"].includes(mimeType);
}

function fmtDate(d: string): string {
  if (!d) return "-";
  return new Date(d).toLocaleDateString("id-ID", {
    day: "2-digit", month: "long", year: "numeric",
  });
}

// ── PDF Generator ─────────────────────────────────────────────────────────────
function generatePDF(body: any): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const doc = new PDFDocument({
      size: "A4",
      margin: 0,
      info: {
        Title:  `Invoice ${body.invoiceNumber ?? ""}`,
        Author: body.from?.name ?? "InvoiceKit",
      },
    });

    doc.on("data",  (c: Buffer) => chunks.push(c));
    doc.on("end",   ()          => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // ── Constants ─────────────────────────────────────────────
    const M  = 48;           // left/right margin
    const PW = 595.28;       // A4 width
    const CW = PW - M * 2;  // content width

    const { subtotal, discountAmount, total } = calculateTotals(body);
    const T   = THEMES[body.theme] ?? THEMES.navy;
    const TXT = T.isLight ? "#010A13" : "#ffffff";

    // ── HEADER BACKGROUND ────────────────────────────────────
    const HEADER_H = 148;
    doc.rect(0, 0, PW, HEADER_H).fill(T.primary);
    if (body.theme === "ocean") {
      // Simulate gradient: slightly lighter right half
      doc.rect(PW * 0.5, 0, PW * 0.5, HEADER_H).fill("#1a3a5c");
    }

    // ── RIGHT: "INVOICE" + meta ───────────────────────────────
    doc.fillColor(T.accent).fontSize(26).font("Helvetica-Bold");
    doc.text("INVOICE", M, 30, { width: CW, align: "right" });

    doc.fillColor(TXT).fontSize(10).font("Helvetica-Bold");
    doc.text(`#${body.invoiceNumber ?? ""}`, M, 62, { width: CW, align: "right" });

    doc.fillColor(TXT).fontSize(9).font("Helvetica").opacity(0.72);
    doc.text(`Date: ${fmtDate(body.date)}`,    M, 80, { width: CW, align: "right" });
    doc.text(`Due:  ${fmtDate(body.dueDate)}`, M, 94, { width: CW, align: "right" });
    doc.opacity(1);

    // ── LEFT: Logo (image OR initials box) ────────────────────
    const LOGO_H  = 48;
    const LOGO_Y  = 28;
    let   logoRendered = false;

    if (body.logo) {
      const parsed = parseDataUrl(body.logo);
      if (parsed && isPDFKitSupported(parsed.mimeType)) {
        try {
          // Pass buffer + explicit format so PDFKit never guesses wrong
          doc.image(parsed.buffer, M, LOGO_Y, { height: LOGO_H });
          logoRendered = true;
        } catch (e) {
          console.warn("Logo image embed failed:", e);
        }
      } else if (parsed) {
        // Unsupported format (WebP, GIF, SVG…) — log and fall through
        console.warn(`Logo format "${parsed.mimeType}" is not supported by PDFKit. Falling back to initials.`);
      }
    }

    if (!logoRendered) {
      // Initials box — clean square with accent colour
      doc.rect(M, LOGO_Y, LOGO_H, LOGO_H).fill(T.accent);
      const init = (body.from?.name ?? "CO").slice(0, 2).toUpperCase();
      doc.fillColor(T.isLight ? "#ffffff" : "#010A13")
         .fontSize(16).font("Helvetica-Bold");
      doc.text(init, M, LOGO_Y + 15, { width: LOGO_H, align: "center" });
    }

    // ── LEFT: Company info — always starts BELOW logo ─────────
    let fromY = LOGO_Y + LOGO_H + 10;   // 10 px gap after logo/box
    const maxW = 240;

    doc.fillColor(TXT).fontSize(11).font("Helvetica-Bold");
    doc.text(body.from?.name ?? "Your Company", M, fromY, { width: maxW });
    fromY += 14;

    doc.font("Helvetica").fontSize(9).opacity(0.68);
    if (body.from?.email)   { doc.fillColor(TXT).text(body.from.email,   M, fromY, { width: maxW }); fromY += 12; }
    if (body.from?.phone)   { doc.fillColor(TXT).text(body.from.phone,   M, fromY, { width: maxW }); fromY += 12; }
    if (body.from?.address) { doc.fillColor(TXT).text(body.from.address, M, fromY, { width: maxW }); }
    doc.opacity(1);

    // Accent bar below header
    doc.rect(0, HEADER_H, PW, 4).fill(T.accent);

    // ─────────────────────────────────────────────────────────
    // Start flowing content — curY tracks vertical position
    // ─────────────────────────────────────────────────────────
    let curY = HEADER_H + 4 + 26;

    // ── BILL TO ───────────────────────────────────────────────
    const BADGE_W = 54, BADGE_H = 15;
    doc.rect(M, curY, BADGE_W, BADGE_H).fill(T.accent);
    doc.fillColor("#ffffff").fontSize(7.5).font("Helvetica-Bold");
    doc.text("BILL TO", M, curY + 3.5, { width: BADGE_W, align: "center" });
    curY += BADGE_H + 9;

    doc.fillColor("#010A13").fontSize(12).font("Helvetica-Bold");
    doc.text(body.to?.name ?? "Client Name", M, curY, { width: CW * 0.55 });
    curY += 16;

    doc.fillColor("#64748b").fontSize(9).font("Helvetica");
    if (body.to?.email)   { doc.text(body.to.email,   M, curY, { width: CW * 0.55 }); curY += 13; }
    if (body.to?.phone)   { doc.text(body.to.phone,   M, curY, { width: CW * 0.55 }); curY += 13; }
    if (body.to?.address) { doc.text(body.to.address, M, curY, { width: CW * 0.55 }); curY += 18; }

    curY += 14;

    // ── ITEMS TABLE ───────────────────────────────────────────
    const COL_W = [CW * 0.46, 52, 105, CW - CW * 0.46 - 52 - 105];
    const COL_X = COL_W.reduce<number[]>((acc, w, i) => {
      acc.push(i === 0 ? M : acc[i - 1] + COL_W[i - 1]);
      return acc;
    }, []);
    const HEAD_H = 22, ROW_H = 25;

    // Header row
    doc.rect(M, curY, CW, HEAD_H).fill(T.tableHead);
    doc.fillColor("#ffffff").fontSize(8).font("Helvetica-Bold");
    const HEADS  = ["DESCRIPTION", "QTY", "UNIT PRICE", "AMOUNT"];
    const ALIGNS: ("left" | "center" | "right")[] = ["left", "center", "right", "right"];
    HEADS.forEach((h, i) => {
      doc.text(h, COL_X[i] + 6, curY + 7, { width: COL_W[i] - 8, align: ALIGNS[i] });
    });
    curY += HEAD_H;

    // Item rows
    (body.items ?? []).forEach((item: any, idx: number) => {
      const amt = (item.quantity ?? 0) * (item.unitPrice ?? 0);
      if (idx % 2 === 1) doc.rect(M, curY, CW, ROW_H).fill("#f9fafb");

      doc.fillColor("#1e293b").fontSize(9).font("Helvetica");
      doc.text(item.description || "-", COL_X[0] + 6, curY + 8, { width: COL_W[0] - 12 });
      doc.text(String(item.quantity ?? 0), COL_X[1] + 6, curY + 8, { width: COL_W[1] - 8, align: "center" });

      doc.fillColor("#475569");
      doc.text(
        formatCurrency(item.unitPrice ?? 0, body.currency ?? "IDR"),
        COL_X[2] + 6, curY + 8, { width: COL_W[2] - 8, align: "right" }
      );

      doc.fillColor("#010A13").font("Helvetica-Bold");
      doc.text(
        formatCurrency(amt, body.currency ?? "IDR"),
        COL_X[3] + 6, curY + 8, { width: COL_W[3] - 6, align: "right" }
      );

      doc.moveTo(M, curY + ROW_H)
         .lineTo(M + CW, curY + ROW_H)
         .strokeColor("#f1f5f9").lineWidth(0.5).stroke();

      curY += ROW_H;
    });

    curY += 20;

    // ── SUMMARY ───────────────────────────────────────────────
    const SUM_X = M + CW * 0.54;
    const SUM_W = CW * 0.46;

    const drawRow = (label: string, value: string, isTotal = false) => {
      if (isTotal) {
        doc.rect(SUM_X, curY, SUM_W, 30).fill(T.accent);
        doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(10);
        doc.text(label, SUM_X + 10, curY + 9, { width: SUM_W * 0.45 });
        doc.text(value, SUM_X + SUM_W * 0.45, curY + 9, { width: SUM_W * 0.5 - 6, align: "right" });
        curY += 30;
      } else {
        doc.fillColor("#64748b").font("Helvetica").fontSize(9);
        doc.text(label, SUM_X + 10, curY + 5, { width: SUM_W * 0.45 });
        doc.fillColor("#010A13").font("Helvetica-Bold");
        doc.text(value, SUM_X + SUM_W * 0.45, curY + 5, { width: SUM_W * 0.5 - 6, align: "right" });
        curY += 20;
        doc.moveTo(SUM_X, curY)
           .lineTo(SUM_X + SUM_W, curY)
           .strokeColor("#e2e8f0").lineWidth(0.5).stroke();
      }
    };

    drawRow("Subtotal", formatCurrency(subtotal, body.currency ?? "IDR"));

    if ((body.discount ?? 0) > 0) {
      drawRow(
        body.discountType === "percent"
          ? `Discount (${body.discount}%)`
          : "Discount",
        `- ${formatCurrency(discountAmount, body.currency ?? "IDR")}`
      );
    }

    curY += 8;
    drawRow("TOTAL", formatCurrency(total, body.currency ?? "IDR"), true);

    curY += 36;

    // ── NOTES + SIGNATURE ─────────────────────────────────────
    const sigX      = M + CW - 154;
    const blockTopY = curY;

    // Notes
    if (body.notes) {
      doc.fillColor(T.accent).fontSize(8).font("Helvetica-Bold");
      doc.text("NOTES", M, blockTopY);
      doc.fillColor("#64748b").fontSize(9).font("Helvetica");
      doc.text(body.notes, M, blockTopY + 14, { width: CW * 0.48 });
    }

    // Signature image (above the line)
    const sigLineY = blockTopY + 56;
    if (body.signature) {
      const parsed = parseDataUrl(body.signature);
      if (parsed && isPDFKitSupported(parsed.mimeType)) {
        try {
          doc.image(parsed.buffer, sigX + 12, blockTopY + 4, { height: 44 });
        } catch { /* skip on error */ }
      }
    }

    // Signature line + name
    doc.moveTo(sigX, sigLineY)
       .lineTo(sigX + 154, sigLineY)
       .strokeColor(T.accent).lineWidth(1).stroke();

    doc.fillColor("#94a3b8").fontSize(9).font("Helvetica");
    doc.text(body.from?.name ?? "Authorized Signature", sigX, sigLineY + 6, {
      width: 154, align: "center",
    });

    curY = sigLineY + 28;

    // ── FOOTER ────────────────────────────────────────────────
    curY += 20;
    const FOOTER_H = 38;
    doc.rect(0, curY, PW, FOOTER_H).fill(T.light);

    doc.fillColor("#94a3b8").fontSize(9).font("Helvetica");
    doc.text("Thank you for your business.", M, curY + 12, { width: CW / 2 });

    doc.fillColor(T.accent).font("Helvetica-Bold");
    doc.text(`#${body.invoiceNumber ?? ""}`, M, curY + 12, { width: CW, align: "right" });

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
    const { pathname }    = new URL(url);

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
        console.error("[InvoiceKit] PDF generation error:", err);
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