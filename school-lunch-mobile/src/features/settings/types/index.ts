export const USER_ROLES = [
  'Super Admin',
  'Administrator',
  'Nutritionist',
  'Inventory Manager',
  'Kitchen Staff',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const SCHOOL_TYPES = ['Public', 'Private', 'Charter', 'Other'] as const;
export type SchoolType = (typeof SCHOOL_TYPES)[number];

export const GRADE_RANGES = ['K-5', '6-8', '9-12', 'K-8', 'K-12'] as const;
export type GradeRange = (typeof GRADE_RANGES)[number];

export const MEALS_PER_DAY_OPTIONS = [
  'Lunch only',
  'Breakfast and lunch',
  'Breakfast, lunch and snacks',
] as const;
export type MealsPerDay = (typeof MEALS_PER_DAY_OPTIONS)[number];

export type SchoolStatus = 'Active' | 'Suspended';

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  role: UserRole | string;
  schoolId: string | null;
  isActive: boolean;
  emailVerified: boolean;
  lastLoginAt: string | null;
  createdAt: string | null;
}

export interface ChangePasswordResult {
  token: string;
  tokenType: string;
  expiresIn: number;
  user: SafeUser;
}

export interface School {
  _id: string;
  name: string;
  slug: string;
  country: string;
  schoolType: SchoolType;
  gradeRange: GradeRange;
  approxStudents: number;
  mealsPerDay: MealsPerDay;
  goals?: string[];
  status: SchoolStatus;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  userCount?: number;
  activeUserCount?: number;
  createdAt?: string;
}

export interface CreateSchoolPayload {
  name: string;
  country: string;
  schoolType: SchoolType;
  gradeRange: GradeRange;
  approxStudents: number;
  mealsPerDay: MealsPerDay;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
}

export interface CreateStaffPayload {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  schoolId?: string | null;
}

export interface UpdateStaffPayload {
  name?: string;
  role?: UserRole;
  isActive?: boolean;
  password?: string;
}