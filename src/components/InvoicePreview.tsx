import { forwardRef } from "react";
import dayjs from "dayjs";
import { useInvoiceStore } from "../store/invoiceStore";
import type { InvoiceTheme } from "../types/invoice";

type ThemeConfig = {
  headerBg: string;
  headerText: string;
  accent: string;
  accentLight: string;
  tableHead: string;
  tableHeadText: string;
  border: string;
  isLight: boolean;
};

const THEMES: Record<InvoiceTheme, ThemeConfig> = {
  navy: {
    headerBg: "#010A13",
    headerText: "#ffffff",
    accent: "#68A0DB",
    accentLight: "#EBF3FC",
    tableHead: "#010A13",
    tableHeadText: "#ffffff",
    border: "#68A0DB",
    isLight: false,
  },
  minimal: {
    headerBg: "#f8fafc",
    headerText: "#010A13",
    accent: "#010A13",
    accentLight: "#f1f5f9",
    tableHead: "#1e293b",
    tableHeadText: "#ffffff",
    border: "#cbd5e1",
    isLight: true,
  },
  ocean: {
    headerBg: "linear-gradient(135deg, #010A13 0%, #1a3a5c 50%, #68A0DB 100%)",
    headerText: "#ffffff",
    accent: "#68A0DB",
    accentLight: "#EBF3FC",
    tableHead: "#1a3a5c",
    tableHeadText: "#ffffff",
    border: "#68A0DB",
    isLight: false,
  },
};

const formatCurrency = (amount: number, currency: string) => {
  if (currency === "IDR") {
    return `Rp ${amount.toLocaleString("id-ID")}`;
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
  }).format(amount);
};

