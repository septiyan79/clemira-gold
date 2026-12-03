"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";

interface Props {
  transactionId: string;
  invoiceNo: string | null;
  status: string;
  receiptNo: string | null;
}

export default function ConfirmPaymentCell({
  transactionId,
  invoiceNo,
  status,
  receiptNo,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmedReceiptNo, setConfirmedReceiptNo] = useState<string | null>(null);

  const activeReceiptNo = confirmedReceiptNo ?? (status === "paid" ? receiptNo : null);

  if (activeReceiptNo) {
    return (
      <a
        href={`/admin/invoices/receipts/${transactionId}`}
        style={{
          display: "block",
          marginTop: 4,
          color: "#4CAF50",
          fontSize: 11,
          fontFamily: "monospace",
          textDecoration: "none",
        }}
      >
        {activeReceiptNo}
      </a>
    );
  }

  if (status === "paid") {
    return null;
  }

  async function handleConfirm() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/sales/transactions/${transactionId}`, {
        method: "PATCH",
      });

      if (res.status === 409) {
        setOpen(false);
        router.refresh();
        return;
      }

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? "Gagal konfirmasi pembayaran. Silakan coba lagi.");
        return;
      }

      if (data?.receiptNo) {
        setConfirmedReceiptNo(data.receiptNo);
      }
      setOpen(false);
      router.refresh();
    } catch {
      setError("Terjadi kesalahan jaringan. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  const labelRef = invoiceNo ?? transactionId.slice(-8);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError("");
          setOpen(true);
        }}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 4,
          marginTop: 6,
          padding: "3px 8px",
          borderRadius: 5,
          fontSize: 11,
          fontWeight: 500,
          fontFamily: "inherit",
          cursor: "pointer",
          background: "rgba(76,175,80,.12)",
          border: "1px solid rgba(76,175,80,.3)",
          color: "#81C784",
          transition: "all .15s",
        }}
      >
        ✓ Konfirmasi
      </button>

      {open && typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={() => !loading && setOpen(false)}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0,0,0,.75)",
              zIndex: 1000,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 16,
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                background: "#1A1612",
                border: "1px solid rgba(201,168,76,.25)",
                borderRadius: 16,
                padding: 28,
                width: "100%",
                maxWidth: 420,
                boxShadow: "0 16px 48px rgba(0,0,0,.5)",
              }}
            >
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: "50%",
                  background: "rgba(76,175,80,.12)",
                  border: "1px solid rgba(76,175,80,.3)",
                  color: "#4CAF50",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 16,
                  fontWeight: 600,
                  marginBottom: 14,
                }}
              >
                ✓
              </div>

              <h3
                className="fd"
                style={{
                  margin: "0 0 8px",
                  color: "#EDE8DE",
                  fontSize: "1.35rem",
                  fontWeight: 400,
                }}
              >
                Konfirmasi Pembayaran
              </h3>

              <p style={{ margin: "0 0 18px", color: "#9A8E7E", fontSize: 13, lineHeight: 1.6 }}>
                Invoice{" "}
                <strong style={{ color: "#C9A84C", fontFamily: "monospace" }}>
                  {labelRef}
                </strong>{" "}
                akan ditandai sebagai <strong style={{ color: "#4CAF50" }}>Lunas</strong> dan nomor
                kwitansi resmi akan dibuat.
                <br />
                <span style={{ color: "#5A5045", fontSize: 12 }}>
                  Tindakan ini tidak dapat dibatalkan.
                </span>
              </p>

              {error && (
                <div
                  style={{
                    marginBottom: 14,
                    padding: "8px 12px",
                    borderRadius: 8,
                    background: "rgba(239,83,80,.1)",
                    border: "1px solid rgba(239,83,80,.25)",
                    color: "#EF5350",
                    fontSize: 12,
                  }}
                >
                  {error}
                </div>
              )}

              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  disabled={loading}
                  style={{
                    padding: "8px 16px",
                    background: "rgba(255,255,255,.04)",
                    border: "1px solid rgba(255,255,255,.1)",
                    borderRadius: 8,
                    color: "#9A8E7E",
                    fontSize: 13,
                    cursor: loading ? "not-allowed" : "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={loading}
                  style={{
                    padding: "8px 18px",
                    background: "rgba(76,175,80,.18)",
                    border: "1px solid rgba(76,175,80,.45)",
                    borderRadius: 8,
                    color: "#81C784",
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: loading ? "not-allowed" : "pointer",
                    fontFamily: "inherit",
                    opacity: loading ? 0.7 : 1,
                  }}
                >
                  {loading ? "Memproses…" : "Ya, Konfirmasi"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
