// Launch data shared by the calendar, the full calendar and the timeline.
import { useRemote } from "../../hooks/useRemote";
import { fetchSpaceEvents, Launch } from "../../services/api";
import { launchKind } from "./launchKind";

export const LAUNCH_SOURCE = { href: "https://thespacedevs.com/llapi", name: "Launch Library 2 (The Space Devs)" };

const describe = (launch: Launch) => ({
  title: launch.mission ?? "Unnamed launch",
  when: launch.launch_time,
  provider: launch.provider,
  rocket: launch.rocket,
  pad: launch.launch_pad,
  location: launch.location,
  ...launchKind(launch.mission ?? ""),
});

/** Upcoming launches, ready to display. `key` names the saved copy kept in the browser. */
export function useLaunches(limit: number, key: string, refreshMs?: number) {
  const { data, ...state } = useRemote(() => fetchSpaceEvents(limit), key, refreshMs);
  return { launches: (data ?? []).map(describe), ...state };
}
