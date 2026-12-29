'use client';

import { useEffect, useState } from 'react';

export function usePpobActive() {
  const [active, setActive] = useState(false);
  useEffect(() => {
    fetch('/api/digiflazz/status')
      .then((res) => res.json())
      .then((data) => setActive(!!data.active))
      .catch(() => {});
  }, []);
  return active;
}
