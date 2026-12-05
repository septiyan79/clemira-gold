"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { fmt } from "@/components/price/shared";

// ─── Types ───────────────────────────────────────────────────────────────────
type Owner        = { id: string; name: string };
type Counterparty = { id: string; name: string };
type Product      = { id: string; name: string; weightGram: number; brand: string | null; series: string | null };
type AvailUnit    = {
  id: string; serialNumber: string | null; certCode: string | null;
  mintYear: number | null; referencePrice: number | null;
  product: { brand: string | null; weightGram: number; series: string | null };
  owner: { name: string };
};
type PurchUnit = {
  _key: number; productId: string; ownerId: string;
  serialNumber: string; certCode: string; mintYear: string;
  unitPrice: string; swapEventId: string;
};
type SwapEventOption = {
  id: string;
  transactedAt: string | null;
  originalUnit: {
    serialNumber: string | null;
    referencePrice: number | null;
    product: { brand: string | null; weightGram: number; series: string | null };
  };
};

type OrderOwnStockLine = {
  _key: number;
  mode: "own_stock";
  unitId: string;
  search: string;
  sellPrice: string;
};

type OrderConsignmentLine = {
  _key: number;
  mode: "consignment";
  supplierId: string;
  productId: string;
  serialNumber: string;
  certCode: string;
  mintYear: string;
  cogs: string;
  sellPrice: string;
};

type OrderSwapLine = {
  _key: number;
  mode: "swap";
  unitId: string;
  search: string;
  sellPrice: string;
  replacementCost: string;
  supplierId: string;
  recordNow: boolean;
  repSupplierId: string;
  repProductId: string;
  repOwnerId: string;
  repSerialNumber: string;
  repCertCode: string;
  repMintYear: string;
  repUnitPrice: string;
};

type OrderLine = OrderOwnStockLine | OrderConsignmentLine | OrderSwapLine;

// ─── Constants & Factories ────────────────────────────────────────────────────
let _k = 0;
const nextKey = () => ++_k;

const makeUnit = (): PurchUnit => ({
  _key: nextKey(), productId: "", ownerId: "", serialNumber: "", certCode: "",
  mintYear: "", unitPrice: "", swapEventId: "",
});

const makeOwnStockLine = (): OrderOwnStockLine => ({
  _key: nextKey(),
  mode: "own_stock",
  unitId: "",
  search: "",
  sellPrice: "",
});

const makeConsignmentLine = (supplierId = ""): OrderConsignmentLine => ({
  _key: nextKey(),
  mode: "consignment",
  supplierId,
  productId: "",
  serialNumber: "",
  certCode: "",
  mintYear: "",
  cogs: "",
  sellPrice: "",
});

const makeSwapLine = (): OrderSwapLine => ({
  _key: nextKey(),
  mode: "swap",
  unitId: "",
  search: "",
  sellPrice: "",
  replacementCost: "",
  supplierId: "",
  recordNow: false,
  repSupplierId: "",
  repProductId: "",
  repOwnerId: "",
  repSerialNumber: "",
  repCertCode: "",
  repMintYear: "",
  repUnitPrice: "",
});

const TODAY = new Date().toISOString().slice(0, 10);

// ─── Shared Styles ────────────────────────────────────────────────────────────
const S = {
  inp: {
    height: 38, width: "100%", background: "rgba(255,255,255,.04)", color: "#EDE8DE",
    border: "1px solid rgba(255,255,255,.1)", borderRadius: 8, padding: "0 12px",
    fontSize: 13, outline: "none", fontFamily: "var(--font-dm-sans), sans-serif",
    boxSizing: "border-box" as const,
  } as React.CSSProperties,
  lbl: {
    display: "block", fontSize: 11, color: "#5A5045", letterSpacing: "1px",
    textTransform: "uppercase" as const, marginBottom: 5,
  } as React.CSSProperties,
  card: {
    background: "rgba(255,255,255,.02)", border: "1px solid rgba(255,255,255,.06)",
    borderRadius: 12, padding: "20px",
  } as React.CSSProperties,
  row: { display: "grid", gap: 14 } as React.CSSProperties,
};

const MODE_BADGE: Record<OrderLine["mode"], { label: string; color: string; bg: string; border: string }> = {
  own_stock:   { label: "Stok",       color: "#C9A84C", bg: "rgba(201,168,76,.12)",  border: "rgba(201,168,76,.3)"  },
  consignment: { label: "Konsinyasi", color: "#64B5F6", bg: "rgba(100,181,246,.12)", border: "rgba(100,181,246,.3)" },
  swap:        { label: "Swap",       color: "#CE93D8", bg: "rgba(206,147,216,.12)", border: "rgba(206,147,216,.3)" },
};

// ─── Small Components ─────────────────────────────────────────────────────────
function F({ label, addon, tooltip, children }: { label: string; addon?: React.ReactNode; tooltip?: string; children: React.ReactNode }) {
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <label style={{ ...S.lbl, marginBottom: 0 }}>{label}</label>
          {tooltip && (
            <span
              title={tooltip}
              style={{
                display: "inline-flex", alignItems: "center", justifyContent: "center",
                width: 15, height: 15, borderRadius: "50%",
                fontSize: 9, fontWeight: 700, letterSpacing: 0,
                background: "rgba(255,255,255,.08)", color: "#5A5045",
                cursor: "help", flexShrink: 0,
              }}
            >
              ?
            </span>
          )}
        </div>
        {addon}
      </div>
      {children}
    </div>
  );
}

type CPResult = { id: string; name: string; type: string[] };

