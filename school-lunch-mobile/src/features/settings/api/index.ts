import { apiClient, ApiResponse } from '@/lib/api/client';
import type {
  ChangePasswordResult,
  CreateSchoolPayload,
  CreateStaffPayload,
  SafeUser,
  School,
  SchoolStatus,
  UpdateStaffPayload,
} from '../types';

export async function getCurrentUserProfile(): Promise<ApiResponse<SafeUser>> {
  return apiClient<SafeUser>('/auth/me');
}

export async function changeOwnPassword(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<ApiResponse<ChangePasswordResult>> {
  return apiClient<ChangePasswordResult>('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function sendEmailVerificationOtp(): Promise<ApiResponse<unknown>> {
  return apiClient<unknown>('/auth/send-verification-otp', {
    method: 'POST',
  });
}

export async function verifyEmailOtp(code: string): Promise<ApiResponse<SafeUser>> {
  return apiClient<SafeUser>('/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export async function listStaffUsers(): Promise<ApiResponse<SafeUser[]>> {
  return apiClient<SafeUser[]>('/auth/users');
}

export async function createStaffUser(
  payload: CreateStaffPayload
): Promise<ApiResponse<SafeUser>> {
  return apiClient<SafeUser>('/auth/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateStaffUser(
  id: string,
  payload: UpdateStaffPayload
): Promise<ApiResponse<SafeUser>> {
  return apiClient<SafeUser>(`/auth/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function getMySchool(): Promise<ApiResponse<School | null>> {
  return apiClient<School | null>('/schools/me');
}

export async function listSchools(): Promise<ApiResponse<School[]>> {
  return apiClient<School[]>('/schools');
}

export async function createSchool(
  payload: CreateSchoolPayload
): Promise<ApiResponse<School>> {
  return apiClient<School>('/schools', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateSchoolStatus(
  id: string,
  status: SchoolStatus
): Promise<ApiResponse<School>> {
  return apiClient<School>(`/schools/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}