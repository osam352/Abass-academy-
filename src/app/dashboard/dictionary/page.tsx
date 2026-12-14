import ArabicDictionary from './arabic-dictionary';
import { requireUser } from '@/lib/auth';
export const dynamic = 'force-dynamic';
export default async function DictionaryPage(){ await requireUser(); return <ArabicDictionary />; }