function QuickAdd({ type, role, onCreated }: {
  type: "counterparty" | "owner";
  role?: "buyer" | "supplier";
  onCreated: (id: string, name: string) => void;
}) {
  const [open,      setOpen]      = useState(false);
  const [saving,    setSaving]    = useState(false);
  const [err,       setErr]       = useState("");

  // Owner-mode state
  const [ownerName, setOwnerName] = useState("");
  const [ownerType, setOwnerType] = useState<"entity" | "personal">("personal");

  // Counterparty combobox state
  const [query,     setQuery]     = useState("");
  const [results,   setResults]   = useState<CPResult[]>([]);
  const [searching, setSearching] = useState(false);

  function reset() {
    setOpen(false); setOwnerName(""); setQuery("");
    setResults([]); setErr(""); setSaving(false);
  }

  // Debounced search
  useEffect(() => {
    if (type !== "counterparty" || !open || !query.trim()) return;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/stock/counterparties?q=${encodeURIComponent(query.trim())}`);
        setResults(await res.json());
      } finally { setSearching(false); }
    }, 300);
    return () => clearTimeout(timer);
  }, [query, open, type]);

  async function handleSelectExisting(cp: CPResult) {
    if (!role || cp.type.includes(role)) {
      onCreated(cp.id, cp.name); reset(); return;
    }
    setSaving(true);
    const res = await fetch(`/api/stock/counterparties/${cp.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addRole: role }),
    });
    setSaving(false);
    if (res.ok) { onCreated(cp.id, cp.name); reset(); }
    else { const d = await res.json(); setErr(d.error ?? "Gagal menambah role"); }
  }

  async function handleCreateNew() {
    const nameVal = type === "counterparty" ? query.trim() : ownerName.trim();
    if (!nameVal) { setErr("Nama wajib diisi"); return; }
    setSaving(true); setErr("");
    const [url, body] = type === "counterparty"
      ? ["/api/stock/counterparties", { name: nameVal, type: [role!] }]
      : ["/api/stock/owners",         { name: nameVal, type: ownerType }];
    const res = await fetch(url, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    setSaving(false);
    if (res.ok) { const d = await res.json(); onCreated(d.id, d.name); reset(); }
    else { const d = await res.json(); setErr(d.error ?? "Gagal menyimpan"); }
  }

  const modalCard: React.CSSProperties = {
    background: "#1E1A14", border: "1px solid rgba(255,255,255,.1)",
    borderRadius: 16, padding: 28, width: "100%", maxWidth: 500,
    maxHeight: "90vh", overflowY: "auto",
  };
  const btnBase: React.CSSProperties = {
    height: 38, padding: "0 20px", fontSize: 14, borderRadius: 8,
    cursor: "pointer", fontFamily: "var(--font-dm-sans), sans-serif",
  };
  const overlay: React.CSSProperties = {
    position: "fixed", inset: 0, background: "rgba(0,0,0,.65)", zIndex: 1000,
    display: "flex", alignItems: "center", justifyContent: "center", padding: 20,
  };

  const modalTitle = type === "owner"
    ? "Tambah Pemilik Baru"
    : `Tambah ${role === "buyer" ? "Pembeli" : role === "supplier" ? "Supplier" : "Counterparty"}`;

  if (!open) return (
    <button type="button" onClick={() => setOpen(true)}
      style={{ fontSize: 13, color: "var(--gold)", background: "none", border: "none", cursor: "pointer", padding: 0, fontFamily: "var(--font-dm-sans), sans-serif" }}>
      + Baru
    </button>
  );

  // ── Owner mode modal ──
  if (type === "owner") return (
    <div style={overlay} onMouseDown={e => { if (e.target === e.currentTarget) reset(); }}>
      <div style={modalCard}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <h3 className="fd" style={{ margin: 0, fontSize: "1.15rem", fontWeight: 400, color: "var(--text)" }}>
            {modalTitle}
          </h3>
          <button type="button" onClick={reset}
            style={{ background: "none", border: "none", color: "#5A5045", fontSize: 24, cursor: "pointer", lineHeight: 1, padding: 0 }}>
            ×
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <label style={S.lbl}>Nama *</label>
            <input autoFocus placeholder="Nama pemilik" value={ownerName} onChange={e => setOwnerName(e.target.value)}
              style={S.inp} onKeyDown={e => e.key === "Enter" && (e.preventDefault(), handleCreateNew())} />
          </div>
          <div>
            <label style={S.lbl}>Tipe</label>
            <select value={ownerType} onChange={e => setOwnerType(e.target.value as "entity" | "personal")}
              style={{ ...S.inp, cursor: "pointer" }}>
              <option value="personal" style={{ background: "#1A1612", color: "#EDE8DE" }}>Personal</option>
              <option value="entity" style={{ background: "#1A1612", color: "#EDE8DE" }}>Entitas / Toko</option>
            </select>
          </div>
        </div>

        {err && (
          <div style={{ marginTop: 16, fontSize: 13, color: "#EF5350", background: "rgba(239,83,80,.08)", border: "1px solid rgba(239,83,80,.2)", borderRadius: 6, padding: "10px 14px" }}>
            {err}
          </div>
        )}

        <div style={{ display: "flex", gap: 10, marginTop: 24 }}>
          <button type="button" onClick={handleCreateNew} disabled={saving}
            style={{ ...btnBase, border: "1px solid rgba(201,168,76,.4)", background: "rgba(201,168,76,.12)", color: "var(--gold)", opacity: saving ? 0.6 : 1 }}>
            {saving ? "Menyimpan…" : "Simpan"}
          </button>
          <button type="button" onClick={reset}
            style={{ ...btnBase, border: "1px solid rgba(255,255,255,.1)", background: "transparent", color: "#7A6E5F" }}>
            Batal
          </button>
        </div>
      </div>
    </div>
  );

  // ── Counterparty combobox modal ──
  const roleBg  = (r: string) => r === "buyer" ? "rgba(201,168,76,.12)" : "rgba(100,181,246,.12)";
  const roleClr = (r: string) => r === "buyer" ? "#C9A84C" : "#64B5F6";

  return (
    <div style={overlay} onMouseDown={e => { if (e.target === e.currentTarget) reset(); }}>
      <div style={modalCard}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <h3 className="fd" style={{ margin: 0, fontSize: "1.15rem", fontWeight: 400, color: "var(--text)" }}>
            {modalTitle}
          </h3>
          <button type="button" onClick={reset}
            style={{ background: "none", border: "none", color: "#5A5045", fontSize: 24, cursor: "pointer", lineHeight: 1, padding: 0 }}>
            ×
          </button>
        </div>

        <div>
          <label style={S.lbl}>Cari atau ketik nama baru</label>
          <input
            autoFocus
            placeholder={`Nama ${role === "buyer" ? "pembeli" : "supplier"}…`}
            value={query}
            onChange={e => {
              const v = e.target.value;
              setQuery(v);
              if (!v.trim()) setResults([]);
            }}
            onKeyDown={e => e.key === "Escape" && reset()}
            style={S.inp}
          />
        </div>

        {query.trim() && (
          <div style={{
            marginTop: 10,
            border: "1px solid rgba(255,255,255,.08)", borderRadius: 10, overflow: "hidden",
          }}>
            {searching && (
              <div style={{ padding: "16px", fontSize: 14, color: "#5A5045" }}>Mencari…</div>
            )}

            {!searching && results.map((cp, i) => {
              const hasRole = !role || cp.type.includes(role);
              return (
                <div key={cp.id}
                  onMouseDown={e => { e.preventDefault(); if (!saving) handleSelectExisting(cp); }}
                  style={{
                    padding: "14px 16px", cursor: saving ? "default" : "pointer",
                    borderBottom: i < results.length - 1 ? "1px solid rgba(255,255,255,.06)" : undefined,
                    display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16,
                    background: "rgba(255,255,255,.02)",
                    transition: "background .12s",
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,.05)")}
                  onMouseLeave={e => (e.currentTarget.style.background = "rgba(255,255,255,.02)")}
                >
                  <div>
                    <div style={{ fontSize: 15, color: "#EDE8DE", marginBottom: 6 }}>{cp.name}</div>
                    <div style={{ display: "flex", gap: 6 }}>
                      {cp.type.map(r => (
                        <span key={r} style={{
                          fontSize: 12, padding: "2px 10px", borderRadius: 4,
                          background: roleBg(r), color: roleClr(r), fontWeight: 500,
                        }}>
                          {r === "buyer" ? "Buyer" : "Supplier"}
                        </span>
                      ))}
                    </div>
                  </div>
                  <span style={{
                    fontSize: 13, whiteSpace: "nowrap", padding: "6px 14px", borderRadius: 6, fontWeight: 500,
                    color:      hasRole ? "#4CAF50"            : "var(--gold)",
                    background: hasRole ? "rgba(76,175,80,.1)" : "rgba(201,168,76,.1)",
                    border:     `1px solid ${hasRole ? "rgba(76,175,80,.3)" : "rgba(201,168,76,.3)"}`,
                  }}>
                    {hasRole ? "Pilih" : `+ tambah role ${role}`}
                  </span>
                </div>
              );
            })}

            {!searching && results.length === 0 && (
              <div style={{ padding: "16px", fontSize: 14, color: "#5A5045" }}>
                Tidak ditemukan di database
              </div>
            )}

            <div
              onMouseDown={e => { e.preventDefault(); if (!saving) handleCreateNew(); }}
              style={{
                padding: "14px 16px", cursor: saving ? "default" : "pointer",
                borderTop: "1px solid rgba(201,168,76,.15)",
                background: "rgba(201,168,76,.04)",
                display: "flex", alignItems: "center", gap: 10,
                opacity: saving ? 0.6 : 1,
                transition: "background .12s",
              }}
              onMouseEnter={e => (e.currentTarget.style.background = "rgba(201,168,76,.09)")}
              onMouseLeave={e => (e.currentTarget.style.background = "rgba(201,168,76,.04)")}
            >
              <span style={{ color: "var(--gold)", fontSize: 18, lineHeight: 1 }}>+</span>
              <div>
                <span style={{ fontSize: 14, color: "#EDE8DE" }}>Buat baru </span>
                <b style={{ fontSize: 14, color: "var(--gold)" }}>&ldquo;{query.trim()}&rdquo;</b>
                {role && <span style={{ fontSize: 13, color: "#7A6E5F" }}> sebagai {role}</span>}
              </div>
            </div>
          </div>
        )}

        {!query.trim() && (
          <p style={{ marginTop: 12, fontSize: 13, color: "#3A342A" }}>
            Ketik nama untuk mencari yang sudah ada atau membuat baru
          </p>
        )}

        {err && (
          <div style={{ marginTop: 14, fontSize: 13, color: "#EF5350", background: "rgba(239,83,80,.08)", border: "1px solid rgba(239,83,80,.2)", borderRadius: 6, padding: "10px 14px" }}>
            {err}
          </div>
        )}

        <div style={{ marginTop: 20 }}>
          <button type="button" onClick={reset}
            style={{ ...btnBase, border: "1px solid rgba(255,255,255,.12)", background: "transparent", color: "#7A6E5F" }}>
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── QuickAddProduct ─────────────────────────────────────────────────────────
function QuickAddProduct({ onCreated }: {
  onCreated: (p: Product) => void;
}) {
  const [open,    setOpen]    = useState(false);
  const [saving,  setSaving]  = useState(false);
  const [err,     setErr]     = useState("");

  const [cSku,    setCsku]    = useState("");
  const [cName,   setCname]   = useState("");
  const [cBrand,  setCbrand]  = useState("");
  const [cGram,   setCgram]   = useState("");
  const [cPurity, setCpurity] = useState("999.9");
  const [cSeries, setCseries] = useState("");

  function reset() {
    setOpen(false); setErr(""); setSaving(false);
    setCsku(""); setCname(""); setCbrand(""); setCgram(""); setCpurity("999.9"); setCseries("");
  }

  async function handleCreate() {
    if (!cSku || !cName) { setErr("SKU dan nama wajib diisi"); return; }
    const wg = parseFloat(cGram);
    if (isNaN(wg) || wg <= 0) { setErr("Gramasi harus berupa angka positif"); return; }
    setSaving(true); setErr("");
    const res = await fetch("/api/stock/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sku:        cSku.trim(),
        name:       cName.trim(),
        brand:      cBrand.trim()  || null,
        weightGram: wg,
        purity:     cPurity.trim() || "999.9",
        series:     cSeries.trim() || null,
      }),
    });
    setSaving(false);
    if (res.ok) {
      const p = await res.json();
      onCreated(p);
      reset();
    } else {
      const j = await res.json();
      setErr(j.error ?? "Gagal menyimpan produk");
    }
  }

  const overlay: React.CSSProperties = {
    position: "fixed", inset: 0, background: "rgba(0,0,0,.65)", zIndex: 1000,
    display: "flex", alignItems: "center", justifyContent: "center", padding: 20,
  };
  const modalCard: React.CSSProperties = {
    background: "#1E1A14", border: "1px solid rgba(255,255,255,.1)",
    borderRadius: 16, padding: 28, width: "100%", maxWidth: 500,
    maxHeight: "90vh", overflowY: "auto",
  };
  const btnBase: React.CSSProperties = {
    height: 38, padding: "0 20px", fontSize: 14, borderRadius: 8,
    cursor: "pointer", fontFamily: "var(--font-dm-sans), sans-serif",
  };
  const miniInp: React.CSSProperties = {
    ...S.inp, height: 36, fontSize: 13,
  };

  if (!open) return (
    <button type="button" onClick={() => setOpen(true)}
      style={{ fontSize: 13, color: "var(--gold)", background: "none", border: "none", cursor: "pointer", padding: 0, fontFamily: "var(--font-dm-sans), sans-serif" }}>
      + Baru
    </button>
  );

  return (
    <div style={overlay} onMouseDown={e => { if (e.target === e.currentTarget) reset(); }}>
      <div style={modalCard}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <h3 className="fd" style={{ margin: 0, fontSize: "1.15rem", fontWeight: 400, color: "var(--text)" }}>
            Produk Baru
          </h3>
          <button type="button" onClick={reset}
            style={{ background: "none", border: "none", color: "#5A5045", fontSize: 24, cursor: "pointer", lineHeight: 1, padding: 0 }}>
            ×
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 12 }}>
            <div>
              <label style={S.lbl}>SKU *</label>
              <input autoFocus value={cSku} onChange={e => setCsku(e.target.value)} placeholder="LM-ANTAM-1GR" style={miniInp} />
            </div>
            <div>
              <label style={S.lbl}>Nama *</label>
              <input value={cName} onChange={e => setCname(e.target.value)} placeholder="LM Antam 1gr Regular" style={miniInp} />
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
            <div>
              <label style={S.lbl}>Brand</label>
              <input value={cBrand} onChange={e => setCbrand(e.target.value)} placeholder="antam" list="qap-brand" style={miniInp} />
              <datalist id="qap-brand"><option value="antam"/><option value="ubs"/><option value="galeri24"/></datalist>
            </div>
            <div>
              <label style={S.lbl}>Gramasi (gr) *</label>
              <input type="number" step="0.001" min="0.001" value={cGram} onChange={e => setCgram(e.target.value)} placeholder="1" list="qap-gram" style={miniInp} />
              <datalist id="qap-gram">
                {[0.5,1,2,3,5,10,25,50,100].map(g => <option key={g} value={g}/>)}
              </datalist>
            </div>
            <div>
              <label style={S.lbl}>Purity</label>
              <input value={cPurity} onChange={e => setCpurity(e.target.value)} placeholder="999.9" style={miniInp} />
            </div>
          </div>
          <div>
            <label style={S.lbl}>Series</label>
            <input value={cSeries} onChange={e => setCseries(e.target.value)} placeholder="regular" list="qap-series" style={miniInp} />
            <datalist id="qap-series"><option value="regular"/><option value="gift"/><option value="batik"/></datalist>
          </div>

          {err && (
            <div style={{ fontSize: 13, color: "#EF5350", background: "rgba(239,83,80,.08)", border: "1px solid rgba(239,83,80,.2)", borderRadius: 6, padding: "10px 14px" }}>
              {err}
            </div>
          )}

          <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
            <button type="button" onClick={handleCreate} disabled={saving}
              style={{ ...btnBase, border: "1px solid rgba(201,168,76,.4)", background: "rgba(201,168,76,.12)", color: "var(--gold)", opacity: saving ? 0.6 : 1 }}>
              {saving ? "Menyimpan…" : "Simpan Produk"}
            </button>
            <button type="button" onClick={reset}
              style={{ ...btnBase, border: "1px solid rgba(255,255,255,.1)", background: "transparent", color: "#7A6E5F" }}>
              Batal
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Inp({ value, onChange, placeholder, type = "text" }: {
  value: string; onChange: (v: string) => void; placeholder?: string; type?: string;
}) {
  return <input type={type} value={value} onChange={e => onChange(e.target.value)}
    placeholder={placeholder} style={S.inp} />;
}

