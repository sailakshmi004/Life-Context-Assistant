/**
 * Cross-component notification sync.
 *
 * The header badge and the notifications page are independent client
 * components. When one of them changes read state, it dispatches this event so
 * the others refetch immediately instead of waiting for the polling interval.
 */

export const NOTIFICATIONS_CHANGED_EVENT = "awarely:notifications-changed";

export function notifyNotificationsChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
}
