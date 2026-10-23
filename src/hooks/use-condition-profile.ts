import { useQuery } from "@tanstack/react-query";
import { getConditionProfile } from "@/lib/pre-existing-conditions";

/** The signed-in user's saved illnesses; shares its cache with the Symptoms illness section. */
export function useConditionProfile(userId: string | null | undefined) {
  return useQuery({ queryKey: ["pre-existing-conditions", userId ?? null], queryFn: getConditionProfile, enabled: !!userId });
}
