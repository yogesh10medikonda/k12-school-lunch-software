import { apiClient, AppApiError } from '@/lib/api-client';

export interface OnboardingPayload {
  schoolName: string;
  country: string;
  schoolType: string;
  gradeRange: string;
  approxStudents: number;
  mealsPerDay: string;
  goals: string[];
  contactName: string;
  email: string;
  phone?: string;
  consent: boolean;
}

export type OnboardingStatus =
  | 'New'
  | 'Contacted'
  | 'Approved'
  | 'Rejected'
  | 'Done';

export type EditableOnboardingStatus =
  | 'New'
  | 'Contacted'
  | 'Rejected'
  | 'Done';

export interface OnboardingRequestRecord {
  _id: string;
  schoolName: string;
  country: string;
  schoolType: string;
  gradeRange: string;
  approxStudents: number;
  mealsPerDay: string;
  goals: string[];
  contactName: string;
  email: string;
  phone?: string;
  consent: boolean;
  status: OnboardingStatus;
  approvedAt?: string | null;
  provisionedUserId?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface ApproveOnboardingResult {
  request: OnboardingRequestRecord;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    isActive: boolean;
    emailVerified: boolean;
  };
  emailSent: boolean;
  emailNote: string;
}

export interface ResendInviteResult {
  emailSent: boolean;
  emailNote: string;
}

export async function submitOnboarding(payload: OnboardingPayload) {
  return apiClient<unknown>('/onboarding/requests', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function listOnboardingRequests() {
  return apiClient<OnboardingRequestRecord[]>('/onboarding/requests');
}

export async function updateOnboardingStatus(
  id: string,
  status: EditableOnboardingStatus
) {
  return apiClient<OnboardingRequestRecord>(
    `/onboarding/requests/${id}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }
  );
}

export async function approveOnboardingRequest(id: string) {
  return apiClient<ApproveOnboardingResult>(
    `/onboarding/requests/${id}/approve`,
    {
      method: 'POST',
    }
  );
}

export async function resendOnboardingInvite(id: string) {
  return apiClient<ResendInviteResult>(
    `/onboarding/requests/${id}/resend-invite`,
    {
      method: 'POST',
    }
  );
}

export { AppApiError };