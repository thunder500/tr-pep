import { createContext } from "react";

// Shares the unread-message count between the Shell nav badge and the Inbox page,
// so marking a message read updates the badge immediately.
export const InboxContext = createContext<{ unread: number; refreshUnread: () => void }>({
  unread: 0,
  refreshUnread: () => {},
});
