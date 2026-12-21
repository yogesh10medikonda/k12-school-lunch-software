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

export interface OnboardingSubmitResult {
  received: boolean;
  email?: string;
  adminNotified?: boolean;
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
  rejectionReason?: string | null;
  adminAlertSentAt?: string | null;
  adminAlertError?: string | null;
  approvedAt?: string | null;
  provisionedUserId?: string | null;
  schoolId?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface ApproveOnboardingResult {
  request: OnboardingRequestRecord;
  school?: {
    _id: string;
    name: string;
    slug: string;
    status: string;
  };
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    schoolId?: string | null;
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
  return apiClient<OnboardingSubmitResult>('/onboarding/requests', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function listOnboardingRequests() {
  return apiClient<OnboardingRequestRecord[]>('/onboarding/requests');
}

export async function updateOnboardingStatus(
  id: string,
  status: EditableOnboardingStatus,
  rejectionReason?: string
) {
  return apiClient<OnboardingRequestRecord>(
    `/onboarding/requests/${id}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status, ...(rejectionReason ? { rejectionReason } : {}) }),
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

export async function deleteOnboardingRequest(id: string) {
  return apiClient<{ id: string }>(`/onboarding/requests/${id}`, {
    method: 'DELETE',
  });
}

export { AppApiError };