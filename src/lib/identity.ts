/** Reserved identity for activity created without a signed-in account. */
export const GUEST_USERNAME = "guest";
export const GUEST_DISPLAY_NAME = "Guest creator";

export function isGuestUsername(username?: string | null) {
  return (username ?? "").toLowerCase() === GUEST_USERNAME;
}
