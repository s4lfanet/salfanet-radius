'use client';

import { apiCustomer } from '@/lib/api';
import { PortalPpob } from '@/components/ppob/PortalPpob';

export default function PpobPage() {
  return <PortalPpob path="/api/customer/digiflazz" api={apiCustomer} />;
}
