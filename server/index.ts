import PDFDocument from "pdfkit";
import { z } from "zod";
import { join } from "path";

const DB_PATH = join(import.meta.dir, "data", "db.json");

// ── Environment Configuration ────────────────────────────────────────────────
const PORT = parseInt(process.env.PORT || "3000", 10);
const CORS_ORIGIN = process.env.CORS_ORIGIN || "*";

// ── Types & Interfaces ────────────────────────────────────────────────────────
interface DBData {
  invoices: any[];
  transactions: any[];
  accounts: any[];
  settings: {
    openingBalances: Record<string, number>;
  };
}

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
  
  const taxAmount = (subtotal - discountAmount) * ((body.taxRate ?? 0) / 100);
  const total = subtotal - discountAmount + taxAmount;
  
  return { subtotal, discountAmount, taxAmount, total };
}

function parseDataUrl(dataUrl: string): { buffer: Buffer; mimeType: string } | null {
  try {
    const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/s);
    if (!match) return null;
    const mimeType = match[1].toLowerCase();
    const buffer   = Buffer.from(match[2], "base64");
    return { buffer, mimeType };
  } catch {
    return null;
  }
}

function isPDFKitSupported(mimeType: string): boolean {
  return ["image/png", "image/jpeg", "image/jpg"].includes(mimeType);
}

function fmtDate(d: string): string {
  if (!d) return "-";
  return new Date(d).toLocaleDateString("id-ID", {
    day: "2-digit", month: "long", year: "numeric",
  });
}

// ── Database Helper ───────────────────────────────────────────────────────────
async function readDB(): Promise<DBData> {
  try {
    const file = Bun.file(DB_PATH);
    if (await file.exists()) {
      return await file.json();
    }
  } catch (e) {
    console.error("Error reading db.json, using defaults:", e);
  }
  return {
    invoices: [],
    transactions: [],
    accounts: [
      { id: "cash", name: "Cash" },
      { id: "bank_bca", name: "Bank BCA" },
      { id: "bank_mandiri", name: "Bank Mandiri" }
    ],
    settings: {
      openingBalances: {
        cash: 0,
        bank_bca: 0,
        bank_mandiri: 0
      }
    }
  };
}

async function writeDB(data: DBData): Promise<void> {
  await Bun.write(DB_PATH, JSON.stringify(data, null, 2));
}

// ── Validation Schemas ────────────────────────────────────────────────────────
const PartySchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email().or(z.literal("")).optional(),
  address: z.string().optional(),
  phone: z.string().optional(),
  npwp: z.string().optional(),
});

const InvoiceItemSchema = z.object({
  id: z.string(),
  description: z.string().min(1, "Description is required"),
  quantity: z.number().min(0),
  unitPrice: z.number().min(0),
});

const InvoiceSchema = z.object({
  invoiceNumber: z.string().min(1),
  date: z.string(),
  dueDate: z.string(),
  from: PartySchema,
  to: PartySchema,
  items: z.array(InvoiceItemSchema).min(1),
  discount: z.number().min(0),
  discountType: z.enum(["percent", "fixed"]),
  taxRate: z.number().min(0),
  paymentTerms: z.string().optional(),
  notes: z.string().optional(),
  logo: z.string().nullable().optional(),
  signature: z.string().nullable().optional(),
  theme: z.enum(["navy", "minimal", "ocean"]),
  currency: z.string().min(1),
  status: z.enum(["draft", "sent", "paid", "overdue", "void"]).optional(),
});

const PaymentSchema = z.object({
  amount: z.number().positive(),
  date: z.string(),
  method: z.enum(["cash", "transfer", "card"]),
  reference: z.string().optional(),
  notes: z.string().optional(),
  account: z.string().min(1),
});

