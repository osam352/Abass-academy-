import { redirect } from 'next/navigation';
import { db, hasEnv } from '@/lib/supabase';
import { Setup, Err, Field } from '@/components';

async function send(fd: FormData) {
  'use server';
  if (!hasEnv()) redirect('/contact?error=' + encodeURIComponent('لم يتم ربط قاعدة البيانات بعد'));
  const { error } = await db().from('contact_messages').insert({ name: String(fd.get('name')), contact: String(fd.get('contact')), message: String(fd.get('message')) });
  redirect(error ? '/contact?error=' + encodeURIComponent('تحقق من البيانات (الرسالة 5 أحرف على الأقل)') : '/contact?ok=' + encodeURIComponent('تم إرسال رسالتك'));
}
export default function Contact({ searchParams }: { searchParams: { error?: string; ok?: string } }) {
  return (<div className="mx-auto max-w-lg"><Setup /><h1 className="mb-4 text-2xl font-extrabold">تواصل معنا</h1><Err sp={searchParams} />
    <form action={send} className="card space-y-3"><Field label="الاسم"><input name="name" required minLength={2} className="input" /></Field>
      <Field label="رقم الهاتف أو البريد"><input name="contact" required minLength={5} className="input" /></Field>
      <Field label="رسالتك"><textarea name="message" required minLength={5} rows={5} className="input" /></Field><button className="btn">إرسال</button></form></div>);
}
