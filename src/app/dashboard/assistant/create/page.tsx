import AssistantResourceBuilder from '../assistant-resource-builder';
import { requireStaff } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function AssistantCreatePage() {
  await requireStaff();
  return <AssistantResourceBuilder />;
}
