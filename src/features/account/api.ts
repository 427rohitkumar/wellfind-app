import { useMutation } from '@tanstack/react-query';

import { client } from '@/lib/api/client';

/** Public page that explains what is deleted/kept and lets people who cannot use the app request deletion. */
export const DELETE_DATA_URL = 'https://www.wellfindacademic.com/delete-account';

/**
 * Deletes the signed-in user's own account (the server re-checks the password and the typed confirmation).
 * Teachers and staff only; the server answers 409 while a teacher still has active students.
 */
export function useDeleteAccount() {
  return useMutation({
    mutationFn: async (input: { password: string }) =>
      (await client.post('/api/account/delete', { password: input.password, confirm: 'DELETE' })).data,
  });
}
