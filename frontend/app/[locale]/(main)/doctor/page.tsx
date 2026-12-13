import { DoctorWorkspace } from "@/src/features/doctor/ui/DoctorWorkspace";
import RoleGate from "@/src/features/auth/ui/RoleGate";

export default function DoctorPage() {
  return (
    <RoleGate role="doctor">
      <main className="mx-auto min-h-screen max-w-6xl bg-slate-50/50 px-4 pb-16 pt-24 sm:px-6 lg:px-8">
        <DoctorWorkspace />
      </main>
    </RoleGate>
  );
}
