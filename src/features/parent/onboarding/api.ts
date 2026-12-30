import { client } from '@/lib/api/client';

export type ParentRequirement = {
  id?: number;
  name?: string;
  phoneNumber?: string;
  lookingFor?: 'child' | 'self';
  studentClass?: string;
  board?: string;
  subjects?: Array<{ subject?: string }> | string[];
  preferredTiming?: string;
  locality?: string;
  latitude?: number | null;
  longitude?: number | null;
  locationAddress?: string;
  budgetRange?: string;
  studentGender?: 'male' | 'female' | 'other';
  preferredTeacherGender?: 'male' | 'female' | 'any';
  additionalNotes?: string;
};

export async function fetchParentRequirement() {
  const { data } = await client.get<{ requirement: ParentRequirement | null }>('/api/parent/onboarding');
  return data.requirement;
}

export async function saveParentRequirement(payload: Omit<ParentRequirement, 'subjects'> & { subjects: string[] }) {
  const { data } = await client.post<{ message: string; requirement: ParentRequirement }>(
    '/api/parent/onboarding',
    payload,
  );
  return data;
}