const TransactionSchema = z.object({
  date: z.string(),
  category: z.enum(["income", "expense"]),
  type: z.enum(["invoice_payment", "operational", "salary", "other"]),
  amount: z.number().positive(),
  account: z.string().min(1),
  referenceId: z.string().optional(),
  notes: z.string().optional(),
});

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

    const M  = 48;
    const PW = 595.28;
    const CW = PW - M * 2;

    const { subtotal, discountAmount, taxAmount, total } = calculateTotals(body);
    const T   = THEMES[body.theme] ?? THEMES.navy;
    const TXT = T.isLight ? "#010A13" : "#ffffff";

    const HEADER_H = 148;
    doc.rect(0, 0, PW, HEADER_H).fill(T.primary);
    if (body.theme === "ocean") {
      doc.rect(PW * 0.5, 0, PW * 0.5, HEADER_H).fill("#1a3a5c");
    }

    doc.fillColor(T.accent).fontSize(26).font("Helvetica-Bold");
    doc.text("INVOICE", M, 30, { width: CW, align: "right" });

    doc.fillColor(TXT).fontSize(10).font("Helvetica-Bold");
    doc.text(`#${body.invoiceNumber ?? ""}`, M, 62, { width: CW, align: "right" });

    doc.fillColor(TXT).fontSize(9).font("Helvetica").opacity(0.72);
    doc.text(`Date: ${fmtDate(body.date)}`,    M, 80, { width: CW, align: "right" });
    doc.text(`Due:  ${fmtDate(body.dueDate)}`, M, 94, { width: CW, align: "right" });
    doc.opacity(1);

    const LOGO_H  = 48;
    const LOGO_Y  = 28;
    let   logoRendered = false;

    if (body.logo) {
      const parsed = parseDataUrl(body.logo);
      if (parsed && isPDFKitSupported(parsed.mimeType)) {
        try {
          doc.image(parsed.buffer, M, LOGO_Y, { height: LOGO_H });
          logoRendered = true;
        } catch (e) {
          console.warn("Logo image embed failed:", e);
        }
      }
    }

    if (!logoRendered) {
      doc.rect(M, LOGO_Y, LOGO_H, LOGO_H).fill(T.accent);
      const init = (body.from?.name ?? "CO").slice(0, 2).toUpperCase();
      doc.fillColor(T.isLight ? "#ffffff" : "#010A13")
         .fontSize(16).font("Helvetica-Bold");
      doc.text(init, M, LOGO_Y + 15, { width: LOGO_H, align: "center" });
    }

    let fromY = LOGO_Y + LOGO_H + 10;
    const maxW = 240;

    doc.fillColor(TXT).fontSize(11).font("Helvetica-Bold");
    doc.text(body.from?.name ?? "Your Company", M, fromY, { width: maxW });
    fromY += 14;

    doc.font("Helvetica").fontSize(9).opacity(0.68);
    if (body.from?.email)   { doc.fillColor(TXT).text(body.from.email,   M, fromY, { width: maxW }); fromY += 12; }
    if (body.from?.phone)   { doc.fillColor(TXT).text(body.from.phone,   M, fromY, { width: maxW }); fromY += 12; }
    if (body.from?.npwp)    { doc.fillColor(TXT).text(`NPWP: ${body.from.npwp}`, M, fromY, { width: maxW }); fromY += 12; }
    if (body.from?.address) { doc.fillColor(TXT).text(body.from.address, M, fromY, { width: maxW }); }
    doc.opacity(1);

    doc.rect(0, HEADER_H, PW, 4).fill(T.accent);

    let curY = HEADER_H + 4 + 26;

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
    if (body.to?.npwp)    { doc.text(`NPWP: ${body.to.npwp}`, M, curY, { width: CW * 0.55 }); curY += 13; }
    if (body.to?.address) { doc.text(body.to.address, M, curY, { width: CW * 0.55 }); curY += 18; }

    curY += 14;

    const COL_W = [CW * 0.46, 52, 105, CW - CW * 0.46 - 52 - 105];
    const COL_X = COL_W.reduce<number[]>((acc, w, i) => {
      acc.push(i === 0 ? M : acc[i - 1] + COL_W[i - 1]);
      return acc;
    }, []);
    const HEAD_H = 22, ROW_H = 25;

    doc.rect(M, curY, CW, HEAD_H).fill(T.tableHead);
    doc.fillColor("#ffffff").fontSize(8).font("Helvetica-Bold");
    const HEADS  = ["DESCRIPTION", "QTY", "UNIT PRICE", "AMOUNT"];
    const ALIGNS: ("left" | "center" | "right")[] = ["left", "center", "right", "right"];
    HEADS.forEach((h, i) => {
      doc.text(h, COL_X[i] + 6, curY + 7, { width: COL_W[i] - 8, align: ALIGNS[i] });
    });
    curY += HEAD_H;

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

    if ((body.taxRate ?? 0) > 0) {
      drawRow(
        `VAT (${body.taxRate}%)`,
        formatCurrency(taxAmount, body.currency ?? "IDR")
      );
    }

    curY += 8;
    drawRow("TOTAL", formatCurrency(total, body.currency ?? "IDR"), true);

    curY += 36;

    const sigX      = M + CW - 154;
    const blockTopY = curY;
    let notesY = blockTopY;

    if (body.paymentTerms) {
      doc.fillColor(T.accent).fontSize(8).font("Helvetica-Bold");
      doc.text("PAYMENT TERMS", M, notesY);
      doc.fillColor("#64748b").fontSize(9).font("Helvetica");
      doc.text(body.paymentTerms, M, notesY + 13, { width: CW * 0.48 });
      notesY += 36;
    }

    if (body.notes) {
      doc.fillColor(T.accent).fontSize(8).font("Helvetica-Bold");
      doc.text("NOTES", M, notesY);
      doc.fillColor("#64748b").fontSize(9).font("Helvetica");
      doc.text(body.notes, M, notesY + 13, { width: CW * 0.48 });
    }

    const sigLineY = blockTopY + 56;
    if (body.signature) {
      const parsed = parseDataUrl(body.signature);
      if (parsed && isPDFKitSupported(parsed.mimeType)) {
        try {
          doc.image(parsed.buffer, sigX + 12, blockTopY + 4, { height: 44 });
        } catch { /* skip on error */ }
      }
    }

    doc.moveTo(sigX, sigLineY)
       .lineTo(sigX + 154, sigLineY)
       .strokeColor(T.accent).lineWidth(1).stroke();

    doc.fillColor("#94a3b8").fontSize(9).font("Helvetica");
    doc.text(body.from?.name ?? "Authorized Signature", sigX, sigLineY + 6, {
      width: 154, align: "center",
    });

    curY = sigLineY + 28;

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
  "Access-Control-Allow-Origin":  CORS_ORIGIN,
  "Access-Control-Allow-Methods": "POST, GET, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

