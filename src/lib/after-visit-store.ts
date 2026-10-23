import { supabase } from "@/integrations/supabase/client";
import { adviceSchema, appointmentSchema, questionSchema, type Advice, type Appointment, type AppointmentForm, type VisitQuestion } from "./after-visit";

// Rows are scoped to the signed-in user by row-level security; user_id defaults to the caller.

export async function listAppointments(): Promise<Appointment[]> {
  const { data, error } = await supabase
    .from("care_appointments")
    .select("id,appointment_date,appointment_time,institution,doctor,purpose")
    .order("appointment_date");
  if (error) throw new Error("Your appointments could not be loaded. Please try again.");
  return (data ?? []).map((a) => ({ ...a, appointment_time: a.appointment_time ? a.appointment_time.slice(0, 5) : null }));
}

export async function addAppointment(form: AppointmentForm) {
  const row = appointmentSchema.parse(form);
  const { error } = await supabase.from("care_appointments").insert(row);
  if (error) throw new Error("The appointment could not be saved. Please try again.");
}

export async function removeAppointment(id: string) {
  const { error } = await supabase.from("care_appointments").delete().eq("id", id);
  if (error) throw new Error("The appointment could not be removed. Please try again.");
}

export async function listAdvice(): Promise<Advice[]> {
  const { data, error } = await supabase.from("doctor_advice").select("id,advice,created_at").order("created_at");
  if (error) throw new Error("Your doctor's advice could not be loaded. Please try again.");
  return data ?? [];
}

export async function addAdvice(text: string) {
  const advice = adviceSchema.parse(text);
  const { error } = await supabase.from("doctor_advice").insert({ advice });
  if (error) throw new Error("The advice could not be saved. Please try again.");
}

export async function removeAdvice(id: string) {
  const { error } = await supabase.from("doctor_advice").delete().eq("id", id);
  if (error) throw new Error("The advice could not be removed. Please try again.");
}

export async function listQuestions(): Promise<VisitQuestion[]> {
  const { data, error } = await supabase.from("visit_questions").select("id,question,answered,answered_at,created_at").order("created_at");
  if (error) throw new Error("Your questions could not be loaded. Please try again.");
  return data ?? [];
}

export async function addQuestion(text: string) {
  const question = questionSchema.parse(text);
  const { error } = await supabase.from("visit_questions").insert({ question });
  if (error) throw new Error("The question could not be saved. Please try again.");
}

export async function setQuestionAnswered(id: string, answered: boolean) {
  const { error } = await supabase
    .from("visit_questions")
    .update({ answered, answered_at: answered ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) throw new Error("The question could not be updated. Please try again.");
}

export async function removeQuestion(id: string) {
  const { error } = await supabase.from("visit_questions").delete().eq("id", id);
  if (error) throw new Error("The question could not be removed. Please try again.");
}

export async function clearAnsweredQuestions() {
  const { error } = await supabase.from("visit_questions").delete().eq("answered", true);
  if (error) throw new Error("Answered questions could not be cleared. Please try again.");
}
