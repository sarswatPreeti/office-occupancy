export function getLoginDestination(user, intendedRole = 'employee') {
  if (!user?.role) {
    return {
      error: 'Login succeeded, but the user role was not returned.',
    };
  }

  if (intendedRole === 'admin' && user.role !== 'admin') {
    return {
      error: 'This profile is not an admin. Use the admin mobile number and admin employee ID.',
    };
  }

  return {
    path: user.role === 'admin' ? '/admin' : '/dashboard',
  };
}

export function getSignupRoleStatus(role) {
  if (role === 'admin') {
    return {
      allowed: false,
      message: 'Admin accounts are created by office administrators only.',
    };
  }

  return {
    allowed: true,
    message: 'Employee accounts can be created after phone verification.',
  };
}

export function getAccountTypeOptions(mode) {
  return mode === 'signup' ? ['employee'] : ['employee', 'admin'];
}
