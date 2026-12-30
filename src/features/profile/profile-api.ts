import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useAuthStore } from '@/features/auth/use-auth-store';
import { client, unwrap } from '@/lib/api/client';
import { useQuery } from '@/lib/api/use-query';

export type MyProfile = {
  email: string;
  role: string;
  name: string | null;
  phone: string | null;
  gender: string | null;
  avatar: string | null;
  teacher?: {
    id?: number;
    applicationId?: number | null;
    primarySubject?: string | null;
    otherSubjects?: string[];
    locality?: string | null;
    preferredTiming?: string | null;
    availabilityStatus?: string | null;
    availability?: string | null;
    classLevels?: string[] | string | null;
    approvalStatus?: string | null;
    about?: string | null;
    qualification?: string | null;
    experienceYears?: number | string | null;
    registrationFee?: any;
  } | null;
};

export function useMyProfile() {
  return useQuery({
    queryKey: ['profile'],
    queryFn: async () => unwrap<MyProfile>((await client.get('/api/profile')).data),
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { name?: string; phone?: string; gender?: string | null }) =>
      unwrap<MyProfile>((await client.patch('/api/profile', body)).data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['profile'] }),
  });
}

export function useUploadAvatar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (formData: FormData) => {
      const res = await client.post('/api/uploads', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return unwrap<{ avatar: string }>(res.data);
    },
    onSuccess: (data) => {
      const current = useAuthStore.getState().user;
      if (current && data?.avatar)
        useAuthStore.getState().setUser({ ...current, avatar: data.avatar });
      qc.invalidateQueries({ queryKey: ['profile'] });
    },
  });
}

export function useDeleteAvatar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await client.delete('/api/uploads/avatar');
      return unwrap<{ avatar: null }>(res.data);
    },
    onSuccess: () => {
      const current = useAuthStore.getState().user;
      if (current)
        useAuthStore.getState().setUser({ ...current, avatar: null });
      qc.invalidateQueries({ queryKey: ['profile'] });
    },
  });
}
