import { setAuthToken, getActiveSchoolId, setActiveSchool, clearActiveSchool } from '@/lib/api/client';

export const canUpdateTokenInPlace = true;
export const canSwitchSchoolInPlace = true;

export async function persistNewToken(token: string): Promise<boolean> {
  await setAuthToken(token);
  return true;
}

export async function getMonitoredSchoolId(): Promise<string | null> {
  return (await getActiveSchoolId()) ?? null;
}

export async function switchMonitoredSchool(
  schoolId: string | null,
  schoolName: string | null
): Promise<boolean> {
  if (!schoolId) {
    await clearActiveSchool();
    return true;
  }
  await setActiveSchool(schoolId, schoolName ?? null);
  return true;
}