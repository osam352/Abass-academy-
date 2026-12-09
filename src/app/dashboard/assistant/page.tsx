import AssistantChat from './assistant-chat';
import { requireUser } from '@/lib/auth';
import { isStaffProfile } from '@/lib/roles';

export const dynamic = 'force-dynamic';

export default async function AssistantPage() {
  const { profile } = await requireUser();
  return <AssistantChat
    grade={typeof profile?.grade === 'string' ? profile.grade : ''}
    isTeacher={isStaffProfile(profile)}
  />;
}
