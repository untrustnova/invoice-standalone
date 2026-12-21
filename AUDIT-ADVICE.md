# Audit & Arsitektur — InvoiceKit

> Dokumen ini merangkum status proyek **InvoiceKit** setelah round pertama refactoring, beserta sisa issue, rekomendasi perbaikan, dan roadmap lanjutan.
> Last updated: 2026-07-07

---

## 1. Ringkasan Eksekutif

InvoiceKit telah melewati **foundational refactoring** yang signifikan. Arsitektur pindah dari single-file invoice generator menjadi **multi-feature finance app** dengan fitur:

- Multi-invoice list + CRUD
- Invoice builder dengan live preview
- Payment recording + status tracking (draft/sent/paid/overdue/void)
- Transaction ledger (cash in / cash out manual)
- Dashboard financial summary
- Cash Flow Statement dengan filter periode
- Opening balance management

**Status saat ini:** Fitur frontend sudah substantial, tetapi **masih tergantung pada backend API yang belum diimplementasikan**. Tanpa backend, hampir seluruh view selain Invoice Builder tidak bisa berfungsi penuh.

---

## 2. Progress yang Sudah Diraih ✅

### 2.1 Arsitektur & Structural

| No | Pencapaian | File / Lokasi |
|---|---|---|
| 1 | **Feature-based folder structure** — `features/invoices`, `features/transactions`, `features/cashflow` | `src/features/` |
| 2 | **React Router v7** — 5 views terstruktur | `src/App.tsx` |
| 3 | **Zustand per domain** — `useInvoiceStore`, `useTransactionStore`, `useCashflowStore` | `src/features/*/store.ts` |
| 4 | **Shared types centralized** — Invoice, Payment, Transaction, Account, CashFlowSummary | `src/shared/types/index.ts` |
| 5 | **Shared utilities** — `formatCurrency`, `formatDate` terpusat | `src/shared/lib/format.ts` |
| 6 | **Axios instance** — baseURL `/api` terpusat | `src/shared/lib/api.ts` |
| 7 | **Sidebar layout** — Navigation konsisten untuk semua views | `src/shared/components/SidebarLayout.tsx` |

### 2.2 Fitur Invoices

| No | Pencapaian | File / Lokasi |
|---|---|---|
| 1 | **Multi-invoice list** — fetch, search, status filter | `features/invoices/components/InvoiceList.tsx` |
| 2 | **Invoice builder + preview** — create / edit mode | `features/invoices/components/InvoiceBuilderView.tsx` |
| 3 | **Status tracking** — draft, sent, paid, overdue, void | `features/invoices/components/InvoiceForm.tsx:318-332` |
| 4 | **Payment modal** — record payment dengan amount, date, method, account, reference | `features/invoices/components/InvoiceList.tsx:243-360` |
| 5 | **PDF + PNG export** — PNG via html2canvas, PDF via backend server | `features/invoices/components/InvoiceForm.tsx:193-241` |

### 2.3 Fitur Cash Flow & Transactions

| No | Pencahaian | File / Lokasi |
|---|---|---|
| 1 | **Transaction ledger** — CRUD manual cash in/out, category + type classification | `features/transactions/components/TransactionList.tsx` |
| 2 | **Dashboard summary** — Total balance, income, expense, net cash flow cards | `features/cashflow/components/DashboardView.tsx` |
| 3 | **Cash Flow Statement** — Filter by periode (start date / end date) | `features/cashflow/components/CashFlowReport.tsx` |
| 4 | **Opening balance management** — Edit dan save saldo awal per akun | `features/cashflow/components/CashFlowReport.tsx:99-143` |
| 5 | **Account balances display** — Dashboard + Cash Flow menampilkan saldo per akun | `DashboardView.tsx:136-152`, `CashFlowReport.tsx:147-160` |

### 2.4 Data Model

