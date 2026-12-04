import * as React from 'react';

import { useAuthStore } from '@/features/auth/use-auth-store';

export type ModuleKey
  = | 'dashboard'
    | 'student_inquiries'
    | 'students'
    | 'teacher_inquiries'
    | 'teachers'
    | 'tests'
    | 'allocation'
    | 'mail'
    | 'payments'
    | 'business_finance'
    | 'analytics'
    | 'users'
    | 'courses'
    | 'question_papers'
    | 'study_materials';

/** `can('students')` = may view, `can('students','write')` = may change. Super admins can do everything. */
export function usePermissions() {
  const user = useAuthStore.use.user();
  const can = React.useCallback(
    (module: ModuleKey, level: 'read' | 'write' = 'read') => {
      if (!user)
        return false;
      if (user.role === 'super_admin' || user.role === 'admin')
        return true;
      const have = user.permissions?.[module];
      if (!have)
        return false;
      return level === 'read' ? true : have === 'write';
    },
    [user],
  );
  return { can, role: user?.role, user };
}
