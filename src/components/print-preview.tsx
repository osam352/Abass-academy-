'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import WorksheetPrint from '@/components/worksheet-print';
import type { Worksheet } from '@/lib/worksheets/types';

/** معاينة طباعة محلية: تنقل الورقة إلى body وتفعّل وضع الطباعة (نفس ما يحدث في زر الطباعة الحقيقي). */
export default function PrintPreview({ worksheet, variant }: { worksheet: Worksheet; variant: 'student' | 'key' }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    document.body.classList.add('printing-ws');
    return () => document.body.classList.remove('printing-ws');
  }, []);
  if (!mounted) return null;
  return createPortal(
    <div className="wsp-print-root">
      <WorksheetPrint worksheet={worksheet} variant={variant} />
    </div>,
    document.body,
  );
}
