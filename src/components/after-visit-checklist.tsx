import { DoctorAdvice } from "@/components/doctor-advice";
import { FollowUpAppointments } from "@/components/follow-up-appointments";
import { VisitQuestions } from "@/components/visit-questions";

export function AfterVisitChecklist({ userId }: { userId: string }) {
  return (
    <div className="space-y-6">
      <FollowUpAppointments userId={userId} />
      <DoctorAdvice userId={userId} />
      <VisitQuestions userId={userId} />
    </div>
  );
}
