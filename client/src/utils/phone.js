const defaultCountryCode = '+91';
const e164Pattern = /^\+[1-9]\d{9,14}$/;

export function normalizePhoneNumber(value) {
  const rawValue = String(value || '').trim();
  const digits = rawValue.replace(/\D/g, '');
  let normalized = '';

  if (rawValue.startsWith('+')) {
    normalized = `+${digits}`;
  } else if (digits.length === 10) {
    normalized = `${defaultCountryCode}${digits}`;
  } else if (digits.length === 12 && digits.startsWith('91')) {
    normalized = `+${digits}`;
  }

  if (!e164Pattern.test(normalized)) {
    throw new Error('Enter a valid mobile number with country code');
  }

  return normalized;
}
