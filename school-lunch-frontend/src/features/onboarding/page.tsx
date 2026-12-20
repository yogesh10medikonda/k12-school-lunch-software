'use client';

import * as React from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Leaf,
  ShieldCheck,
  Sprout,
  UserCheck,
  UtensilsCrossed,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import PublicShell from '@/components/PublicShell';

import {
  onboardingSchema,
  type OnboardingFormValues,
} from '@/features/onboarding/schemas';

import { submitOnboarding, AppApiError } from '@/features/onboarding/api';

import { useRole } from '@/lib/auth/roles';
import { logProductEvent } from '@/lib/analytics';

const STEPS = ['School', 'Program', 'Administrator'];

const STEP_META = [
  {
    title: 'School Profile',
    subtitle: 'Basic campus details and grade category.',
    icon: Building2,
  },
  {
    title: 'Lunch Program',
    subtitle: 'Daily meal volume and key goals.',
    icon: UtensilsCrossed,
  },
  {
    title: 'Administrator',
    subtitle: 'Primary owner account for staff access.',
    icon: UserCheck,
  },
];

const STEP_FIELDS: (keyof OnboardingFormValues)[][] = [
  ['schoolName', 'country', 'schoolType'],
  ['gradeRange', 'approxStudents', 'mealsPerDay', 'goals'],
  ['contactName', 'email', 'phone', 'consent'],
];

const SCHOOL_TYPES = ['Public', 'Private', 'Charter', 'Other'];

const GRADE_RANGES = ['K-5', '6-8', '9-12', 'K-8', 'K-12'];

const MEALS = [
  'Lunch only',
  'Breakfast and lunch',
  'Breakfast, lunch and snacks',
];

const GOALS = [
  'Plan menus faster',
  'Track nutrition',
  'Control inventory',
  'Reduce food waste',
  'Manage vendors and orders',
];

const DEFAULTS: OnboardingFormValues = {
  schoolName: '',
  country: '',
  schoolType: '',
  gradeRange: '',
  approxStudents: '',
  mealsPerDay: '',
  goals: [],
  contactName: '',
  email: '',
  phone: '',
  consent: false,
};

