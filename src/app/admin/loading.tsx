export default function AdminLoading() {
  return (
    <div>
      <style>{`
        @keyframes adm-spin {
          to { transform: rotate(360deg); }
        }
        @keyframes adm-pulse {
          0%, 100% { opacity: 0.45; }
          50% { opacity: 0.9; }
        }
      `}</style>

      {/* Header status */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24 }}>
        <span
          style={{
            width: 16,
            height: 16,
            borderRadius: "50%",
            border: "2px solid rgba(201,168,76,.22)",
            borderTopColor: "#C9A84C",
            animation: "adm-spin .7s linear infinite",
            display: "inline-block",
          }}
        />
        <span style={{ fontSize: 13, color: "#9A8E7E", letterSpacing: 0.4 }}>
          Memuat halaman…
        </span>
      </div>

      {/* Skeleton KPI cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 16,
          marginBottom: 24,
        }}
      >
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              height: 92,
              borderRadius: 12,
              background: "rgba(255,255,255,.02)",
              border: "1px solid rgba(255,255,255,.06)",
              animation: "adm-pulse 1.4s ease-in-out infinite",
            }}
          />
        ))}
      </div>

      {/* Skeleton table/panel */}
      <div
        style={{
          borderRadius: 16,
          padding: 24,
          background: "rgba(255,255,255,.02)",
          border: "1px solid rgba(255,255,255,.06)",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            style={{
              height: 18,
              width: i === 0 ? "40%" : "100%",
              borderRadius: 6,
              background: "rgba(255,255,255,.04)",
              animation: "adm-pulse 1.4s ease-in-out infinite",
            }}
          />
        ))}
      </div>
    </div>
  );
}
