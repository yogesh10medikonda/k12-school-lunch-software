import { apiClient, ApiResponse } from '@/lib/api/client';
import type {
  ListStudentsParams,
  Student,
  StudentInput,
} from '@/features/students/types';

export async function listStudents(
  params: ListStudentsParams = {}
): Promise<ApiResponse<Student[]>> {
  const sp = new URLSearchParams();
  if (params.page !== undefined) sp.set('page', String(params.page));
  if (params.limit !== undefined) sp.set('limit', String(params.limit));
  if (params.search) sp.set('search', params.search);
  if (params.sort) sp.set('sort', params.sort);
  if (params.grade) sp.set('grade', params.grade);
  if (params.class) sp.set('class', params.class);
  if (params.status) sp.set('status', params.status);
  if (params.dietary) sp.set('dietary', params.dietary);
  if (params.mealEligibility) sp.set('mealEligibility', params.mealEligibility);

  const qs = sp.toString();
  return apiClient<Student[]>(qs ? `/students?${qs}` : '/students');
}

export async function getStudentById(
  id: string
): Promise<ApiResponse<Student>> {
  return apiClient<Student>(`/students/${id}`);
}

export async function createStudent(
  payload: StudentInput
): Promise<ApiResponse<Student>> {
  return apiClient<Student>('/students', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateStudent(
  id: string,
  payload: Partial<StudentInput>
): Promise<ApiResponse<Student>> {
  return apiClient<Student>(`/students/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteStudent(
  id: string
): Promise<ApiResponse<unknown>> {
  return apiClient<unknown>(`/students/${id}`, {
    method: 'DELETE',
  });
}