Bun.serve({
  port: PORT,

  async fetch(req) {
    const { method, url } = req;
    const { pathname }    = new URL(url);

    if (method === "OPTIONS") return new Response(null, { headers: CORS });

    const jsonResponse = (data: any, status = 200) => {
      return new Response(JSON.stringify(data), {
        status,
        headers: {
          ...CORS,
          "Content-Type": "application/json",
        },
      });
    };

    const getBody = async () => {
      try {
        return await req.json();
      } catch (e) {
        return null;
      }
    };

    try {
      // ── GET /invoices ──
      if (method === "GET" && pathname === "/invoices") {
        const db = await readDB();
        return jsonResponse(db.invoices);
      }

      // ── GET /invoices/:id ──
      const invoiceMatch = pathname.match(/^\/invoices\/([a-zA-Z0-9_-]+)$/);
      if (method === "GET" && invoiceMatch) {
        const id = invoiceMatch[1];
        const db = await readDB();
        const invoice = db.invoices.find(inv => inv.id === id);
        if (!invoice) return jsonResponse({ error: "Invoice not found" }, 404);
        return jsonResponse(invoice);
      }

      // ── POST /invoices ──
      if (method === "POST" && pathname === "/invoices") {
        const body = await getBody();
        if (!body) return jsonResponse({ error: "Invalid JSON body" }, 400);

        const parse = InvoiceSchema.safeParse(body);
        if (!parse.success) {
          return jsonResponse({ error: "Validation failed", details: parse.error.format() }, 400);
        }

        const db = await readDB();
        const { subtotal, discountAmount, taxAmount, total } = calculateTotals(parse.data);
        
        const newInvoice = {
          ...parse.data,
          id: Math.random().toString(36).slice(2, 9),
          subtotal,
          discountAmount,
          tax: taxAmount,
          total,
          status: parse.data.status || "draft",
          payments: [],
          createdAt: new Date().toISOString(),
        };

        db.invoices.push(newInvoice);
        await writeDB(db);
        return jsonResponse(newInvoice, 201);
      }

      // ── PUT /invoices/:id ──
      if (method === "PUT" && invoiceMatch) {
        const id = invoiceMatch[1];
        const body = await getBody();
        if (!body) return jsonResponse({ error: "Invalid JSON body" }, 400);

        const parse = InvoiceSchema.safeParse(body);
        if (!parse.success) {
          return jsonResponse({ error: "Validation failed", details: parse.error.format() }, 400);
        }

        const db = await readDB();
        const idx = db.invoices.findIndex(inv => inv.id === id);
        if (idx === -1) return jsonResponse({ error: "Invoice not found" }, 404);

        const existing = db.invoices[idx];
        const { subtotal, discountAmount, taxAmount, total } = calculateTotals(parse.data);

        const updatedInvoice = {
          ...existing,
          ...parse.data,
          subtotal,
          discountAmount,
          tax: taxAmount,
          total,
          status: body.status || existing.status,
        };

        db.invoices[idx] = updatedInvoice;
        await writeDB(db);
        return jsonResponse(updatedInvoice);
      }

      // ── DELETE /invoices/:id ──
      if (method === "DELETE" && invoiceMatch) {
        const id = invoiceMatch[1];
        const db = await readDB();
        const idx = db.invoices.findIndex(inv => inv.id === id);
        if (idx === -1) return jsonResponse({ error: "Invoice not found" }, 404);

        db.invoices.splice(idx, 1);
        db.transactions = db.transactions.map(t => t.referenceId === id ? { ...t, referenceId: undefined } : t);

        await writeDB(db);
        return jsonResponse({ success: true });
      }

      // ── POST /invoices/:id/pay ──
      const payMatch = pathname.match(/^\/invoices\/([a-zA-Z0-9_-]+)\/pay$/);
      if (method === "POST" && payMatch) {
        const id = payMatch[1];
        const body = await getBody();
        if (!body) return jsonResponse({ error: "Invalid JSON body" }, 400);

        const parse = PaymentSchema.safeParse(body);
        if (!parse.success) {
          return jsonResponse({ error: "Validation failed", details: parse.error.format() }, 400);
        }

        const db = await readDB();
        const idx = db.invoices.findIndex(inv => inv.id === id);
        if (idx === -1) return jsonResponse({ error: "Invoice not found" }, 404);

        const invoice = db.invoices[idx];
        const paymentData = parse.data;

        // ── Business Validations (Audit point 5.4) ──
        if (invoice.status === "void") {
          return jsonResponse({ error: "Invoice is void and cannot accept payments." }, 400);
        }
        if (invoice.status === "paid") {
          return jsonResponse({ error: "Invoice is already fully paid." }, 400);
        }

        const totalPaid = (invoice.payments ?? []).reduce((sum: number, p: any) => sum + p.amount, 0);
        const remaining = invoice.total - totalPaid;

        if (paymentData.amount > remaining) {
          return jsonResponse({
            error: `Payment amount (${paymentData.amount}) exceeds remaining invoice balance (${remaining}).`
          }, 400);
        }

        const payment = {
          id: Math.random().toString(36).slice(2, 9),
          invoiceId: id,
          amount: paymentData.amount,
          date: paymentData.date,
          method: paymentData.method,
          reference: paymentData.reference || "",
          notes: paymentData.notes || "",
        };

        invoice.payments = invoice.payments || [];
        invoice.payments.push(payment);

        const newTotalPaid = totalPaid + paymentData.amount;
        if (newTotalPaid >= invoice.total) {
          invoice.status = "paid";
        } else if (newTotalPaid > 0) {
          invoice.status = "sent";
        }

        const transaction = {
          id: Math.random().toString(36).slice(2, 9),
          date: paymentData.date,
          category: "income",
          type: "invoice_payment",
          amount: paymentData.amount,
          account: paymentData.account,
          referenceId: id,
          notes: paymentData.notes || `Payment for Invoice #${invoice.invoiceNumber}. Ref: ${paymentData.reference || "-"}`,
        };

        db.transactions.push(transaction);
        await writeDB(db);

        return jsonResponse({ invoice, transaction });
      }

      // ── GET /transactions ──
      if (method === "GET" && pathname === "/transactions") {
        const db = await readDB();
        return jsonResponse(db.transactions);
      }

      // ── POST /transactions ──
      if (method === "POST" && pathname === "/transactions") {
        const body = await getBody();
        if (!body) return jsonResponse({ error: "Invalid JSON body" }, 400);

        const parse = TransactionSchema.safeParse(body);
        if (!parse.success) {
          return jsonResponse({ error: "Validation failed", details: parse.error.format() }, 400);
        }

        const db = await readDB();
        const newTransaction = {
          ...parse.data,
          id: Math.random().toString(36).slice(2, 9),
        };

        db.transactions.push(newTransaction);
        await writeDB(db);
        return jsonResponse(newTransaction, 201);
      }

      // ── PUT /transactions/:id ──
      const transMatch = pathname.match(/^\/transactions\/([a-zA-Z0-9_-]+)$/);
      if (method === "PUT" && transMatch) {
        const id = transMatch[1];
        const body = await getBody();
        if (!body) return jsonResponse({ error: "Invalid JSON body" }, 400);

        const parse = TransactionSchema.safeParse(body);
        if (!parse.success) {
          return jsonResponse({ error: "Validation failed", details: parse.error.format() }, 400);
        }

        const db = await readDB();
        const idx = db.transactions.findIndex(t => t.id === id);
        if (idx === -1) return jsonResponse({ error: "Transaction not found" }, 404);

        const updated = {
          ...db.transactions[idx],
          ...parse.data,
        };

        db.transactions[idx] = updated;
        await writeDB(db);
        return jsonResponse(updated);
      }

      // ── DELETE /transactions/:id ──
      if (method === "DELETE" && transMatch) {
        const id = transMatch[1];
        const db = await readDB();
        const idx = db.transactions.findIndex(t => t.id === id);
        if (idx === -1) return jsonResponse({ error: "Transaction not found" }, 404);

        db.transactions.splice(idx, 1);
        await writeDB(db);
        return jsonResponse({ success: true });
      }

      // ── GET /cashflow/summary ──
      if (method === "GET" && pathname === "/cashflow/summary") {
        const db = await readDB();

        let totalIncome = 0;
        let totalExpense = 0;

        for (const t of db.transactions) {
          if (t.category === "income") totalIncome += t.amount;
          if (t.category === "expense") totalExpense += t.amount;
        }

        const accounts = db.accounts.map(acc => {
          const opening = db.settings?.openingBalances?.[acc.id] ?? 0;
          let balance = opening;
          for (const t of db.transactions) {
            if (t.account === acc.id) {
              if (t.category === "income") balance += t.amount;
              if (t.category === "expense") balance -= t.amount;
            }
          }
          return {
            ...acc,
            balance,
            openingBalance: opening
          };
        });

        const totalBalance = accounts.reduce((sum, a) => sum + a.balance, 0);

        return jsonResponse({
          totalIncome,
          totalExpense,
          netCashFlow: totalIncome - totalExpense,
          totalBalance,
          accounts
        });
      }

      // ── POST /cashflow/settings ──
      if (method === "POST" && pathname === "/cashflow/settings") {
        const body = await getBody();
        if (!body || !body.openingBalances) {
          return jsonResponse({ error: "Invalid request. openingBalances required." }, 400);
        }

        const db = await readDB();
        db.settings = db.settings || { openingBalances: {} };
        db.settings.openingBalances = {
          ...db.settings.openingBalances,
          ...body.openingBalances
        };

        await writeDB(db);
        return jsonResponse({ success: true, settings: db.settings });
      }

      // ── POST /pdf/generate ──
      if (method === "POST" && pathname === "/pdf/generate") {
        const body = await getBody();
        if (!body) return jsonResponse({ error: "Invalid JSON body" }, 400);
        const pdf = await generatePDF(body);
        return new Response(pdf, {
          headers: {
            ...CORS,
            "Content-Type":         "application/pdf",
            "Content-Disposition": `attachment; filename="${body.invoiceNumber ?? "invoice"}.pdf"`,
          },
        });
      }

      // ── POST /invoice (Legacy compatibility for PDF export) ──
      if (method === "POST" && pathname === "/invoice") {
        const body = await getBody();
        if (!body) return jsonResponse({ error: "Invalid JSON body" }, 400);
        const pdf = await generatePDF(body);
        return new Response(pdf, {
          headers: {
            ...CORS,
            "Content-Type":         "application/pdf",
            "Content-Disposition": `attachment; filename="${body.invoiceNumber ?? "invoice"}.pdf"`,
          },
        });
      }

      return new Response(
        JSON.stringify({ error: `Not found: ${method} ${pathname}` }),
        { status: 404, headers: { ...CORS, "Content-Type": "application/json" } }
      );

    } catch (err) {
      console.error("[InvoiceKit] Error handling request:", err);
      return jsonResponse({ error: String(err) }, 500);
    }
  },
});

console.log(`🚀  InvoiceKit PDF & REST Server  →  http://localhost:${PORT}`);