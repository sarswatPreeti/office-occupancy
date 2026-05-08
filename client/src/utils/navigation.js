const navItemsByRole = {
  admin: [
    { label: 'Admin Dashboard', path: '/admin' },
    { label: 'Me', path: '/me' },
  ],
  employee: [
    { label: 'Dashboard', path: '/dashboard' },
    { label: 'Desk Selection', path: '/desks' },
    { label: 'Me', path: '/me' },
  ],
};

export function getAppNavItems(role = 'employee') {
  return navItemsByRole[role] || navItemsByRole.employee;
}

export function getUserInitials(user = {}) {
  const source = user.name || user.employee_id || user.employeeId || 'User';
  const parts = String(source)
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) {
    return 'U';
  }

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}
