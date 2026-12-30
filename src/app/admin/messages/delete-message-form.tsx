'use client';

import type { FormEvent } from 'react';

type Props = {
  messageId: string;
  action: (formData: FormData) => void | Promise<void>;
};

export default function DeleteMessageForm({ messageId, action }: Props) {
  function confirmDelete(event: FormEvent<HTMLFormElement>) {
    if (!window.confirm('هل أنت متأكد من حذف هذه الرسالة؟ لا يمكن التراجع عن هذا الإجراء.')) {
      event.preventDefault();
    }
  }

  return (
    <form action={action} onSubmit={confirmDelete}>
      <input type="hidden" name="id" value={messageId} />
      <button type="submit" className="btn-ghost text-red-700">
        حذف الرسالة
      </button>
    </form>
  );
}
