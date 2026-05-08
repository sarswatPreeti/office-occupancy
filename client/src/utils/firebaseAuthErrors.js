const firebaseAuthMessages = {
  'auth/billing-not-enabled':
    'Firebase Phone Auth SMS requires billing to be enabled for this project. Enable billing/Blaze in Firebase Console, or use a Firebase test phone number.',
  'auth/invalid-phone-number': 'Enter a valid mobile number with country code.',
  'auth/invalid-verification-code': 'Invalid OTP. Check the code and try again.',
  'auth/code-expired': 'OTP expired. Request a new OTP.',
  'auth/too-many-requests': 'Too many OTP attempts. Please wait before trying again.',
};

export function getFirebaseAuthErrorMessage(error, fallback = 'Unable to continue') {
  const serverError = error?.response?.data?.error;

  if (serverError) {
    return serverError;
  }

  if (error?.code && firebaseAuthMessages[error.code]) {
    return firebaseAuthMessages[error.code];
  }

  return error?.message || fallback;
}