function Sel({ value, onChange, children }: {
  value: string; onChange: (v: string) => void; children: React.ReactNode;
}) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)}
      style={{ ...S.inp, cursor: "pointer" }}>
      {children}
    </select>
  );
}

function TA({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <textarea value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      rows={2}
      style={{ ...S.inp, height: "auto", padding: "8px 12px", resize: "vertical" as const }} />
  );
}

function Grid({ cols, children }: { cols: number; children: React.ReactNode }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 14 }}>
      {children}
    </div>
  );
}

function ErrMsg({ msg }: { msg: string }) {
  if (!msg) return null;
  return (
    <div style={{ background: "rgba(239,83,80,.08)", border: "1px solid rgba(239,83,80,.2)", borderRadius: 8, padding: "10px 14px", fontSize: 13, color: "#EF5350" }}>
      {msg}
    </div>
  );
}

function SaveBtn({ loading, disabled = false, label = "Simpan Transaksi" }: { loading: boolean; disabled?: boolean; label?: string }) {
  const isDisabled = loading || disabled;
  return (
    <button type="submit" disabled={isDisabled} style={{
      height: 42, padding: "0 32px", borderRadius: 8, fontSize: 14, cursor: isDisabled ? "not-allowed" : "pointer",
      border: "1px solid rgba(201,168,76,.4)", background: "rgba(201,168,76,.12)",
      color: "var(--gold)", fontFamily: "var(--font-dm-sans), sans-serif",
      opacity: loading ? 0.6 : disabled ? 0.35 : 1, transition: "all .2s",
    }}>
      {loading ? "Menyimpan…" : label}
    </button>
  );
}

function MarginPreview({ sell, cogs }: { sell: string; cogs: string }) {
  const s = parseFloat(sell) || 0;
  const c = parseFloat(cogs) || 0;
  if (!s && !c) return null;
  const m = s - c;
  return (
    <div style={{ fontSize: 12, color: "#5A5045", display: "flex", gap: 20, padding: "6px 0 0" }}>
      <span>COGS: <b style={{ color: "#9A8E7E" }}>{fmt(c)}</b></span>
      <span>Margin: <b style={{ color: m >= 0 ? "#4CAF50" : "#EF5350" }}>{fmt(m)}</b></span>
    </div>
  );
}

type ReplaceInfo = {
  swapId: string;
  productId: string; productLabel: string;
  ownerId: string;   ownerName: string;
  serialNumber: string;
};