const InvoicePreview = forwardRef<HTMLDivElement>((_, ref) => {
  const { invoice, subtotal, discountAmount, total } = useInvoiceStore();
  const theme = THEMES[invoice.theme];

  return (
    <div
      ref={ref}
      style={{
        width: "794px",
        minHeight: "1123px",
        backgroundColor: "#ffffff",
        fontFamily: "'DM Sans', 'Segoe UI', sans-serif",
        boxShadow: "0 4px 40px rgba(0,0,0,0.12)",
        borderRadius: "8px",
        overflow: "hidden",
        // Flex column so footer pins to bottom
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* ── HEADER ─────────────────────────────────────────── */}
      <div
        style={{
          background: theme.headerBg,
          padding: "36px 48px 32px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexShrink: 0,
        }}
      >
        {/* Left: Logo + From */}
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {invoice.logo ? (
            <img
              src={invoice.logo}
              alt="logo"
              style={{ height: "48px", objectFit: "contain", borderRadius: "4px" }}
            />
          ) : (
            <div
              style={{
                width: "48px",
                height: "48px",
                background: theme.accent,
                borderRadius: "8px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                fontSize: "14px",
                color: theme.isLight ? "#ffffff" : "#010A13",
              }}
            >
              {invoice.from.name ? invoice.from.name.slice(0, 2).toUpperCase() : "CO"}
            </div>
          )}
          <div>
            <p style={{ fontWeight: 700, fontSize: "15px", margin: 0, color: theme.headerText }}>
              {invoice.from.name || "Your Company"}
            </p>
            {invoice.from.email && (
              <p style={{ fontSize: "11px", color: theme.headerText, opacity: 0.65, margin: "3px 0 0" }}>
                {invoice.from.email}
              </p>
            )}
            {invoice.from.phone && (
              <p style={{ fontSize: "11px", color: theme.headerText, opacity: 0.65, margin: "2px 0 0" }}>
                {invoice.from.phone}
              </p>
            )}
            {invoice.from.address && (
              <p
                style={{
                  fontSize: "11px",
                  color: theme.headerText,
                  opacity: 0.6,
                  margin: "2px 0 0",
                  maxWidth: "220px",
                  lineHeight: "1.5",
                }}
              >
                {invoice.from.address}
              </p>
            )}
          </div>
        </div>

        {/* Right: Invoice title + meta */}
        <div style={{ textAlign: "right" }}>
          <p
            style={{
              color: theme.accent,
              fontSize: "30px",
              fontWeight: 800,
              letterSpacing: "4px",
              margin: 0,
              lineHeight: 1,
            }}
          >
            INVOICE
          </p>
          <p
            style={{
              color: theme.headerText,
              fontSize: "13px",
              fontWeight: 600,
              margin: "6px 0 0",
              opacity: 0.85,
            }}
          >
            #{invoice.invoiceNumber}
          </p>
          <div style={{ marginTop: "14px" }}>
            <p style={{ fontSize: "11px", margin: "4px 0", color: theme.headerText, opacity: 0.7 }}>
              <span style={{ opacity: 0.55 }}>Date: </span>
              {dayjs(invoice.date).format("DD MMMM YYYY")}
            </p>
            <p style={{ fontSize: "11px", margin: "4px 0", color: theme.headerText, opacity: 0.7 }}>
              <span style={{ opacity: 0.55 }}>Due: </span>
              {dayjs(invoice.dueDate).format("DD MMMM YYYY")}
            </p>
          </div>
        </div>
      </div>

      {/* Accent bar */}
      <div style={{ height: "4px", background: theme.accent, flexShrink: 0 }} />

      {/* ── BODY — grows to fill, pushes footer down ─────────── */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>

        {/* Bill To */}
        <div style={{ padding: "28px 48px 20px" }}>
          {/* Solid-color badge for guaranteed contrast */}
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              background: theme.accent,
              padding: "4px 10px",
              borderRadius: "4px",
              marginBottom: "10px",
            }}
          >
            <span
              style={{
                fontSize: "9px",
                fontWeight: 700,
                letterSpacing: "1.5px",
                color: "#ffffff",
                textTransform: "uppercase",
              }}
            >
              Bill To
            </span>
          </div>

          <p style={{ fontWeight: 700, fontSize: "15px", margin: "0 0 4px", color: "#010A13" }}>
            {invoice.to.name || "Client Name"}
          </p>
          {invoice.to.email && (
            <p style={{ fontSize: "12px", color: "#64748b", margin: "2px 0" }}>{invoice.to.email}</p>
          )}
          {invoice.to.phone && (
            <p style={{ fontSize: "12px", color: "#64748b", margin: "2px 0" }}>{invoice.to.phone}</p>
          )}
          {invoice.to.address && (
            <p style={{ fontSize: "12px", color: "#64748b", margin: "2px 0", lineHeight: "1.5" }}>
              {invoice.to.address}
            </p>
          )}
        </div>

        {/* Items Table */}
        <div style={{ padding: "0 48px" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                {["Description", "Qty", "Unit Price", "Amount"].map((h, i) => (
                  <th
                    key={h}
                    style={{
                      background: theme.tableHead,
                      color: theme.tableHeadText,
                      padding: "10px 14px",
                      fontSize: "10px",
                      fontWeight: 700,
                      letterSpacing: "0.8px",
                      textTransform: "uppercase",
                      textAlign: i === 0 ? "left" : "right",
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {invoice.items.map((item, idx) => {
                const amount = item.quantity * item.unitPrice;
                return (
                  <tr key={item.id} style={{ background: idx % 2 === 0 ? "#ffffff" : "#f9fafb" }}>
                    <td style={{ padding: "11px 14px", fontSize: "12px", color: "#1e293b", borderBottom: "1px solid #f1f5f9" }}>
                      {item.description || <span style={{ color: "#94a3b8" }}>Item description</span>}
                    </td>
                    <td style={{ padding: "11px 14px", fontSize: "12px", color: "#475569", textAlign: "right", borderBottom: "1px solid #f1f5f9" }}>
                      {item.quantity}
                    </td>
                    <td style={{ padding: "11px 14px", fontSize: "12px", color: "#475569", textAlign: "right", borderBottom: "1px solid #f1f5f9" }}>
                      {formatCurrency(item.unitPrice, invoice.currency)}
                    </td>
                    <td style={{ padding: "11px 14px", fontSize: "12px", fontWeight: 600, color: "#010A13", textAlign: "right", borderBottom: "1px solid #f1f5f9" }}>
                      {formatCurrency(amount, invoice.currency)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Summary */}
        <div style={{ padding: "20px 48px 0", display: "flex", justifyContent: "flex-end" }}>
          <div style={{ minWidth: "270px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderBottom: "1px solid #f1f5f9" }}>
              <span style={{ fontSize: "12px", color: "#64748b" }}>Subtotal</span>
              <span style={{ fontSize: "12px", fontWeight: 600, color: "#1e293b" }}>
                {formatCurrency(subtotal(), invoice.currency)}
              </span>
            </div>

            {invoice.discount > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderBottom: "1px solid #f1f5f9" }}>
                <span style={{ fontSize: "12px", color: "#64748b" }}>
                  Discount (
                  {invoice.discountType === "percent"
                    ? `${invoice.discount}%`
                    : formatCurrency(invoice.discount, invoice.currency)}
                  )
                </span>
                <span style={{ fontSize: "12px", fontWeight: 600, color: "#ef4444" }}>
                  - {formatCurrency(discountAmount(), invoice.currency)}
                </span>
              </div>
            )}

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "11px 16px",
                background: theme.accent,
                borderRadius: "6px",
                marginTop: "10px",
              }}
            >
              <span style={{ fontSize: "13px", fontWeight: 700, color: "#ffffff", letterSpacing: "1px" }}>
                TOTAL
              </span>
              <span style={{ fontSize: "17px", fontWeight: 800, color: "#ffffff" }}>
                {formatCurrency(total(), invoice.currency)}
              </span>
            </div>
          </div>
        </div>

        {/* Notes + Signature — flex: 1 to consume remaining space before footer */}
        <div
          style={{
            flex: 1,
            padding: "24px 48px 32px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            gap: "24px",
          }}
        >
          {/* Notes */}
          <div style={{ flex: 1 }}>
            {invoice.notes && (
              <>
                <p
                  style={{
                    fontSize: "9px",
                    fontWeight: 700,
                    letterSpacing: "1.2px",
                    color: theme.accent,
                    textTransform: "uppercase",
                    margin: "0 0 6px",
                  }}
                >
                  Notes
                </p>
                <p
                  style={{
                    fontSize: "11px",
                    color: "#64748b",
                    lineHeight: "1.6",
                    margin: 0,
                    maxWidth: "300px",
                  }}
                >
                  {invoice.notes}
                </p>
              </>
            )}
          </div>

          {/* Signature */}
          <div style={{ textAlign: "center", minWidth: "160px" }}>
            {invoice.signature ? (
              <img
                src={invoice.signature}
                alt="signature"
                style={{
                  height: "56px",
                  objectFit: "contain",
                  display: "block",
                  margin: "0 auto 6px",
                }}
              />
            ) : (
              <div style={{ height: "44px" }} />
            )}
            <div style={{ borderTop: `1.5px solid ${theme.border}`, paddingTop: "6px" }}>
              <p style={{ fontSize: "10px", color: "#94a3b8", margin: 0 }}>
                {invoice.from.name || "Authorized Signature"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── FOOTER — always at bottom ───────────────────────── */}
      <div
        style={{
          background: theme.accentLight,
          borderTop: `1px solid ${theme.border}30`,
          padding: "12px 48px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexShrink: 0,
        }}
      >
        <p style={{ fontSize: "10px", color: "#94a3b8", margin: 0 }}>
          Thank you for your business.
        </p>
        <p style={{ fontSize: "10px", color: theme.accent, fontWeight: 700, margin: 0 }}>
          #{invoice.invoiceNumber}
        </p>
      </div>
    </div>
  );
});

InvoicePreview.displayName = "InvoicePreview";
export default InvoicePreview;