```typescript
// Sudah diimplementasikan di src/shared/types/index.ts
export interface InvoiceData {
  id?: string;
  invoiceNumber: string;
  date: string;
  dueDate: string;
  from: Party;
  to: Party;
  items: InvoiceItem[];
  discount: number;
  discountType: DiscountType;
  notes: string;
  logo: string | null;
  signature: string | null;
  theme: InvoiceTheme;
  currency: string;
  status: InvoiceStatus;           // draft | sent | paid | overdue | void
  payments?: Payment[];            // Link to cash flow
  subtotal?: number;
  discountAmount?: number;
  total?: number;
  createdAt?: string;
}

export interface Payment {
  id: string;
  invoiceId: string;
  amount: number;
  date: string;
  method: "cash" | "transfer" | "card";
  reference: string;
  notes: string;
}

export interface Transaction {
  id: string;
  date: string;
  category: "income" | "expense";
  type: "invoice_payment" | "operational" | "salary" | "other";
  amount: number;
  account: string;
  referenceId?: string;
  notes: string;
}

export interface Account {
  id: string;
  name: string;
  balance: number;
  openingBalance: number;
}

export interface CashFlowSummary {
  totalIncome: number;
  totalExpense: number;
  netCashFlow: number;
  totalBalance: number;
  accounts: Account[];
}
```

---

## 3. Sisa Masalah & Issue Frontend 🐛

### 3.1 Critical Bugs

| # | Issue | Lokasi | Dampak |
|---|---|---|---|
| 1 | **Race condition saat edit invoice** — `InvoiceForm` load existing invoice berdasarkan `invoices` array, tapi array masih kosong pada render pertama. Kemudian `useEffect` triggered oleh `invoices` yang baru loaded bisa overwrite state edit user. | `features/invoices/components/InvoiceForm.tsx:139-148` | Edit invoice bisa "nge-reset" field yang udah diisi user |
| 2 | **Payment tidak auto-update invoice status** — Saat user record payment via modal, invoice status tetap yang lama (misal `sent`), tidak otomatis jadi `paid`. Harus manual edit status. | `features/invoices/components/InvoiceList.tsx:69-88` | Status invoice bisa inkonsisten dengan reality |
| 3 | **Filter periode Cash Flow tidak konsisten** — `CashFlowReport` menghitung `totalIncome` / `totalExpense` dari `filteredTxs`, tapi `summary` cards masih menampilkan angka global (All Time). Periode filter hanya mengubah table, bukan ringkasan. | `features/cashflow/components/CashFlowReport.tsx:49-65, 210-226` | User bingung angka tidak cocok |
| 4 | **PDF export tanpa backend fail tanpa pesan jelas** — Tombol Export PDF tetap mengirim request ke `/api/pdf/generate`. Tanpa backend, user dapat error yang tidak jelas. | `features/invoices/components/InvoiceForm.tsx:222-241` | User confusion |

### 3.2 Type Safety & Code Quality

| # | Issue | Lokasi | Dampak |
|---|---|---|---|
| 5 | **`any` type masih ada** — `handleDownloadPDF(invoice: any)`, `handleOpenPayModal(invoice: any)`, `txType as any`, `status as any` | `InvoiceList.tsx:42,58,306`, `InvoiceForm.tsx:323`, `TransactionList.tsx:332` | Hilang type safety, potential runtime errors |
| 6 | **No schema validation** — Form input tidak divalidasi sebelum dikirim ke API. `zod` ada di `package.json` tapi tidak dipakai. | Seluruh form | Data invalid bisa masuk ke backend |
| 7 | **No error boundaries** — Jika satu component crash (misal API error), entire app crash tanpa fallback UI. | Global | UX buruk |
| 8 | **No toast/error handling untuk API failures general** — Beberapa `fetch` error hanya `console.error`, tidak ada user feedback. | Semua store | User tidak tahu jika request gagal |
| 9 | **`fetchInvoices` di dependency array effect** — Bisa menyebabkan infinite loop jika reference tidak stabil (bergantung pada Zustand re-render behavior). | `InvoiceForm.tsx:136-138` | Performance / infinite loop risk |
| 10 | **Hardcoded account IDs** — `payAccount` dan `txAccount` di-default ke `"bank_bca"`. Jika backend belum define seed data, dropdown akan kosong. | `InvoiceList.tsx:22`, `TransactionList.tsx:22` | Backend dependency |

### 3.3 UX / Feature Gaps

