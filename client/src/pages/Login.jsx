import { RecaptchaVerifier, signInWithPhoneNumber } from 'firebase/auth';
import { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { api } from '../utils/api.js';
import { getAccountTypeOptions, getLoginDestination, getSignupRoleStatus } from '../utils/authFlow.js';
import { getFirebaseAuthErrorMessage } from '../utils/firebaseAuthErrors.js';
import { getFirebaseAuth, missingFirebaseClientEnvVars } from '../utils/firebase.js';
import { normalizePhoneNumber } from '../utils/phone.js';

const accountProfiles = {
  employee: {
    label: 'Employee',
    description: 'Check in, wait for approval, select a desk, and check out.',
    signupDescription: 'Create a new employee profile with phone verification.',
    mobilePlaceholder: '+91 employee mobile',
    employeeIdPlaceholder: 'EMP001',
    tone: 'border-green-500 bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-200',
  },
  admin: {
    label: 'Admin',
    description: 'Approve attendance requests and monitor live desk occupancy.',
    mobilePlaceholder: '+91 admin mobile',
    employeeIdPlaceholder: 'ADM001',
    tone: 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-200',
  },
};

function formatCountdown(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = String(seconds % 60).padStart(2, '0');

  return `${minutes}:${remainingSeconds}`;
}

function LoadingSpinner() {
  return <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />;
}

export default function Login() {
  const navigate = useNavigate();
  const { login, logout, token, user } = useAuth();
  const confirmationResultRef = useRef(null);
  const recaptchaVerifierRef = useRef(null);
  const [mode, setMode] = useState('login');
  const [accountType, setAccountType] = useState('employee');
  const [step, setStep] = useState('details');
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [otp, setOtp] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [loadingAction, setLoadingAction] = useState(null);
  const [verifiedMobile, setVerifiedMobile] = useState('');

  const isSending = loadingAction === 'send';
  const isVerifying = loadingAction === 'verify';
  const canResend = step === 'otp' && countdown === 0;
  const countdownLabel = useMemo(() => formatCountdown(countdown), [countdown]);
  const submitLabel = mode === 'signup' ? 'Create account' : 'Login';
  const activeProfile = accountProfiles[accountType];
  const signupRoleStatus = getSignupRoleStatus(accountType);
  const accountTypeOptions = getAccountTypeOptions(mode);
  const isSignedIn = Boolean(token && user);

  useEffect(() => {
    if (step !== 'otp' || countdown === 0) {
      return undefined;
    }

    const timerId = window.setTimeout(() => {
      setCountdown((current) => Math.max(current - 1, 0));
    }, 1000);

    return () => window.clearTimeout(timerId);
  }, [countdown, step]);

  useEffect(
    () => () => {
      recaptchaVerifierRef.current?.clear();
    },
    []
  );

  const clearRecaptcha = () => {
    recaptchaVerifierRef.current?.clear();
    recaptchaVerifierRef.current = null;

    const container = document.getElementById('recaptcha-container');

    if (container) {
      container.innerHTML = '';
    }
  };

  const createRecaptchaVerifier = async (auth) => {
    clearRecaptcha();

    const verifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
      size: 'invisible',
    });

    await verifier.render();
    recaptchaVerifierRef.current = verifier;

    return verifier;
  };

  const resetOtpStep = () => {
    confirmationResultRef.current = null;
    setStep('details');
    setCountdown(0);
    setOtp('');
    setVerifiedMobile('');
    clearRecaptcha();
  };

  const handleModeChange = (nextMode) => {
    if (loadingAction || nextMode === mode) {
      return;
    }

    setMode(nextMode);
    setAccountType(nextMode === 'signup' ? 'employee' : accountType);
    setName('');
    resetOtpStep();
  };

  const handleAccountTypeChange = (nextAccountType) => {
    if (loadingAction || nextAccountType === accountType) {
      return;
    }

    setAccountType(nextAccountType);
    resetOtpStep();
  };

  const handleContinueSession = () => {
    const destination = getLoginDestination(user, user?.role);

    if (destination.error) {
      toast.error(destination.error);
      return;
    }

    navigate(destination.path, { replace: true });
  };

  const handleSwitchAccount = async () => {
    await logout({ redirect: false });
    resetOtpStep();
    toast.success('Signed out. Choose the account type to continue.');
  };

  const sendOtpRequest = async () => {
    if (mode === 'signup' && !signupRoleStatus.allowed) {
      toast.error(signupRoleStatus.message);
      return;
    }

    if (missingFirebaseClientEnvVars.length > 0) {
      toast.error(`Missing Firebase client config: ${missingFirebaseClientEnvVars.join(', ')}`);
      return;
    }

    let normalizedMobile;

    try {
      normalizedMobile = normalizePhoneNumber(mobile);
    } catch (error) {
      toast.error(error.message);
      return;
    }

    setLoadingAction('send');

    try {
      const auth = getFirebaseAuth();
      const appVerifier = await createRecaptchaVerifier(auth);
      confirmationResultRef.current = await signInWithPhoneNumber(auth, normalizedMobile, appVerifier);

      setVerifiedMobile(normalizedMobile);
      setStep('otp');
      setCountdown(120);
      setOtp('');
      toast.success('OTP sent');
    } catch (error) {
      clearRecaptcha();
      toast.error(getFirebaseAuthErrorMessage(error, 'Unable to send OTP'));
    } finally {
      setLoadingAction(null);
    }
  };

  const handleSendOtp = async (event) => {
    event.preventDefault();
    await sendOtpRequest();
  };

  const handleVerifyOtp = async (event) => {
    event.preventDefault();

    if (!confirmationResultRef.current) {
      toast.error('Please request a new OTP');
      resetOtpStep();
      return;
    }

    setLoadingAction('verify');

    try {
      const credential = await confirmationResultRef.current.confirm(otp);
      const idToken = await credential.user.getIdToken();
      const response = await api.post(`/auth/${mode}`, {
        idToken,
        name: mode === 'signup' ? name : undefined,
        mobile: verifiedMobile,
        employee_id: employeeId.trim(),
      });
      const { token, user } = response.data;
      const destination = getLoginDestination(user, mode === 'login' ? accountType : 'employee');

      if (destination.error) {
        toast.error(destination.error);
        return;
      }

      login(token, user);
      toast.success(mode === 'signup' ? 'Account created' : `${user.role === 'admin' ? 'Admin' : 'Employee'} login successful`);
      navigate(destination.path, { replace: true });
    } catch (error) {
      toast.error(getFirebaseAuthErrorMessage(error, 'Invalid or expired OTP'));
    } finally {
      setLoadingAction(null);
    }
  };

  const handleChangeDetails = () => {
    resetOtpStep();
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-center px-4 py-8">
      <section className="grid overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-[0.9fr_1.1fr]">
        <aside className="border-b border-slate-200 bg-slate-50 p-6 dark:border-slate-800 dark:bg-slate-950 lg:border-b-0 lg:border-r">
          <h1 className="text-2xl font-semibold text-slate-950 dark:text-white">Office Attendance</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {mode === 'signup'
              ? 'Create an employee account with Firebase OTP.'
              : 'Choose the account type first, then verify with Firebase OTP.'}
          </p>

          <div className="mt-6 space-y-3">
            {accountTypeOptions.map((profileKey) => {
              const profile = accountProfiles[profileKey];

              return (
                <button
                  key={profileKey}
                  type="button"
                  onClick={() => handleAccountTypeChange(profileKey)}
                  className={`w-full rounded-lg border-2 p-4 text-left transition ${
                    accountType === profileKey
                      ? profile.tone
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold">
                      {profile.label} {mode === 'signup' ? 'sign up' : 'login'}
                    </span>
                  </span>
                  <span className="mt-1 block text-sm">{mode === 'signup' ? profile.signupDescription : profile.description}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-6 rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            <p className="font-semibold text-slate-900 dark:text-white">How access works</p>
            {mode === 'signup' ? (
              <p className="mt-2">Sign up creates an employee profile after Firebase verifies the phone number.</p>
            ) : (
              <p className="mt-2">
                Login accepts existing employee and admin profiles. The server checks your verified phone number, employee ID, and
                Firestore role.
              </p>
            )}
          </div>
        </aside>

        <div className="p-6">
          <h2 className="text-xl font-semibold text-slate-950 dark:text-white">
            {mode === 'signup' ? `${activeProfile.label} Sign Up` : `${activeProfile.label} Login`}
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {mode === 'signup'
              ? signupRoleStatus.message
              : `Continue as ${activeProfile.label.toLowerCase()} with mobile number and employee ID.`}
          </p>

          {isSignedIn ? (
            <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
              <p className="font-semibold">You are currently signed in as {user.role}.</p>
              <p className="mt-1">Switch accounts before testing a different role.</p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={handleContinueSession}
                  className="rounded-md bg-amber-600 px-3 py-2 font-semibold text-white transition hover:bg-amber-700"
                >
                  Continue
                </button>
                <button
                  type="button"
                  onClick={handleSwitchAccount}
                  className="rounded-md border border-amber-300 px-3 py-2 font-semibold text-amber-800 transition hover:bg-amber-100"
                >
                  Switch account
                </button>
              </div>
            </div>
          ) : null}

          <div className="mt-6 grid grid-cols-2 rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => handleModeChange('login')}
              className={`rounded-md px-3 py-2 text-sm font-semibold ${
                mode === 'login'
                  ? 'bg-white text-blue-700 shadow-sm dark:bg-slate-800 dark:text-blue-200'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('signup')}
              className={`rounded-md px-3 py-2 text-sm font-semibold ${
                mode === 'signup'
                  ? 'bg-white text-blue-700 shadow-sm dark:bg-slate-800 dark:text-blue-200'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Sign up
            </button>
          </div>

          <div id="recaptcha-container" className="mt-4" />

          {step === 'details' ? (
            <form onSubmit={handleSendOtp} className="mt-6">
              {mode === 'signup' ? (
                <>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300" htmlFor="name">
                    Name
                  </label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    placeholder="Meera Shah"
                    required
                  />
                </>
              ) : null}

              <label
                className={`${mode === 'signup' ? 'mt-4 ' : ''}block text-sm font-medium text-slate-700 dark:text-slate-300`}
                htmlFor="mobile"
              >
                Mobile number
              </label>
              <input
                id="mobile"
                name="mobile"
                type="tel"
                value={mobile}
                onChange={(event) => setMobile(event.target.value)}
                className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                placeholder={activeProfile.mobilePlaceholder}
                required
              />

              <label className="mt-4 block text-sm font-medium text-slate-700 dark:text-slate-300" htmlFor="employeeId">
                Employee ID
              </label>
              <input
                id="employeeId"
                name="employeeId"
                type="text"
                value={employeeId}
                onChange={(event) => setEmployeeId(event.target.value.toUpperCase())}
                className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                placeholder={activeProfile.employeeIdPlaceholder}
                required
              />

              <button
                type="submit"
                disabled={isSending}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-md bg-blue-600 px-4 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:bg-blue-300"
              >
                {isSending ? <LoadingSpinner /> : null}
                {isSending ? 'Sending OTP' : `${submitLabel} with OTP`}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="mt-6">
              <div className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-700 dark:border-blue-500/40 dark:bg-blue-500/10 dark:text-blue-200">
                OTP expires in <span className="font-semibold">{countdownLabel}</span>
              </div>

              <label className="mt-4 block text-sm font-medium text-slate-700 dark:text-slate-300" htmlFor="otp">
                OTP
              </label>
              <input
                id="otp"
                name="otp"
                type="text"
                inputMode="numeric"
                value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2 text-center text-2xl font-semibold outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                placeholder="000000"
                required
              />

              <button
                type="submit"
                disabled={isVerifying || otp.length !== 6}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-md bg-green-600 px-4 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:bg-green-300"
              >
                {isVerifying ? <LoadingSpinner /> : null}
                {isVerifying ? 'Verifying' : `Verify ${activeProfile.label} OTP`}
              </button>

              <div className="mt-4 flex items-center justify-between gap-3 text-sm">
                <button type="button" onClick={handleChangeDetails} className="font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
                  Change details
                </button>
                {canResend ? (
                  <button
                    type="button"
                    onClick={sendOtpRequest}
                    disabled={isSending}
                    className="font-semibold text-blue-600 hover:text-blue-700 disabled:text-blue-300"
                  >
                    {isSending ? 'Sending OTP' : 'Resend OTP'}
                  </button>
                ) : null}
              </div>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
