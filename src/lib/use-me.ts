import { useSuspenseQuery } from "@tanstack/react-query";
import { meQuery, type Me, type Profile } from "@/lib/data";

/** Current signed-in member. Only use under the /_authenticated/_app gate (profile guaranteed). */
export function useMe(): Me & { profile: Profile } {
  const { data } = useSuspenseQuery(meQuery);
  return data as Me & { profile: Profile };
}