| # | Gap | Dampak |
|---|---|---|
| 11 | **No responsive design** — Sidebar fixed 256px, tidak ada hamburger menu / collapse untuk mobile. | Tidak bisa dipakai di mobile |
| 12 | **No print / PDF fallback** — Tanpa backend, fitur PDF export benar-benar mati. Tidak ada fallback "Print to PDF" via browser print. | Core feature broken jika backend belum jalan |
| 13 | **No batch actions** — Tidak bisa select multiple invoices untuk delete/export. | Productivity |
| 14 | **No duplicate invoice** — Tidak ada tombol "duplicate" untuk menyalin invoice yang sudah ada. | Productivity |
| 15 | **No tax / VAT field** — Data model sempat direncanakan tapi tidak masuk ke `InvoiceData`. | Akurasi bisnis |
| 16 | **No payment terms field** — Hanya due date, tidak ada "Net 30", "Net 7", dll. | Invoice professionalism |
| 17 | **Invoices count stale di Dashboard** — Dashboard menampilkan "Recent Invoices" tapi jika `invoices` kosong, card menampilkan "No invoices" tanpa action yang jelas. | Empty state UX |
| 18 | **No keyboard shortcut** — Save invoice butuh klik button, tidak ada Ctrl+S. | Productivity |

---

## 4. Rekomendasi Frontend (Tanpa Menunggu Backend)

### 4.1 Immediate Fixes (1-2 hari)

**Fix #1: Race condition edit invoice**
```typescript
// InvoiceForm.tsx — ganti useEffect load by array dengan fetch by ID
useEffect(() => {
  if (id) {
    api.get<InvoiceData>(`/invoices/${id}`)
      .then(res => setActiveInvoice(res.data))
      .catch(() => {
        showToast("Failed to load invoice", "error");
        navigate("/invoices");
      });
  } else {
    resetInvoice();
  }
}, [id, navigate]);
```

**Fix #2: Auto-update status to "paid" after payment**
```typescript
// InvoiceList.tsx — setelah payInvoiceApi sukses
await payInvoiceApi(payInvoiceId, paymentData);
await fetchInvoices(); // refresh list
await fetchSummary();
setPayInvoiceId(null);
showToast("Payment recorded & invoice marked as paid", "success");
```

**Fix #3: Replace all `any` types**
```typescript
// InvoiceList.tsx
const handleDownloadPDF = async (invoice: InvoiceData) => { ... }
const handleOpenPayModal = (invoice: InvoiceData) => { ... }

// InvoiceForm.tsx:323
onChange={(e) => setField("status", e.target.value as InvoiceStatus)}

// TransactionList.tsx:332
onChange={(e) => setTxType(e.target.value as Transaction["type"])}
```

**Fix #4: PDF fallback message**
```typescript
// InvoiceForm.tsx — handleExportPDF
catch {
  showToast("Backend unavailable. Using browser print fallback...", "error");
  setTimeout(() => window.print(), 500);
}
```

### 4.2 Short Term Improvements (1 minggu)

| Task | Prioritas | File |
|---|---|---|
| Tambah loading skeleton untuk setiap view | High | DashboardView, InvoiceList, TransactionList, CashFlowReport |
| Tambah error boundary global + toast error untuk semua API call | High | `src/shared/components/ErrorBoundary.tsx` |
| Fix `fetchInvoices` di dependency array InvoiceForm (gunakan `useRef` atau restructuring) | High | `InvoiceForm.tsx:136-138` |
| Validasi form input dengan Zod sebelum submit | Medium | `InvoiceForm.tsx`, `TransactionList.tsx` |
| Responsif: Sidebar collapse + hamburger menu untuk mobile | Medium | `SidebarLayout.tsx` |
| Tambah field `taxRate` / `taxAmount` ke Invoice model + UI | Medium | `InvoiceForm.tsx`, `shared/types/index.ts` |
| Tambah tombol "Duplicate" di InvoiceList | Low | `InvoiceList.tsx` |
| Tambah batch select + delete di InvoiceList | Low | `InvoiceList.tsx` |
| Tambah print stylesheet (`@media print`) untuk invoice | Low | `src/index.css` |

### 4.3 Medium Term (UI-Ready, Menunggu Backend)

| Feature | Catatan |
|---|---|
| Tombol "Mark as Void" dengan alasan pembatalan | UI bisa dibuat sekarang, backend later |
| Filter invoice by date range | Filter logic bisa di client dulu sebelum backend support |
| Export CSV untuk transactions | Client-side CSV generation tidak butuh backend |
| Invoice terms (Net 30, Net 7) field | Tambah ke form + model, backend simpan nanti |
| Tax / VAT breakdown per item | Model perlu diperluas, UI bisa dianticipate |

---

## 5. Rekomendasi Backend (API yang Diharapkan)

Frontend sudah menunggu endpoint berikut:

