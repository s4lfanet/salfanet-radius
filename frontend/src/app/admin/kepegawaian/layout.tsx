'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { usePermissions } from '@/hooks/usePermissions';
import { PERMISSIONS } from '@/lib/permissions';

const ITEMS = [
  { href: '/admin/kepegawaian/karyawan', label: 'Karyawan', perm: PERMISSIONS.ATTENDANCE_VIEW },
  { href: '/admin/kepegawaian/shift', label: 'Shift & Jadwal', perm: PERMISSIONS.ATTENDANCE_VIEW },
  { href: '/admin/kepegawaian/absensi', label: 'Absensi', perm: PERMISSIONS.ATTENDANCE_VIEW },
  { href: '/admin/kepegawaian/pelacakan', label: 'Pelacakan', perm: PERMISSIONS.TRACKING_VIEW },
  { href: '/admin/kepegawaian/laporan', label: 'Laporan', perm: PERMISSIONS.ATTENDANCE_VIEW },
  { href: '/admin/kepegawaian/gaji', label: 'Gaji', perm: PERMISSIONS.PAYROLL_VIEW },
  { href: '/admin/kepegawaian/kasbon', label: 'Kasbon', perm: PERMISSIONS.PAYROLL_VIEW },
];

export default function KepegawaianLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { hasPermission, loading } = usePermissions();
  const visible = loading ? ITEMS : ITEMS.filter((i) => hasPermission(i.perm));

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <nav aria-label="Menu Kepegawaian" className="-mx-4 overflow-x-auto border-b border-border px-4 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <ul className="flex min-w-max gap-1">
          {visible.map((i) => {
            const active = pathname === i.href || pathname.startsWith(`${i.href}/`);
            return (
              <li key={i.href}>
                <Link
                  href={i.href}
                  aria-current={active ? 'page' : undefined}
                  className={`-mb-px block whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${active ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
                >
                  {i.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {children}
    </div>
  );
}
