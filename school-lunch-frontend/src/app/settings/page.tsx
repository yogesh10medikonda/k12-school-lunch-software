'use client';

import * as React from 'react';
import { ShieldCheck, Users, CheckCircle2 } from 'lucide-react';
import { useRole, UserRole } from '@/lib/auth/roles';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

const STAFF_ROLES: UserRole[] = [
  'Administrator',
  'Nutritionist',
  'Inventory Manager',
  'Kitchen Staff',
];

export default function SettingsPage() {
  const { usersByRole, updateStaffAccount, currentUser } = useRole();
  const [savedRole, setSavedRole] = React.useState<UserRole | null>(null);

  const [drafts, setDrafts] = React.useState<
    Record<UserRole, { name: string; email: string; pin: string }>
  >(() => ({
    Administrator: {
      name: usersByRole.Administrator.name,
      email: usersByRole.Administrator.email,
      pin: usersByRole.Administrator.pin || '1234',
    },
    Nutritionist: {
      name: usersByRole.Nutritionist.name,
      email: usersByRole.Nutritionist.email,
      pin: usersByRole.Nutritionist.pin || '1234',
    },
    'Inventory Manager': {
      name: usersByRole['Inventory Manager'].name,
      email: usersByRole['Inventory Manager'].email,
      pin: usersByRole['Inventory Manager'].pin || '1234',
    },
    'Kitchen Staff': {
      name: usersByRole['Kitchen Staff'].name,
      email: usersByRole['Kitchen Staff'].email,
      pin: usersByRole['Kitchen Staff'].pin || '1234',
    },
  }));

  React.useEffect(() => {
    setDrafts({
      Administrator: {
        name: usersByRole.Administrator.name,
        email: usersByRole.Administrator.email,
        pin: usersByRole.Administrator.pin || '1234',
      },
      Nutritionist: {
        name: usersByRole.Nutritionist.name,
        email: usersByRole.Nutritionist.email,
        pin: usersByRole.Nutritionist.pin || '1234',
      },
      'Inventory Manager': {
        name: usersByRole['Inventory Manager'].name,
        email: usersByRole['Inventory Manager'].email,
        pin: usersByRole['Inventory Manager'].pin || '1234',
      },
      'Kitchen Staff': {
        name: usersByRole['Kitchen Staff'].name,
        email: usersByRole['Kitchen Staff'].email,
        pin: usersByRole['Kitchen Staff'].pin || '1234',
      },
    });
  }, [usersByRole]);

  const handleSaveRole = (role: UserRole) => {
    updateStaffAccount(role, drafts[role]);
    setSavedRole(role);
    setTimeout(() => setSavedRole(null), 2500);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
          School Settings & Staff Role Registration
        </h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Manage {currentUser.schoolName} staff logins for Nutritionist, Inventory Manager, and Kitchen Staff.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {STAFF_ROLES.map((role) => {
          const profile = usersByRole[role];
          const form = drafts[role];
          return (
            <Card key={role} className="bg-white/95">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {role === 'Administrator' ? (
                      <ShieldCheck className="w-5 h-5 text-emerald-700" />
                    ) : (
                      <Users className="w-5 h-5 text-slate-600" />
                    )}
                    <div>
                      <h2 className="font-bold text-sm text-slate-900">{role}</h2>
                      <p className="text-[11px] text-slate-500">{profile.badgeText}</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                    {role === 'Administrator' ? 'Full Access' : 'Role Restricted'}
                  </span>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Staff Name</label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [role]: { ...prev[role], name: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <label className="block font-semibold text-slate-700 mb-1">Login Email</label>
                      <input
                        type="email"
                        value={form.email}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [role]: { ...prev[role], email: e.target.value },
                          }))
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Login PIN</label>
                      <input
                        type="text"
                        maxLength={8}
                        value={form.pin}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [role]: { ...prev[role], pin: e.target.value },
                          }))
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  {savedRole === role ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" /> Credentials saved
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400">Active on /login</span>
                  )}

                  <Button size="sm" onClick={() => handleSaveRole(role)}>
                    Save {role}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