```
GET    /api/invoices              -> List invoices (with payments)
GET    /api/invoices/:id          -> Single invoice detail
POST   /api/invoices              -> Create invoice
PUT    /api/invoices/:id          -> Update invoice
DELETE /api/invoices/:id          -> Delete invoice
POST   /api/invoices/:id/pay      -> Record payment + auto-update status

GET    /api/transactions          -> List transactions (filtered by date/account)
POST   /api/transactions          -> Create transaction
PUT    /api/transactions/:id      -> Update transaction (hanya non-invoice_payment)
DELETE /api/transactions/:id      -> Delete transaction (hanya non-invoice_payment)

GET    /api/cashflow/summary      -> Ringkasan saldo per akun (totalIncome, totalExpense, netCashFlow, accounts)
POST   /api/cashflow/settings    -> Update opening balances

POST   /api/pdf/generate          -> Generate PDF invoice
```

### Data Model Expectations (Backend)

```typescript
// Invoice
{
  id: string;
  invoiceNumber: string;
  date: string;
  dueDate: string;
  status: "draft" | "sent" | "paid" | "overdue" | "void";
  from: Party;
  to: Party;
  items: InvoiceItem[];
  discount: number;
  discountType: "percent" | "fixed";
  notes: string;
  theme: InvoiceTheme;
  currency: string;
  subtotal: number;
  discountAmount: number;
  total: number;
  payments: Payment[];
  createdAt: string;
  updatedAt: string;
}

// Payment (jika disimpan terpisah)
{
  id: string;
  invoiceId: string;
  amount: number;
  date: string;
  method: "cash" | "transfer" | "card";
  reference: string;
  notes: string;
  createdAt: string;
}

// Transaction
{
  id: string;
  date: string;
  category: "income" | "expense";
  type: "invoice_payment" | "operational" | "salary" | "other";
  amount: number;
  account: string; // e.g. "cash", "bank_bca", "bank_mandiri"
  referenceId?: string; // link to invoice ID jika type = invoice_payment
  notes: string;
  createdAt: string;
}

// Account
{
  id: string;
  name: string;
  openingBalance: number;
}

// CashFlowSummary
{
  totalIncome: number;
  totalExpense: number;
  netCashFlow: number;
  totalBalance: number;
  accounts: Account[];
}
```

---

## 6. Prioritas & Assignment Tim (Updated)

| Prioritas | Area | Task | PIC / Tim |
|---|---|---|---|
| 🔴 **High** | Frontend | Fix race condition edit invoice | FE |
| 🔴 **High** | Frontend | Auto-update status invoice setelah payment | FE |
| 🔴 **High** | Frontend | Eliminate `any` types + error handling | FE |
| 🔴 **High** | Backend | Setup database + CRUD API (invoices, transactions) | Backend |
| 🔴 **High** | Backend | Implement `POST /invoices/:id/pay` dengan auto-status | Backend |
| 🟡 **Medium** | Frontend | Loading skeletons + error boundaries | FE |
| 🟡 **Medium** | Frontend | Zod validation untuk form | FE |
| 🟡 **Medium** | Frontend | Responsif sidebar | FE |
| 🟡 **Medium** | Backend | `GET /cashflow/summary` + opening balance | Backend |
| 🟡 **Medium** | Fullstack | Tax/VAT fields + PDF generation | Fullstack |
| 🟢 **Low** | Frontend | Batch actions, duplicate invoice | FE |
| 🟢 **Low** | Frontend | Export CSV, print stylesheet | FE |
| 🟢 **Low** | Fullstack | Testing (Vitest) | Fullstack |
| 🟢 **Low** | Backend | Reconciliasi bank, advanced reporting | Backend |

---

## 7. Catatan Teknis Tambahan

- **Testing:** Masih nol test coverage. Wajib ditambahkan terutama untuk calculation logic (subtotal, discount, cash flow balance).
- **Security:** Backend CORS `*` dan hardcoded port belum diperbaiki. Harus siap sebelum production.
- **Performance:** `html2canvas` untuk PNG export cukup berat untuk invoice panjang. Jika invoice > 50 items, pertimbangkan alternatif atau chunked rendering.
- **Dependency:** Aplikasi saat ini **tidak bisa berfungsi penuh tanpa backend**. Pertimbangkan mock data layer atau API fallback untuk development mode agar frontend bisa di-test independently.

---

## Lampiran

- Source code utama: `src/features/invoices/store.ts`, `src/features/transactions/store.ts`, `src/features/cashflow/store.ts`
- Types: `src/shared/types/index.ts`
- Views: `src/features/*/components/*.tsx`
- Issues terkait: Belum di-track di issue tracker
