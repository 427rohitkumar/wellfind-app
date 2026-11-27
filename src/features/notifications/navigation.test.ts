import { parseNotificationData, resolveNotificationRoute } from './navigation';

const teacher = { role: 'teacher' };
const superAdmin = { role: 'super_admin' };
const counselor = { role: 'student_counselor', permissions: { student_inquiries: 'write' as const } };

describe('resolveNotificationRoute', () => {
  it('opens allowed teacher screens', () => {
    expect(resolveNotificationRoute({ screen: '/teacher-student/12' }, teacher)).toBe('/teacher-student/12');
    expect(resolveNotificationRoute({ screen: '/fees' }, teacher)).toBe('/fees');
  });

  it('never opens admin screens for a teacher', () => {
    expect(resolveNotificationRoute({ screen: '/admin/enquiry/5' }, teacher)).toBe('/notifications');
  });

  it('opens admin screens the role may see', () => {
    expect(resolveNotificationRoute({ screen: '/admin/enquiry/5' }, counselor)).toBe('/admin/enquiry/5');
    expect(resolveNotificationRoute({ screen: '/admin/teacher-payments' }, superAdmin)).toBe('/admin/teacher-payments');
  });

  it('falls back to the Notification Center without module permission', () => {
    expect(resolveNotificationRoute({ screen: '/admin/teacher-payments' }, counselor)).toBe('/notifications');
    expect(resolveNotificationRoute({ screen: '/admin/application/3' }, counselor)).toBe('/notifications');
  });

  it('maps the shared /profile screen per role', () => {
    expect(resolveNotificationRoute({ screen: '/profile' }, superAdmin)).toBe('/admin/profile');
    expect(resolveNotificationRoute({ screen: '/profile' }, teacher)).toBe('/profile');
  });

  it('rejects unknown, malformed or external targets and signed-out users', () => {
    expect(resolveNotificationRoute({ screen: 'https://evil.example' }, teacher)).toBe('/notifications');
    expect(resolveNotificationRoute({ screen: '/teacher-student/abc' }, teacher)).toBe('/notifications');
    expect(resolveNotificationRoute({ screen: '/teacher-student/1/../../admin' }, teacher)).toBe('/notifications');
    expect(resolveNotificationRoute({ screen: null }, teacher)).toBe('/notifications');
    expect(resolveNotificationRoute(undefined, teacher)).toBe('/notifications');
    expect(resolveNotificationRoute({ screen: '/fees' }, null)).toBe('/notifications');
  });
});

describe('parseNotificationData', () => {
  it('keeps only string values and tolerates garbage', () => {
    expect(parseNotificationData({ screen: '/fees', type: 'x', entityId: '', notificationId: '9' })).toEqual({
      screen: '/fees',
      type: 'x',
      entityType: null,
      entityId: null,
      notificationId: '9',
    });
    expect(parseNotificationData(null)).toMatchObject({ screen: null });
    expect(parseNotificationData({ screen: 5 })).toMatchObject({ screen: null });
  });
});
