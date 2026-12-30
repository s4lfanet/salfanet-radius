export default function EvoucherLayout({ children }: { children: React.ReactNode }) {
  // Penanda untuk globals.css: halaman ini tidak ikut diperkecil.
  return <div className="evoucher-keep">{children}</div>;
}
