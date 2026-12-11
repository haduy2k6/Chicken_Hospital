import { DoctorWorkspace } from "@/src/features/doctor/ui/DoctorWorkspace";
import RoleGate from "@/src/features/auth/ui/RoleGate";

export default function DoctorPage() {
  return (
    <RoleGate role="doctor">
      <main className="min-h-screen bg-slate-50/50 px-4 pb-16 pt-24 sm:px-6 lg:px-8 max-w-6xl mx-auto">
        <DoctorWorkspace />
      </main>
    </RoleGate>
  );
}
