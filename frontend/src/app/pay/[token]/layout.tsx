import type { Metadata } from 'next';
import { getCompanyInfo } from '@/lib/api/server';

// Pratinjau tautan di WhatsApp mengambil judul dan deskripsi halaman ini,
// jadi isinya khusus invoice, bukan deskripsi umum sistem.
export async function generateMetadata(): Promise<Metadata> {
  const company = await getCompanyInfo();
  const name = company?.name || 'Invoice';
  return {
    title: `Invoice elektronik ${name}`,
    description: `Invoice elektronik dari ${name}`,
    robots: { index: false, follow: false },
  };
}

export default function PayLayout({ children }: { children: React.ReactNode }) {
  return children;
}
