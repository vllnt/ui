/** Browser API exposed by the axe script injected in accessibility tests. */
interface Window {
  axe: Pick<typeof import("axe-core"), "run">;
}
