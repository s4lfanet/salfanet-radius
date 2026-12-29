'use client';

import { apiAgent } from '@/lib/api';
import { PortalPpob } from '@/components/ppob/PortalPpob';

export default function PpobPage() {
  return <PortalPpob path="/api/agent/digiflazz" api={apiAgent} />;
}