function extractFieldErrors(details: unknown): Record<string, string> {
  const out: Record<string, string> = {};

  if (Array.isArray(details)) {
    for (const d of details as {
      path?: string;
      field?: string;
      message: string;
    }[]) {
      const key = (d.path ?? d.field ?? '').split('.').pop();

      if (key && !out[key]) {
        out[key] = d.message;
      }
    }
  }

  return out;
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <label className="block text-xs font-semibold text-slate-700">
        {label}
      </label>

      {children}

      {error && (
        <p role="alert" className="break-words text-xs font-medium text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}

function AmbientBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    >
      <div className="absolute -top-28 left-1/2 h-[380px] w-[min(92vw,760px)] -translate-x-1/2 rounded-full bg-gradient-to-r from-emerald-300/35 via-teal-200/30 to-emerald-200/25 blur-3xl" />
      <div className="absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-teal-300/20 blur-3xl" />
      <div className="absolute top-20 -left-24 h-64 w-64 rounded-full bg-emerald-300/20 blur-3xl" />
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(15, 23, 42, 0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(15, 23, 42, 0.04) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
          maskImage:
            'radial-gradient(ellipse 85% 80% at 50% 35%, #000 40%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 85% 80% at 50% 35%, #000 40%, transparent 100%)',
        }}
      />
      <div className="absolute -bottom-16 -right-16 rotate-[-18deg] text-emerald-900/[0.04]">
        <Leaf className="h-96 w-96" strokeWidth={1.1} />
      </div>
      <div className="absolute top-16 -left-12 rotate-12 text-teal-800/[0.035]">
        <Sprout className="h-64 w-64" strokeWidth={1.2} />
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  const toast = useToast();
  const { registerSchoolAdmin } = useRole();

  const [step, setStep] = React.useState(0);

  const {
    register,
    handleSubmit,
    trigger,
    setError,
    getValues,
    watch,
    formState: { errors },
  } = useForm<OnboardingFormValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: DEFAULTS,
  });

  const selectedGoals = (watch('goals') as string[] | undefined) ?? [];

  const mutation = useMutation({
    mutationFn: submitOnboarding,
  });

  const next = async () => {
    const ok = await trigger(STEP_FIELDS[step]);

    if (ok) {
      setStep((s) => s + 1);
    }
  };

  const onSubmit = async (v: OnboardingFormValues) => {
    try {
      await mutation.mutateAsync({
        schoolName: v.schoolName,
        country: v.country,
        schoolType: v.schoolType,
        gradeRange: v.gradeRange,
        approxStudents: Number(v.approxStudents),
        mealsPerDay: v.mealsPerDay,
        goals: v.goals,
        contactName: v.contactName,
        email: v.email,
        phone: v.phone || undefined,
        consent: v.consent,
      });

      registerSchoolAdmin(v.schoolName, v.contactName, v.email, '1234');

      void logProductEvent('sign_up', {
        role: 'Administrator',
        path: '/onboarding',
        meta: {
          school_type: v.schoolType,
          grade_range: v.gradeRange,
          meals_per_day: v.mealsPerDay,
          approx_students: Number(v.approxStudents),
          goal_count: v.goals.length,
        },
      });
    } catch (error) {
      if (error instanceof AppApiError) {
        if (error.statusCode === 400) {
          const fields = extractFieldErrors(error.details);
          const keys = Object.keys(fields);

          if (keys.length) {
            keys.forEach((k) =>
              setError(k as keyof OnboardingFormValues, {
                type: 'server',
                message: fields[k],
              })
            );

            return;
          }
        }

        if (error.statusCode === 409) {
          setError('email', {
            type: 'server',
            message: error.message,
          });

          return;
        }

        toast.error('Could not submit', error.message);
        return;
      }

      toast.error(
        'Network error',
        'Unable to reach the server. Please try again.'
      );
    }
  };

  // Successful onboarding screen.
  if (mutation.isSuccess) {
    return (
      <PublicShell>
        <section className="relative w-full overflow-x-clip bg-gradient-to-b from-emerald-50/90 via-[#f4f8f6] to-white px-4 py-16 sm:px-6 sm:py-24">
          <AmbientBackdrop />

          <div className="relative z-10 mx-auto max-w-xl rounded-3xl border border-emerald-200/80 bg-white/95 p-6 text-center shadow-2xl shadow-slate-900/10 backdrop-blur-xl sm:p-10 space-y-5">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-600/20">
              <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
            </div>

            <div className="space-y-2">
              <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700 ring-1 ring-emerald-200/80">
                Setup Complete
              </span>
              <h1 className="break-words text-[clamp(1.5rem,3vw,2rem)] font-extrabold tracking-tight text-slate-900">
                {getValues('schoolName')} Registered!
              </h1>
              <p className="break-words text-sm leading-relaxed text-slate-600">
                <strong>{getValues('contactName')}</strong> (
                <span className="break-all">{getValues('email')}</span>) has been
                registered as the school&apos;s primary{' '}
                <strong>Administrator</strong>. Please proceed to Staff Login to
                access your account.
              </p>
            </div>

            <div className="space-y-2 rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/80 to-teal-50/40 p-5 text-left text-xs text-emerald-950">
              <div className="flex items-center gap-2 text-sm font-bold">
                <ShieldCheck
                  className="h-4 w-4 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                Next Step: Staff Login
              </div>

              <p className="leading-relaxed text-emerald-900/90">
                Sign in using your Administrator account. After logging in, you
                can access School Settings and register your Nutritionist,
                Inventory Manager, and Kitchen Staff accounts.
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-700/20 transition hover:-translate-y-0.5 hover:from-emerald-800 hover:to-teal-800"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                Proceed to Staff Login
              </Link>
              <Link
                href="/"
                className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-emerald-300 hover:text-emerald-800"
              >
                Back to Home
              </Link>
            </div>
          </div>
        </section>
      </PublicShell>
    );
  }

  return (
    <PublicShell>
      <section className="relative w-full overflow-x-clip bg-gradient-to-b from-emerald-50/90 via-[#f4f8f6] to-slate-50 px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
        <AmbientBackdrop />

        <div className="relative z-10 mx-auto grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-slate-200/90 bg-white/95 shadow-2xl shadow-slate-900/10 backdrop-blur-xl lg:grid-cols-12">
          {/* Left Dark Emerald Roadmap Panel */}
          <div className="relative flex min-w-0 flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-6 text-white sm:p-8 lg:col-span-5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  'radial-gradient(rgba(167, 243, 208, 0.35) 1px, transparent 1px)',
                backgroundSize: '26px 26px',
              }}
            />

            <div className="relative z-10 space-y-6">
              <div className="space-y-3">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-200">
                  <Leaf className="h-3 w-3 shrink-0" aria-hidden="true" />
                  School Administrator Setup
                </span>
                <h1 className="break-words text-[clamp(1.6rem,3vw,2.15rem)] font-extrabold leading-tight tracking-tight">
                  Set up your school
                </h1>
                <p className="break-words text-xs sm:text-sm leading-relaxed text-slate-300">
                  Register your campus and primary Administrator account in
                  three short steps. You can invite kitchen, nutrition, and
                  inventory staff right after signing in.
                </p>
              </div>

              {/* Interactive Step Tracker */}
              <ol className="space-y-3">
                {STEP_META.map(({ title, subtitle, icon: Icon }, i) => {
                  const isCurrent = i === step;
                  const isDone = i < step;
                  return (
                    <li
                      key={title}
                      className={`flex items-start gap-3.5 rounded-2xl border p-3.5 transition ${
                        isCurrent
                          ? 'border-emerald-400/50 bg-emerald-500/15'
                          : isDone
                          ? 'border-emerald-500/30 bg-white/[0.06]'
                          : 'border-white/10 bg-white/[0.03] opacity-75'
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                          isDone
                            ? 'bg-emerald-400 text-slate-950'
                            : isCurrent
                            ? 'bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 shadow-lg shadow-emerald-500/20'
                            : 'bg-white/10 text-emerald-200'
                        }`}
                      >
                        {isDone ? (
                          <Check className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                          Step 0{i + 1}
                        </p>
                        <p className="break-words text-sm font-semibold text-white">
                          {title}
                        </p>
                        <p className="break-words text-[11px] text-slate-300">
                          {subtitle}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>

            <div className="relative z-10 mt-8 border-t border-white/10 pt-5 text-xs text-slate-300">
              Already registered your school?{' '}
              <Link
                href="/login"
                className="font-semibold text-emerald-300 underline decoration-emerald-400/50 underline-offset-4 transition hover:text-white"
              >
                Go to Staff Login
              </Link>
            </div>
          </div>

          {/* Right Form Card */}
          <div className="min-w-0 bg-white p-6 sm:p-8 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p
                  aria-live="polite"
                  className="text-xs font-bold uppercase tracking-widest text-emerald-700"
                >
                  Step {step + 1} of {STEPS.length} · {STEPS[step]}
                </p>
                <h2 className="mt-1 break-words text-xl font-bold text-slate-900">
                  {STEP_META[step].title}
                </h2>
              </div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200/80">
                {Math.round(((step + 1) / STEPS.length) * 100)}%
              </span>
            </div>

            {/* Progress Bar */}
            <div className="mt-4 flex gap-2" aria-hidden="true">
              {STEPS.map((s, i) => (
                <div
                  key={s}
                  className={`h-2 flex-1 rounded-full transition-all duration-300 ${
                    i <= step
                      ? 'bg-gradient-to-r from-emerald-600 to-teal-600'
                      : 'bg-slate-200'
                  }`}
                />
              ))}
            </div>

            <form
              onSubmit={handleSubmit(onSubmit)}
              className="mt-7 space-y-5"
            >
              {/* Step 1: School details */}
              {step === 0 && (
                <>
                  <Field
                    label="School name *"
                    error={errors.schoolName?.message}
                  >
                    <Input
                      {...register('schoolName')}
                      placeholder="e.g. Green Valley School"
                      error={errors.schoolName?.message}
                    />
                  </Field>

                  <Field
                    label="Country or region *"
                    error={errors.country?.message}
                  >
                    <Input
                      {...register('country')}
                      placeholder="e.g. India"
                      error={errors.country?.message}
                    />
                  </Field>

                  <Field
                    label="School type *"
                    error={errors.schoolType?.message}
                  >
                    <Select
                      {...register('schoolType')}
                      error={errors.schoolType?.message}
                    >
                      <option value="" disabled>
                        Select type
                      </option>

                      {SCHOOL_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </>
              )}

              {/* Step 2: Program details */}
              {step === 1 && (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field
                      label="Grade range *"
                      error={errors.gradeRange?.message}
                    >
                      <Select
                        {...register('gradeRange')}
                        error={errors.gradeRange?.message}
                      >
                        <option value="" disabled>
                          Select range
                        </option>

                        {GRADE_RANGES.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </Select>
                    </Field>

                    <Field
                      label="Approximate number of students *"
                      error={errors.approxStudents?.message}
                    >
                      <Input
                        {...register('approxStudents')}
                        inputMode="numeric"
                        placeholder="e.g. 400"
                        error={errors.approxStudents?.message}
                      />
                    </Field>
                  </div>

                  <Field
                    label="Meals served per day *"
                    error={errors.mealsPerDay?.message}
                  >
                    <Select
                      {...register('mealsPerDay')}
                      error={errors.mealsPerDay?.message}
                    >
                      <option value="" disabled>
                        Select
                      </option>

                      {MEALS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </Select>
                  </Field>

                  <Field label="Main goals *" error={errors.goals?.message}>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {GOALS.map((g) => {
                        const checked = selectedGoals.includes(g);
                        return (
                          <label
                            key={g}
                            className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-3 text-sm font-medium transition ${
                              checked
                                ? 'border-emerald-500 bg-emerald-50/80 text-emerald-950 ring-2 ring-emerald-500/15'
                                : 'border-slate-200 bg-slate-50/60 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/30'
                            }`}
                          >
                            <input
                              type="checkbox"
                              value={g}
                              {...register('goals')}
                              className="h-4 w-4 shrink-0 accent-emerald-700"
                            />
                            <span className="min-w-0 break-words leading-snug">
                              {g}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </Field>
                </>
              )}

              {/* Step 3: Administrator details */}
              {step === 2 && (
                <>
                  <Field
                    label="Administrator Full Name *"
                    error={errors.contactName?.message}
                  >
                    <Input
                      {...register('contactName')}
                      placeholder="e.g. Eleanor Vance"
                      error={errors.contactName?.message}
                    />
                  </Field>

                  <Field
                    label="Administrator Work Email *"
                    error={errors.email?.message}
                  >
                    <Input
                      {...register('email')}
                      type="email"
                      placeholder="admin@school.edu"
                      error={errors.email?.message}
                    />
                  </Field>

                  <Field
                    label="Phone (optional)"
                    error={errors.phone?.message}
                  >
                    <Input
                      {...register('phone')}
                      type="tel"
                      error={errors.phone?.message}
                    />
                  </Field>

                  <div className="space-y-1.5">
                    <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm leading-snug text-slate-700 transition hover:border-emerald-300">
                      <input
                        type="checkbox"
                        {...register('consent')}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-700"
                      />
                      <span className="min-w-0 break-words">
                        I agree to register as the primary Administrator for
                        this school.
                      </span>
                    </label>

                    {errors.consent && (
                      <p
                        role="alert"
                        className="text-xs font-medium text-rose-600"
                      >
                        {errors.consent.message}
                      </p>
                    )}
                  </div>
                </>
              )}

              {/* Navigation buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep((s) => s - 1)}
                  disabled={step === 0}
                >
                  <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Back
                </Button>

                {step < STEPS.length - 1 ? (
                  <Button type="button" onClick={next}>
                    Next
                    <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    isLoading={mutation.isPending}
                    loadingText="Registering..."
                    disabled={mutation.isPending}
                  >
                    Register School &amp; Admin
                  </Button>
                )}
              </div>
            </form>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