/** Shared autocomplete unit picker for both Stok and Swap cards; hides units already chosen in other cards. */
function StockUnitCombobox({
  label,
  unitId,
  search,
  avail,
  usedUnitIds,
  unitLabel,
  onSelect,
  onClear,
  onSearchChange,
}: {
  label: string;
  unitId: string;
  search: string;
  avail: AvailUnit[];
  usedUnitIds: Set<string>;
  unitLabel: (u: AvailUnit) => string;
  onSelect: (id: string) => void;
  onClear: () => void;
  onSearchChange: (val: string) => void;
}) {
  const selected = avail.find(u => u.id === unitId);
  const candidates = avail.filter(u => {
    if (u.id !== unitId && usedUnitIds.has(u.id)) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      u.serialNumber?.toLowerCase().includes(q) ||
      u.product.brand?.toLowerCase().includes(q) ||
      u.certCode?.toLowerCase().includes(q) ||
      String(u.product.weightGram).includes(q) ||
      u.owner?.name.toLowerCase().includes(q)
    );
  });

  return (
    <>
      <F label={label}>
        {unitId ? (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ ...S.inp, flex: 1, display: "flex", alignItems: "center", color: "var(--gold)" }}>
              {selected ? unitLabel(selected) : unitId}
            </div>
            <button
              type="button"
              onClick={onClear}
              style={{ flexShrink: 0, background: "none", border: "none", color: "#5A5045", cursor: "pointer", fontSize: 20, lineHeight: 1, padding: "0 4px" }}
            >
              ×
            </button>
          </div>
        ) : (
          <div style={{ position: "relative" }}>
            <input
              autoComplete="off"
              value={search}
              onChange={e => onSearchChange(e.target.value)}
              placeholder="Ketik nomor serial, brand, gramasi, pemilik…"
              style={S.inp}
            />
            {search.trim() && (
              <div style={{
                position: "absolute", top: "calc(100% + 4px)", left: 0, right: 0, zIndex: 10,
                background: "#1E1A14", border: "1px solid rgba(255,255,255,.1)",
                borderRadius: 8, overflow: "hidden", maxHeight: 220, overflowY: "auto",
              }}>
                {candidates.length === 0 ? (
                  <div style={{ padding: "12px 14px", fontSize: 13, color: "#5A5045" }}>
                    Tidak ditemukan / unit sudah dipilih di card lain
                  </div>
                ) : candidates.map((u, i) => (
                  <div
                    key={u.id}
                    onMouseDown={e => {
                      e.preventDefault();
                      onSelect(u.id);
                    }}
                    style={{
                      padding: "10px 14px", cursor: "pointer", fontSize: 13,
                      borderBottom: i < candidates.length - 1 ? "1px solid rgba(255,255,255,.05)" : undefined,
                      background: "rgba(255,255,255,.02)",
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,.07)")}
                    onMouseLeave={e => (e.currentTarget.style.background = "rgba(255,255,255,.02)")}
                  >
                    <div style={{ color: "#EDE8DE" }}>{unitLabel(u)}</div>
                    {u.referencePrice != null && (
                      <div style={{ fontSize: 11, color: "#5A5045", marginTop: 2 }}>Ref: {fmt(u.referencePrice)}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </F>

      {selected && (
        <div style={{ background: "rgba(201,168,76,.06)", border: "1px solid rgba(201,168,76,.15)", borderRadius: 8, padding: "8px 14px", fontSize: 12, display: "flex", gap: 16, flexWrap: "wrap" }}>
          <span style={{ color: "#5A5045" }}>Ref Price: <b style={{ color: "var(--gold)" }}>{fmt(selected.referencePrice ?? 0)}</b></span>
          {selected.serialNumber && <span style={{ color: "#5A5045" }}>S/N: <b style={{ color: "#9A8E7E" }}>{selected.serialNumber}</b></span>}
          {selected.certCode     && <span style={{ color: "#5A5045" }}>Cert: <b style={{ color: "#9A8E7E" }}>{selected.certCode}</b></span>}
          {selected.mintYear     && <span style={{ color: "#5A5045" }}>Tahun: <b style={{ color: "#9A8E7E" }}>{selected.mintYear}</b></span>}
          <span style={{ color: "#5A5045" }}>Pemilik: <b style={{ color: "#9A8E7E" }}>{selected.owner.name}</b></span>
        </div>
      )}
    </>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function TransactionForm() {
  const router = useRouter();
  const params = useSearchParams();

  const rawTab = params.get("tab") ?? "beli";
  const activeTab: "beli" | "order" = rawTab === "beli" ? "beli" : "order";

  const [replaceInfo] = useState<ReplaceInfo | null>(() => {
    const swapId = params.get("replaceSwapId");
    const productId = params.get("productId");
    const ownerId = params.get("ownerId");
    if (!swapId || !productId || !ownerId) return null;
    return {
      swapId,
      productId,
      productLabel: params.get("productLabel") ?? "",
      ownerId,
      ownerName: params.get("ownerName") ?? "",
      serialNumber: params.get("serialNumber") ?? "",
    };
  });

  const [owners,      setOwners]      = useState<Owner[]>([]);
  const [suppliers,   setSuppliers]   = useState<Counterparty[]>([]);
  const [buyers,      setBuyers]      = useState<Counterparty[]>([]);
  const [products,    setProducts]    = useState<Product[]>([]);
  const [avail,       setAvail]       = useState<AvailUnit[]>([]);
  const [openSwaps,   setOpenSwaps]   = useState<SwapEventOption[]>([]);

  useEffect(() => {
    Promise.all([
      fetch("/api/stock/owners").then(r => r.json()),
      fetch("/api/stock/counterparties?role=supplier").then(r => r.json()),
      fetch("/api/stock/counterparties?role=buyer").then(r => r.json()),
      fetch("/api/stock/products").then(r => r.json()),
      fetch("/api/stock/units?status=available").then(r => r.json()),
      fetch("/api/stock/swap-events?open=true").then(r => r.json()),
    ]).then(([o, s, b, p, u, sw]) => {
      setOwners(o); setSuppliers(s); setBuyers(b); setProducts(p); setAvail(u); setOpenSwaps(sw);
    });
  }, []);

  // ── Beli Stok ──────────────────────────────────────────────────────────────
  const [bSupplier, setBSupplier] = useState(() => params.get("supplierId") ?? "");
  const [bDate,     setBDate]     = useState(TODAY);
  const [bNotes,    setBNotes]    = useState("");
  const [bUnits,    setBUnits]    = useState<PurchUnit[]>(() => {
    const swapId = params.get("replaceSwapId");
    const productId = params.get("productId");
    const ownerId = params.get("ownerId");
    const unitPrice = params.get("unitPrice") ?? "";
    if (swapId && productId && ownerId) {
      return [{ ...makeUnit(), productId, ownerId, swapEventId: swapId, unitPrice }];
    }
    return [makeUnit()];
  });
  const [bLoading,  setBLoading]  = useState(false);
  const [bError,    setBError]    = useState("");

  function updateUnit(key: number, patch: Partial<PurchUnit>) {
    setBUnits(u => u.map(x => x._key === key ? { ...x, ...patch } : x));
  }

  function duplicateBeliUnit(source: PurchUnit) {
    const clone: PurchUnit = {
      ...source,
      _key: nextKey(),
      serialNumber: "",
      certCode: "",
      swapEventId: "",
    };
    setBUnits(prev => {
      const idx = prev.findIndex(x => x._key === source._key);
      if (idx === -1) return [...prev, clone];
      const next = [...prev];
      next.splice(idx + 1, 0, clone);
      return next;
    });
  }

  async function submitBeli(e: { preventDefault(): void }) {
    e.preventDefault();
    setBError("");
    if (!bSupplier) { setBError("Supplier wajib dipilih"); return; }
    if (bUnits.some(u => !u.productId || !u.ownerId || !u.unitPrice)) {
      setBError("Lengkapi produk, pemilik, dan harga beli semua unit"); return;
    }
    if (bUnits.some(u => !u.serialNumber.trim())) {
      setBError("Nomor serial semua unit wajib diisi"); return;
    }
    setBLoading(true);
    const totalAmount = bUnits.reduce((s, u) => s + (parseFloat(u.unitPrice) || 0), 0);
    const res = await fetch("/api/stock/purchase-orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        supplierId: bSupplier,
        purchasedAt: bDate,
        notes: bNotes || undefined,
        totalAmount,
        units: bUnits.map(u => ({
          productId:    u.productId,
          ownerId:      u.ownerId,
          serialNumber: u.serialNumber  || undefined,
          certCode:     u.certCode      || undefined,
          mintYear:     u.mintYear      ? parseInt(u.mintYear) : undefined,
          unitPrice:    parseFloat(u.unitPrice),
          swapEventId:  u.swapEventId   || undefined,
        })),
      }),
    });
    setBLoading(false);
    if (res.ok) { router.refresh(); router.push("/admin/stock/units"); return; }
    const j = await res.json();
    setBError(j.error ?? "Gagal menyimpan");
  }

  // ── Unified Sales Order (Stok + Konsinyasi + Swap) ─────────────────────────
  const [oBuyer,       setOBuyer]       = useState("");
  const [oDate,        setODate]        = useState(TODAY);
  const [oNotes,       setONotes]       = useState("");
  const [oLines,       setOLines]       = useState<OrderLine[]>([]);
  const [oLoading,     setOLoading]     = useState(false);
  const [oError,       setOError]       = useState("");
  const [oPartialWarn, setOPartialWarn] = useState("");

  // Unit IDs already reserved inside this order (either own_stock or swap)
  const usedUnitIds = new Set(
    oLines
      .filter((l): l is OrderOwnStockLine | OrderSwapLine => l.mode === "own_stock" || l.mode === "swap")
      .map(l => l.unitId)
      .filter(Boolean)
  );

  function addOwnStockLine() {
    setOLines(prev => [...prev, makeOwnStockLine()]);
  }

  function addConsignmentLine() {
    setOLines(prev => {
      const lastCons = [...prev].reverse().find((l): l is OrderConsignmentLine => l.mode === "consignment");
      return [...prev, makeConsignmentLine(lastCons?.supplierId ?? "")];
    });
  }

  function addSwapLine() {
    setOLines(prev => [...prev, makeSwapLine()]);
  }

  function duplicateConsignmentLine(source: OrderConsignmentLine) {
    const clone: OrderConsignmentLine = {
      ...source,
      _key: nextKey(),
      serialNumber: "",
      certCode: "",
    };
    setOLines(prev => {
      const idx = prev.findIndex(x => x._key === source._key);
      if (idx === -1) return [...prev, clone];
      const next = [...prev];
      next.splice(idx + 1, 0, clone);
      return next;
    });
  }

  function removeOrderLine(key: number) {
    setOLines(prev => prev.filter(l => l._key !== key));
  }

  function updateOrderLine<T extends OrderLine>(key: number, patch: Partial<T>) {
    const nextUnitId = (patch as Partial<OrderOwnStockLine | OrderSwapLine>).unitId;
    setOLines(prev => {
      if (nextUnitId) {
        const alreadyUsed = prev.some(
          l => l._key !== key && (l.mode === "own_stock" || l.mode === "swap") && l.unitId === nextUnitId
        );
        if (alreadyUsed) return prev;
      }
      return prev.map(l => (l._key === key ? { ...l, ...patch } : l));
    });
  }

  async function submitOrder(e: { preventDefault(): void }) {
    e.preventDefault();
    setOError("");
    setOPartialWarn("");

    if (oLines.length === 0) {
      setOError("Tambahkan minimal satu item (Stok, Konsinyasi, atau Swap) ke dalam order.");
      return;
    }

    const seenUnitIds = new Set<string>();
    for (let i = 0; i < oLines.length; i++) {
      const line = oLines[i];
      const num = i + 1;

      if (line.mode === "own_stock") {
        if (!line.unitId) { setOError(`Item #${num} (Stok): pilih unit`); return; }
        if (seenUnitIds.has(line.unitId)) { setOError(`Item #${num}: unit stok dipilih lebih dari sekali`); return; }
        seenUnitIds.add(line.unitId);
        const sp = parseFloat(line.sellPrice);
        if (!sp || sp <= 0) { setOError(`Item #${num} (Stok): harga jual wajib lebih dari 0`); return; }
      }

      if (line.mode === "consignment") {
        if (!line.supplierId) { setOError(`Item #${num} (Konsinyasi): supplier wajib dipilih`); return; }
        if (!line.productId)  { setOError(`Item #${num} (Konsinyasi): produk wajib dipilih`); return; }
        if (!line.serialNumber.trim()) { setOError(`Item #${num} (Konsinyasi): nomor serial wajib diisi`); return; }
        if (!line.certCode.trim())     { setOError(`Item #${num} (Konsinyasi): cert code wajib diisi`); return; }
        const cogs = parseFloat(line.cogs);
        const sp   = parseFloat(line.sellPrice);
        if (!cogs || cogs <= 0) { setOError(`Item #${num} (Konsinyasi): harga beli supplier wajib lebih dari 0`); return; }
        if (!sp   || sp   <= 0) { setOError(`Item #${num} (Konsinyasi): harga jual wajib lebih dari 0`); return; }
      }

      if (line.mode === "swap") {
        if (!line.unitId) { setOError(`Item #${num} (Swap): pilih unit yang di-swap`); return; }
        if (seenUnitIds.has(line.unitId)) { setOError(`Item #${num}: unit dipilih lebih dari sekali`); return; }
        seenUnitIds.add(line.unitId);
        const sp = parseFloat(line.sellPrice);
        const rc = parseFloat(line.replacementCost);
        if (!sp || sp <= 0) { setOError(`Item #${num} (Swap): harga jual wajib lebih dari 0`); return; }
        if (!rc || rc <= 0) { setOError(`Item #${num} (Swap): estimasi biaya pengganti wajib lebih dari 0`); return; }

        if (line.recordNow) {
          if (!line.repSupplierId)        { setOError(`Item #${num} (Pengganti Swap): supplier pengganti wajib dipilih`); return; }
          if (!line.repProductId)         { setOError(`Item #${num} (Pengganti Swap): produk pengganti wajib dipilih`); return; }
          if (!line.repOwnerId)           { setOError(`Item #${num} (Pengganti Swap): pemilik unit pengganti wajib dipilih`); return; }
          if (!line.repSerialNumber.trim()) { setOError(`Item #${num} (Pengganti Swap): nomor serial unit pengganti wajib diisi`); return; }
          const rp = parseFloat(line.repUnitPrice);
          if (!rp || rp <= 0) { setOError(`Item #${num} (Pengganti Swap): harga beli unit pengganti wajib lebih dari 0`); return; }
        }
      }
    }

    setOLoading(true);

    const payloadLines = oLines.map((line) => {
      if (line.mode === "own_stock") {
        return {
          fulfillmentMode: "own_stock" as const,
          stockUnitId: line.unitId,
          sellPrice: parseFloat(line.sellPrice),
        };
      }
      if (line.mode === "consignment") {
        return {
          fulfillmentMode: "consignment" as const,
          sellPrice: parseFloat(line.sellPrice),
          consignment: {
            supplierId: line.supplierId,
            productId: line.productId || undefined,
            serialNumber: line.serialNumber.trim() || undefined,
            certCode: line.certCode.trim() || undefined,
            mintYear: line.mintYear ? parseInt(line.mintYear) : undefined,
            supplierPurchasePrice: parseFloat(line.cogs),
          },
        };
      }
      return {
        fulfillmentMode: "swap" as const,
        stockUnitId: line.unitId,
        sellPrice: parseFloat(line.sellPrice),
        swap: {
          supplierId: line.supplierId || undefined,
          replacementCost: parseFloat(line.replacementCost),
        },
      };
    });

    const txRes = await fetch("/api/sales/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        buyerId: oBuyer || undefined,
        transactedAt: oDate,
        notes: oNotes || undefined,
        lines: payloadLines,
      }),
    });

    if (!txRes.ok) {
      setOLoading(false);
      const j = await txRes.json().catch(() => ({}));
      setOError(j.error ?? "Gagal menyimpan transaksi");
      return;
    }

    // Handle optional immediate replacement POs for swap lines
    const swapRecordNowLines = oLines.filter(
      (l): l is OrderSwapLine => l.mode === "swap" && l.recordNow
    );

    if (swapRecordNowLines.length > 0) {
      try {
        const evRes = await fetch("/api/stock/swap-events?open=true");
        const openEvents: { id: string; originalUnitId: string }[] = await evRes.json();

        // Group replacement units by supplierId
        const bySupplier = new Map<string, {
          productId: string;
          ownerId: string;
          serialNumber?: string;
          certCode?: string;
          mintYear?: number;
          unitPrice: number;
          swapEventId: string;
        }[]>();

        for (const sw of swapRecordNowLines) {
          const ev = openEvents.find(e => e.originalUnitId === sw.unitId);
          if (!ev) {
            setOLoading(false);
            setOPartialWarn("Transaksi penjualan tersimpan, namun sebagian event swap tidak ditemukan. Silakan catat unit pengganti dari menu Outstanding Swaps.");
            router.refresh();
            return;
          }
          const list = bySupplier.get(sw.repSupplierId) ?? [];
          list.push({
            productId: sw.repProductId,
            ownerId: sw.repOwnerId,
            serialNumber: sw.repSerialNumber.trim() || undefined,
            certCode: sw.repCertCode.trim() || undefined,
            mintYear: sw.repMintYear ? parseInt(sw.repMintYear) : undefined,
            unitPrice: parseFloat(sw.repUnitPrice),
            swapEventId: ev.id,
          });
          bySupplier.set(sw.repSupplierId, list);
        }

        for (const [supplierId, units] of bySupplier.entries()) {
          const totalAmount = units.reduce((s, u) => s + u.unitPrice, 0);
          const poRes = await fetch("/api/stock/purchase-orders", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              supplierId,
              purchasedAt: oDate,
              totalAmount,
              units,
            }),
          });
          if (!poRes.ok) {
            const j = await poRes.json().catch(() => ({}));
            setOLoading(false);
            setOPartialWarn(`Penjualan tersimpan, tetapi gagal mencatat unit pengganti swap: ${j.error ?? "error"}. Catat lewat menu Outstanding Swaps.`);
            router.refresh();
            return;
          }
        }
      } catch {
        setOLoading(false);
        setOPartialWarn("Penjualan tersimpan, namun gagal mencatat unit pengganti swap. Catat lewat menu Outstanding Swaps.");
        router.refresh();
        return;
      }
    }

    setOLoading(false);
    router.refresh();
    router.push("/admin/sales");
  }

  // Compute order totals
  const orderTotals = oLines.reduce(
    (acc, line) => {
      const sell = parseFloat(line.sellPrice) || 0;
      let cogs = 0;
      if (line.mode === "own_stock") {
        const u = avail.find(x => x.id === line.unitId);
        cogs = u?.referencePrice ?? 0;
      } else if (line.mode === "consignment") {
        cogs = parseFloat(line.cogs) || 0;
      } else {
        cogs = parseFloat(line.replacementCost) || 0;
      }
      acc.sell += sell;
      acc.cogs += cogs;
      acc.counts[line.mode] += 1;
      return acc;
    },
    { sell: 0, cogs: 0, counts: { own_stock: 0, consignment: 0, swap: 0 } }
  );
  const orderMargin = orderTotals.sell - orderTotals.cogs;

  // ── Helpers ────────────────────────────────────────────────────────────────
  const tabStyle = (active: boolean): React.CSSProperties => ({
    padding: "8px 22px", borderRadius: 8, fontSize: 13, cursor: "pointer",
    fontFamily: "var(--font-dm-sans), sans-serif", transition: "all .2s",
    border: active ? "1px solid rgba(201,168,76,.45)" : "1px solid rgba(255,255,255,.08)",
    background: active ? "rgba(201,168,76,.14)" : "transparent",
    color: active ? "var(--gold)" : "#5A5045",
    fontWeight: active ? 600 : 400,
  });

  const addItemBtnStyle = (color: string, bg: string, border: string): React.CSSProperties => ({
    height: 36,
    padding: "0 14px",
    borderRadius: 8,
    fontSize: 12,
    fontWeight: 500,
    cursor: "pointer",
    border: `1px solid ${border}`,
    background: bg,
    color,
    fontFamily: "var(--font-dm-sans), sans-serif",
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
  });

  const prodLabel = (p: Product) =>
    `${p.brand ?? "—"} ${p.weightGram}gr${p.series ? ` (${p.series})` : ""}`;

  const swapEventLabel = (e: SwapEventOption) => {
    const p = e.originalUnit.product;
    const date = e.transactedAt
      ? new Date(e.transactedAt).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })
      : "—";
    return `${p.brand ?? "—"} ${p.weightGram}gr${e.originalUnit.serialNumber ? ` · ${e.originalUnit.serialNumber}` : ""} · swap ${date}`;
  };

  const unitLabel = (u: AvailUnit) =>
    `${u.product.brand ?? "—"} ${u.product.weightGram}gr${u.serialNumber ? ` · ${u.serialNumber}` : ""}${u.owner ? ` · ${u.owner.name}` : ""}`;

  return (
    <div style={{ maxWidth: 820 }}>
      {/* Primary Tabs */}
      <div style={{ display: "flex", gap: 8, marginBottom: 24, flexWrap: "wrap", alignItems: "center" }}>
        <button
          type="button"
          style={tabStyle(activeTab === "beli")}
          onClick={() => router.replace("/admin/transactions/new?tab=beli")}
        >
          Beli Stok
        </button>
        <button
          type="button"
          style={tabStyle(activeTab === "order")}
          onClick={() => router.replace("/admin/transactions/new?tab=jual")}
        >
          Order Penjualan
        </button>
        {activeTab === "order" && (
          <span style={{ fontSize: 12, color: "#5A5045", marginLeft: 4 }}>
            1 transaksi bisa campur Stok, Konsinyasi &amp; Swap dalam 1 Invoice/Kwitansi
          </span>
        )}
      </div>

      {/* ── TAB: BELI STOK ────────────────────────────────────────────────── */}
      {activeTab === "beli" && (
        <form onSubmit={submitBeli} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {replaceInfo && (
            <div style={{
              background: "rgba(201,168,76,.07)", border: "1px solid rgba(201,168,76,.25)",
              borderRadius: 10, padding: "12px 16px", display: "flex", gap: 10, alignItems: "flex-start",
            }}>
              <span style={{ fontSize: 18, lineHeight: 1, marginTop: 1 }}>↩</span>
              <div>
                <div style={{ fontSize: 13, color: "#EDE8DE", fontWeight: 500, marginBottom: 4 }}>
                  Mode: Catat Unit Pengganti Swap
                </div>
                <div style={{ fontSize: 12, color: "#7A6E5F" }}>
                  Produk dan pemilik dikunci sesuai unit asal.{" "}
                  Isi nomor serial, cert code, dan harga beli unit pengganti yang baru.
                </div>
                <div style={{ fontSize: 12, color: "#5A5045", marginTop: 6, display: "flex", gap: 16, flexWrap: "wrap" }}>
                  <span>Produk: <b style={{ color: "var(--gold)" }}>{replaceInfo.productLabel}</b></span>
                  <span>Pemilik: <b style={{ color: "#9A8E7E" }}>{replaceInfo.ownerName}</b></span>
                  {replaceInfo.serialNumber && <span>S/N asal: <b style={{ color: "#9A8E7E", fontFamily: "monospace" }}>{replaceInfo.serialNumber}</b></span>}
                </div>
              </div>
            </div>
          )}

          <div style={S.card}>
            <p style={{ fontSize: 12, color: "#5A5045", marginBottom: 16, letterSpacing: 1, textTransform: "uppercase" }}>Info Pembelian</p>
            <Grid cols={2}>
              <F label="Supplier *" addon={<QuickAdd type="counterparty" role="supplier" onCreated={(id, name) => { setSuppliers(s => s.find(x => x.id === id) ? s : [...s, { id, name }]); setBSupplier(id); }} />}>
                <Sel value={bSupplier} onChange={setBSupplier}>
                  <option value="">— Pilih supplier —</option>
                  {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Sel>
              </F>
              <F label="Tanggal Beli *">
                <Inp type="date" value={bDate} onChange={setBDate} />
              </F>
            </Grid>
            <div style={{ marginTop: 14 }}>
              <F label="Catatan">
                <TA value={bNotes} onChange={setBNotes} placeholder="Opsional…" />
              </F>
            </div>
          </div>

          {bUnits.map((u, i) => (
            <div key={u._key} style={{ ...S.card, position: "relative" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <p style={{ fontSize: 12, color: "#5A5045", letterSpacing: 1, textTransform: "uppercase" }}>
                  Unit #{i + 1}
                </p>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  {!replaceInfo && (
                    <button
                      type="button"
                      onClick={() => duplicateBeliUnit(u)}
                      title="Salin produk, pemilik, tahun & harga untuk input serial baru"
                      style={{
                        fontSize: 11, color: "var(--gold)", background: "rgba(201,168,76,.08)",
                        border: "1px solid rgba(201,168,76,.25)", borderRadius: 6,
                        padding: "3px 10px", cursor: "pointer",
                        fontFamily: "var(--font-dm-sans), sans-serif",
                      }}
                    >
                      Duplikat
                    </button>
                  )}
                  {bUnits.length > 1 && !replaceInfo && (
                    <button type="button" onClick={() => setBUnits(u2 => u2.filter(x => x._key !== u._key))}
                      style={{ fontSize: 18, color: "#EF5350", background: "none", border: "none", cursor: "pointer", lineHeight: 1 }}>
                      ×
                    </button>
                  )}
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {!replaceInfo && (
                  <>
                    <F
                      label="Unit Pengganti Swap (opsional)"
                      tooltip="Isi ini hanya jika unit yang dibeli adalah pengganti dari transaksi swap yang sudah tercatat sebelumnya (outstanding swap). Memilih swap event di sini akan menghubungkan unit baru ke transaksi swap tersebut dan mewarisi referencePrice dari unit asal secara otomatis. Biarkan kosong jika ini pembelian stok biasa."
                    >
                      <Sel value={u.swapEventId} onChange={v => updateUnit(u._key, { swapEventId: v })}>
                        <option value="">— Bukan pengganti swap —</option>
                        {openSwaps.map(e => <option key={e.id} value={e.id}>{swapEventLabel(e)}</option>)}
                      </Sel>
                    </F>
                    {u.swapEventId && (() => {
                      const ev = openSwaps.find(e => e.id === u.swapEventId);
                      if (!ev) return null;
                      return (
                        <div style={{ background: "rgba(201,168,76,.06)", border: "1px solid rgba(201,168,76,.15)", borderRadius: 8, padding: "8px 14px", fontSize: 12, color: "#7A6E5F" }}>
                          Ref price diwarisi otomatis dari unit asal:{" "}
                          <b style={{ color: "var(--gold)" }}>{fmt(ev.originalUnit.referencePrice ?? 0)}</b>
                          {" "}— harga beli unit ini tetap dicatat sebagai <i>actual purchase price</i>
                        </div>
                      );
                    })()}
                  </>
                )}
                <Grid cols={2}>
                  {replaceInfo ? (
                    <>
                      <F label="Produk">
                        <div style={{ ...S.inp, display: "flex", alignItems: "center", color: "var(--gold)", opacity: 0.8, cursor: "not-allowed" }}>
                          {replaceInfo.productLabel}
                        </div>
                      </F>
                      <F label="Pemilik">
                        <div style={{ ...S.inp, display: "flex", alignItems: "center", color: "#9A8E7E", opacity: 0.8, cursor: "not-allowed" }}>
                          {replaceInfo.ownerName}
                        </div>
                      </F>
                    </>
                  ) : (
                    <>
                      <F label="Produk *" addon={
                        <QuickAddProduct
                          onCreated={(p) => {
                            setProducts(prev => prev.find(x => x.id === p.id) ? prev : [...prev, p]);
                            updateUnit(u._key, { productId: p.id });
                          }}
                        />
                      }>
                        <Sel value={u.productId} onChange={v => updateUnit(u._key, { productId: v })}>
                          <option value="">— Pilih produk —</option>
                          {products.map(p => <option key={p.id} value={p.id}>{prodLabel(p)}</option>)}
                        </Sel>
                      </F>
                      <F label="Pemilik *" addon={<QuickAdd type="owner" onCreated={(id, name) => { setOwners(o => o.find(x => x.id === id) ? o : [...o, { id, name }]); updateUnit(u._key, { ownerId: id }); }} />}>
                        <Sel value={u.ownerId} onChange={v => updateUnit(u._key, { ownerId: v })}>
                          <option value="">— Pilih pemilik —</option>
                          {owners.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
                        </Sel>
                      </F>
                    </>
                  )}
                </Grid>
                <Grid cols={3}>
                  <F label="No. Serial *">
                    <Inp value={u.serialNumber} onChange={v => updateUnit(u._key, { serialNumber: v })} placeholder="cth. AG123456" />
                  </F>
                  <F label="Cert Code">
                    <Inp value={u.certCode} onChange={v => updateUnit(u._key, { certCode: v })} placeholder="Opsional" />
                  </F>
                  <F label="Tahun Cetak">
                    <Inp type="number" value={u.mintYear} onChange={v => updateUnit(u._key, { mintYear: v })} placeholder="cth. 2024" />
                  </F>
                </Grid>
                <F label="Harga Beli (Rp) *">
                  <Inp type="number" value={u.unitPrice} onChange={v => updateUnit(u._key, { unitPrice: v })} placeholder="0" />
                </F>
              </div>
            </div>
          ))}

          {!replaceInfo && (
            <button type="button" onClick={() => setBUnits(u => [...u, makeUnit()])}
              style={{
                height: 38, borderRadius: 8, fontSize: 13, cursor: "pointer",
                border: "1px dashed rgba(255,255,255,.12)", background: "transparent",
                color: "#5A5045", fontFamily: "var(--font-dm-sans), sans-serif",
              }}>
              + Tambah Unit
            </button>
          )}

          {bUnits.length > 0 && (
            <div style={{ fontSize: 13, color: "#7A6E5F", padding: "2px 0" }}>
              Total: <b style={{ color: "#EDE8DE" }}>
                {fmt(bUnits.reduce((s, u) => s + (parseFloat(u.unitPrice) || 0), 0))}
              </b>
              {" "}({bUnits.length} unit)
            </div>
          )}

          <ErrMsg msg={bError} />
          <div><SaveBtn loading={bLoading} label="Simpan Pembelian" /></div>
        </form>
      )}

      {/* ── TAB: ORDER PENJUALAN (UNIFIED CART) ─────────────────────────────── */}
      {activeTab === "order" && (
        <form onSubmit={submitOrder} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Header Order */}
          <div style={S.card}>
            <p style={{ fontSize: 12, color: "#5A5045", marginBottom: 16, letterSpacing: 1, textTransform: "uppercase" }}>
              Info Order (1 Invoice &amp; 1 Kwitansi)
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <Grid cols={2}>
                <F label="Pembeli" addon={<QuickAdd type="counterparty" role="buyer" onCreated={(id, name) => { setBuyers(b => b.find(x => x.id === id) ? b : [...b, { id, name }]); setOBuyer(id); }} />}>
                  <Sel value={oBuyer} onChange={setOBuyer}>
                    <option value="">— Tanpa pembeli —</option>
                    {buyers.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </Sel>
                </F>
                <F label="Tanggal *">
                  <Inp type="date" value={oDate} onChange={setODate} />
                </F>
              </Grid>
              <F label="Catatan">
                <Inp value={oNotes} onChange={setONotes} placeholder="Opsional…" />
              </F>
            </div>
          </div>

          {/* Order Lines */}
          {oLines.length === 0 ? (
            <div style={{
              ...S.card, textAlign: "center", padding: "32px 20px",
              borderStyle: "dashed", borderColor: "rgba(255,255,255,.1)",
            }}>
              <p style={{ fontSize: 13, color: "#7A6E5F", marginBottom: 16 }}>
                Belum ada item di order ini. Pilih jenis item yang ingin ditambahkan:
              </p>
              <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={addOwnStockLine}
                  style={addItemBtnStyle("#C9A84C", "rgba(201,168,76,.12)", "rgba(201,168,76,.35)")}
                >
                  + Dari Stok
                </button>
                <button
                  type="button"
                  onClick={addConsignmentLine}
                  style={addItemBtnStyle("#64B5F6", "rgba(100,181,246,.12)", "rgba(100,181,246,.35)")}
                >
                  + Konsinyasi
                </button>
                <button
                  type="button"
                  onClick={addSwapLine}
                  style={addItemBtnStyle("#CE93D8", "rgba(206,147,216,.12)", "rgba(206,147,216,.35)")}
                >
                  + Swap
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {oLines.map((line, idx) => {
                const badge = MODE_BADGE[line.mode];

                if (line.mode === "own_stock") {
                  const u = avail.find(x => x.id === line.unitId);

                  return (
                    <div key={line._key} style={{ ...S.card, borderColor: "rgba(201,168,76,.2)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ fontSize: 11, color: "#5A5045", fontFamily: "monospace" }}>#{idx + 1}</span>
                          <span style={{
                            fontSize: 10, fontWeight: 600, padding: "2px 8px", borderRadius: 4,
                            color: badge.color, background: badge.bg, border: `1px solid ${badge.border}`,
                          }}>
                            {badge.label}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeOrderLine(line._key)}
                          style={{ background: "none", border: "none", color: "#EF5350", cursor: "pointer", fontSize: 18, lineHeight: 1, padding: "0 4px" }}
                        >
                          ×
                        </button>
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                        <StockUnitCombobox
                          label="Unit Stok *"
                          unitId={line.unitId}
                          search={line.search}
                          avail={avail}
                          usedUnitIds={usedUnitIds}
                          unitLabel={unitLabel}
                          onSelect={id => updateOrderLine<OrderOwnStockLine>(line._key, { unitId: id, search: "" })}
                          onClear={() => updateOrderLine<OrderOwnStockLine>(line._key, { unitId: "", search: "" })}
                          onSearchChange={val => updateOrderLine<OrderOwnStockLine>(line._key, { search: val })}
                        />

                        <F label="Harga Jual (Rp) *">
                          <Inp
                            type="number"
                            value={line.sellPrice}
                            onChange={v => updateOrderLine<OrderOwnStockLine>(line._key, { sellPrice: v })}
                            placeholder="0"
                          />
                        </F>

                        {u && (
                          <MarginPreview
                            sell={line.sellPrice}
                            cogs={String(u.referencePrice ?? 0)}
                          />
                        )}
                      </div>
                    </div>
                  );
                }

                if (line.mode === "consignment") {
                  return (
                    <div key={line._key} style={{ ...S.card, borderColor: "rgba(100,181,246,.2)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ fontSize: 11, color: "#5A5045", fontFamily: "monospace" }}>#{idx + 1}</span>
                          <span style={{
                            fontSize: 10, fontWeight: 600, padding: "2px 8px", borderRadius: 4,
                            color: badge.color, background: badge.bg, border: `1px solid ${badge.border}`,
                          }}>
                            {badge.label}
                          </span>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <button
                            type="button"
                            onClick={() => duplicateConsignmentLine(line)}
                            title="Salin supplier, produk, tahun & harga untuk input serial baru"
                            style={{
                              fontSize: 11, color: "#64B5F6", background: "rgba(100,181,246,.08)",
                              border: "1px solid rgba(100,181,246,.25)", borderRadius: 6,
                              padding: "3px 10px", cursor: "pointer",
                              fontFamily: "var(--font-dm-sans), sans-serif",
                            }}
                          >
                            Duplikat
                          </button>
                          <button
                            type="button"
                            onClick={() => removeOrderLine(line._key)}
                            style={{ background: "none", border: "none", color: "#EF5350", cursor: "pointer", fontSize: 18, lineHeight: 1, padding: "0 4px" }}
                          >
                            ×
                          </button>
                        </div>
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                        <Grid cols={2}>
                          <F label="Supplier Konsinyasi *" addon={
                            <QuickAdd type="counterparty" role="supplier" onCreated={(id, name) => {
                              setSuppliers(s => s.find(x => x.id === id) ? s : [...s, { id, name }]);
                              updateOrderLine<OrderConsignmentLine>(line._key, { supplierId: id });
                            }} />
                          }>
                            <Sel value={line.supplierId} onChange={v => updateOrderLine<OrderConsignmentLine>(line._key, { supplierId: v })}>
                              <option value="">— Pilih supplier —</option>
                              {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </Sel>
                          </F>

                          <F label="Produk *" addon={
                            <QuickAddProduct onCreated={(p) => {
                              setProducts(prev => prev.find(x => x.id === p.id) ? prev : [...prev, p]);
                              updateOrderLine<OrderConsignmentLine>(line._key, { productId: p.id });
                            }} />
                          }>
                            <Sel value={line.productId} onChange={v => updateOrderLine<OrderConsignmentLine>(line._key, { productId: v })}>
                              <option value="">— Pilih produk —</option>
                              {products.map(p => <option key={p.id} value={p.id}>{prodLabel(p)}</option>)}
                            </Sel>
                          </F>
                        </Grid>

                        <Grid cols={3}>
                          <F label="No. Serial *">
                            <Inp value={line.serialNumber} onChange={v => updateOrderLine<OrderConsignmentLine>(line._key, { serialNumber: v })} placeholder="cth. AG123456" />
                          </F>
                          <F label="Cert Code *">
                            <Inp value={line.certCode} onChange={v => updateOrderLine<OrderConsignmentLine>(line._key, { certCode: v })} placeholder="cth. C12345" />
                          </F>
                          <F label="Tahun Cetak">
                            <Inp type="number" value={line.mintYear} onChange={v => updateOrderLine<OrderConsignmentLine>(line._key, { mintYear: v })} placeholder="cth. 2024" />
                          </F>
                        </Grid>

                        <Grid cols={2}>
                          <F label="Harga Beli dari Supplier (Rp) *">
                            <Inp type="number" value={line.cogs} onChange={v => updateOrderLine<OrderConsignmentLine>(line._key, { cogs: v })} placeholder="0" />
                          </F>
                          <F label="Harga Jual (Rp) *">
                            <Inp type="number" value={line.sellPrice} onChange={v => updateOrderLine<OrderConsignmentLine>(line._key, { sellPrice: v })} placeholder="0" />
                          </F>
                        </Grid>
                        <MarginPreview sell={line.sellPrice} cogs={line.cogs} />
                      </div>
                    </div>
                  );
                }

                // Swap line
                return (
                  <div key={line._key} style={{ ...S.card, borderColor: "rgba(206,147,216,.2)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ fontSize: 11, color: "#5A5045", fontFamily: "monospace" }}>#{idx + 1}</span>
                        <span style={{
                          fontSize: 10, fontWeight: 600, padding: "2px 8px", borderRadius: 4,
                          color: badge.color, background: badge.bg, border: `1px solid ${badge.border}`,
                        }}>
                          {badge.label}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeOrderLine(line._key)}
                        style={{ background: "none", border: "none", color: "#EF5350", cursor: "pointer", fontSize: 18, lineHeight: 1, padding: "0 4px" }}
                      >
                        ×
                      </button>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                      <StockUnitCombobox
                        label="Unit yang Di-swap (keluar dari stok) *"
                        unitId={line.unitId}
                        search={line.search}
                        avail={avail}
                        usedUnitIds={usedUnitIds}
                        unitLabel={unitLabel}
                        onSelect={id => updateOrderLine<OrderSwapLine>(line._key, { unitId: id, search: "" })}
                        onClear={() => updateOrderLine<OrderSwapLine>(line._key, { unitId: "", search: "" })}
                        onSearchChange={val => updateOrderLine<OrderSwapLine>(line._key, { search: val })}
                      />

                      <Grid cols={2}>
                        <F label="Harga Jual ke Customer (Rp) *">
                          <Inp type="number" value={line.sellPrice} onChange={v => updateOrderLine<OrderSwapLine>(line._key, { sellPrice: v })} placeholder="0" />
                        </F>
                        <F label="Estimasi Biaya Pengganti (Rp) *">
                          <Inp type="number" value={line.replacementCost} onChange={v => updateOrderLine<OrderSwapLine>(line._key, { replacementCost: v })} placeholder="0" />
                        </F>
                      </Grid>

                      <F label="Supplier Penggantian (opsional)" addon={
                        <QuickAdd type="counterparty" role="supplier" onCreated={(id, name) => {
                          setSuppliers(s => s.find(x => x.id === id) ? s : [...s, { id, name }]);
                          updateOrderLine<OrderSwapLine>(line._key, { supplierId: id });
                        }} />
                      }>
                        <Sel value={line.supplierId} onChange={v => updateOrderLine<OrderSwapLine>(line._key, { supplierId: v })}>
                          <option value="">— Opsional —</option>
                          {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </Sel>
                      </F>

                      <MarginPreview sell={line.sellPrice} cogs={line.replacementCost} />

                      <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", padding: "4px 0" }}>
                        <input
                          type="checkbox"
                          checked={line.recordNow}
                          onChange={e => updateOrderLine<OrderSwapLine>(line._key, { recordNow: e.target.checked })}
                          style={{ width: 15, height: 15, accentColor: "var(--gold)", cursor: "pointer" }}
                        />
                        <span style={{ fontSize: 12, color: "#9A8E7E" }}>
                          Catat unit pengganti sekarang (sudah tersedia dari supplier)
                        </span>
                      </label>

                      {line.recordNow && (
                        <div style={{
                          background: "rgba(255,255,255,.02)", border: "1px solid rgba(255,255,255,.08)",
                          borderRadius: 10, padding: 14, display: "flex", flexDirection: "column", gap: 12,
                        }}>
                          <p style={{ fontSize: 11, color: "#5A5045", letterSpacing: 1, textTransform: "uppercase" }}>
                            Unit Pengganti dari Supplier
                          </p>
                          <Grid cols={2}>
                            <F label="Supplier *" addon={
                              <QuickAdd type="counterparty" role="supplier" onCreated={(id, name) => {
                                setSuppliers(s => s.find(x => x.id === id) ? s : [...s, { id, name }]);
                                updateOrderLine<OrderSwapLine>(line._key, { repSupplierId: id });
                              }} />
                            }>
                              <Sel value={line.repSupplierId} onChange={v => updateOrderLine<OrderSwapLine>(line._key, { repSupplierId: v })}>
                                <option value="">— Pilih supplier —</option>
                                {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                              </Sel>
                            </F>
                            <F label="Pemilik *" addon={
                              <QuickAdd type="owner" onCreated={(id, name) => {
                                setOwners(o => o.find(x => x.id === id) ? o : [...o, { id, name }]);
                                updateOrderLine<OrderSwapLine>(line._key, { repOwnerId: id });
                              }} />
                            }>
                              <Sel value={line.repOwnerId} onChange={v => updateOrderLine<OrderSwapLine>(line._key, { repOwnerId: v })}>
                                <option value="">— Pilih pemilik —</option>
                                {owners.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
                              </Sel>
                            </F>
                          </Grid>
                          <F label="Produk *">
                            <Sel value={line.repProductId} onChange={v => updateOrderLine<OrderSwapLine>(line._key, { repProductId: v })}>
                              <option value="">— Pilih produk —</option>
                              {products.map(p => <option key={p.id} value={p.id}>{prodLabel(p)}</option>)}
                            </Sel>
                          </F>
                          <Grid cols={3}>
                            <F label="No. Serial *">
                              <Inp value={line.repSerialNumber} onChange={v => updateOrderLine<OrderSwapLine>(line._key, { repSerialNumber: v })} placeholder="cth. AG123456" />
                            </F>
                            <F label="Cert Code">
                              <Inp value={line.repCertCode} onChange={v => updateOrderLine<OrderSwapLine>(line._key, { repCertCode: v })} placeholder="Opsional" />
                            </F>
                            <F label="Tahun Cetak">
                              <Inp type="number" value={line.repMintYear} onChange={v => updateOrderLine<OrderSwapLine>(line._key, { repMintYear: v })} placeholder="cth. 2024" />
                            </F>
                          </Grid>
                          <F label="Harga Beli dari Supplier (Rp) *">
                            <Inp type="number" value={line.repUnitPrice} onChange={v => updateOrderLine<OrderSwapLine>(line._key, { repUnitPrice: v })} placeholder="0" />
                          </F>
                          <p style={{ fontSize: 11, color: "#7A6E5F", fontStyle: "italic" }}>
                            Ref price unit pengganti diwarisi otomatis dari unit yang di-swap.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Add more items bar */}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", paddingTop: 2 }}>
                <button
                  type="button"
                  onClick={addOwnStockLine}
                  style={addItemBtnStyle("#C9A84C", "rgba(201,168,76,.1)", "rgba(201,168,76,.3)")}
                >
                  + Dari Stok
                </button>
                <button
                  type="button"
                  onClick={addConsignmentLine}
                  style={addItemBtnStyle("#64B5F6", "rgba(100,181,246,.1)", "rgba(100,181,246,.3)")}
                >
                  + Konsinyasi
                </button>
                <button
                  type="button"
                  onClick={addSwapLine}
                  style={addItemBtnStyle("#CE93D8", "rgba(206,147,216,.1)", "rgba(206,147,216,.3)")}
                >
                  + Swap
                </button>
              </div>
            </div>
          )}

          {/* Order Summary */}
          <div style={{
            background: "rgba(201,168,76,.05)",
            border: "1px solid rgba(201,168,76,.22)",
            borderRadius: 12,
            padding: "16px 20px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
          }}>
            <div style={{ fontSize: 12, color: "#9A8E7E" }}>
              <b style={{ color: "#EDE8DE" }}>{oLines.length} item</b>
              {oLines.length > 0 && (
                <>
                  {" ("}
                  {[
                    orderTotals.counts.own_stock > 0 ? `${orderTotals.counts.own_stock} Stok` : null,
                    orderTotals.counts.consignment > 0 ? `${orderTotals.counts.consignment} Konsinyasi` : null,
                    orderTotals.counts.swap > 0 ? `${orderTotals.counts.swap} Swap` : null,
                  ].filter(Boolean).join(" · ")}
                  {")"}
                </>
              )}
            </div>
            <div style={{ display: "flex", gap: 20, flexWrap: "wrap", fontSize: 13 }}>
              <span style={{ color: "#7A6E5F" }}>
                Total Jual: <b style={{ color: "var(--gold)" }}>{fmt(orderTotals.sell)}</b>
              </span>
              <span style={{ color: "#7A6E5F" }}>
                Total COGS: <b style={{ color: "#EDE8DE" }}>{fmt(orderTotals.cogs)}</b>
              </span>
              <span style={{ color: "#7A6E5F" }}>
                Margin:{" "}
                <b style={{ color: orderMargin >= 0 ? "#4CAF50" : "#EF5350" }}>
                  {orderMargin > 0 ? "+" : ""}{fmt(orderMargin)}
                </b>
              </span>
            </div>
          </div>

          {oPartialWarn && (
            <div style={{
              background: "rgba(255,193,7,.08)", border: "1px solid rgba(255,193,7,.3)",
              borderRadius: 10, padding: "12px 16px", fontSize: 13, color: "#FFC107",
            }}>
              <div style={{ marginBottom: 8 }}>{oPartialWarn}</div>
              <div style={{ display: "flex", gap: 12 }}>
                <a href="/admin/sales" style={{ color: "var(--gold)", textDecoration: "none", fontSize: 12 }}>
                  Lihat Daftar Penjualan →
                </a>
                <a href="/admin/transactions/outstanding-swaps" style={{ color: "#CE93D8", textDecoration: "none", fontSize: 12 }}>
                  Buka Outstanding Swaps →
                </a>
              </div>
            </div>
          )}

          <ErrMsg msg={oError} />
          <div>
            <SaveBtn
              loading={oLoading}
              disabled={oLines.length === 0}
              label={oLines.length > 1 ? `Simpan Order (${oLines.length} Item)` : "Simpan Transaksi"}
            />
          </div>
        </form>
      )}

      <style>{`
        input[type=date]::-webkit-calendar-picker-indicator { filter: invert(0.4); cursor: pointer; }
        input[type=number]::-webkit-inner-spin-button { opacity: 0.3; }
        select option { background: #1E1A14; color: #EDE8DE; }
      `}</style>
    </div>
  );
}
