export type MealEligibility = 'free' | 'reduced' | 'paid' | 'not_eligible';
export type StudentStatus = 'Active' | 'Inactive';

export const MEAL_ELIGIBILITY_OPTIONS: {
  label: string;
  value: MealEligibility;
}[] = [
  { label: 'Free', value: 'free' },
  { label: 'Reduced', value: 'reduced' },
  { label: 'Paid', value: 'paid' },
  { label: 'Not Eligible', value: 'not_eligible' },
];

export const STUDENT_STATUSES: StudentStatus[] = ['Active', 'Inactive'];

export interface Student {
  _id: string;
  name: string;
  studentId: string;
  grade: string;
  class: string;
  dateOfBirth?: string | null;
  mealEligibility: MealEligibility;
  dietaryRestrictions: string[];
  allergies: string[];
  status: StudentStatus;
  createdAt?: string;
  updatedAt?: string;
}

export type StudentInput = Omit<Student, '_id' | 'createdAt' | 'updatedAt'>;

export interface ListStudentsParams {
  page?: number;
  limit?: number;
  search?: string;
  sort?: string;
  grade?: string;
  class?: string;
  status?: StudentStatus;
  dietary?: string;
  mealEligibility?: MealEligibility;
}
