import { useState, useEffect } from "react";
import { ref, update } from "firebase/database";
import { db } from "../../../services/firebase";
import {
  modalShell,
  mutedCard,
  overlayBackdrop,
  sectionTitle,
  statusVariants,
} from "../theme";

function NotificationsModal({ isOpen, notifications, onClose, currentUser }) {
  const [filter, setFilter] = useState("all");

  const markAllAsRead = async () => {
    try {
      const unreadNotifs = notifications.filter((n) => !n.read);
      for (const notif of unreadNotifs) {
        await update(ref(db, `notifications/${currentUser.uid}/${notif.id}`), {
          read: true,
        });
      }
    } catch (error) {
      console.error("Error marking notifications as read:", error);
    }
  };

  useEffect(() => {
    if (isOpen && notifications.length > 0) {
      // Mark all as read after 2 seconds
      const timer = setTimeout(() => {
        markAllAsRead();
      }, 2000);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, notifications]);

  const deleteNotification = async (notifId) => {
    try {
      await update(ref(db, `notifications/${currentUser.uid}/${notifId}`), {
        deleted: true,
      });
    } catch (error) {
      console.error("Error deleting notification:", error);
    }
  };

  if (!isOpen) return null;

  const filteredNotifications =
    filter === "unread" ? notifications.filter((n) => !n.read) : notifications;

  const getNotificationIcon = (type) => {
    switch (type) {
      case "order_approved":
        return "✅";
      case "order_rejected":
        return "❌";
      case "order_completed":
        return "🎉";
      case "new_order":
        return "🛒";
      default:
        return "🔔";
    }
  };

  const typeStyles = {
    order_approved: statusVariants.approved,
    order_rejected: statusVariants.rejected,
    order_completed: statusVariants.completed,
    new_order: statusVariants.pending,
  };

  return (
    <div className={overlayBackdrop} onClick={onClose}>
      <div
        className={`${modalShell} max-w-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 rounded-t-4xl bg-slate-900 px-6 py-6 text-white shadow-inner shadow-black/20">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className={sectionTitle}>Inbox</p>
              <h2 className="text-2xl font-semibold text-white">
                Notifications
              </h2>
              <p className="mt-1 text-sm text-white/70">
                {notifications.filter((n) => !n.read).length} unread
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 text-white transition hover:bg-white/10"
            >
              ✕
            </button>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setFilter("all")}
              className={`flex-1 px-4 py-2 rounded-lg font-semibold text-sm transition ${
                filter === "all"
                  ? "bg-white text-slate-900"
                  : "bg-white/10 text-white/80 hover:bg-white/20"
              }`}
            >
              All
            </button>
            <button
              onClick={() => setFilter("unread")}
              className={`flex-1 px-4 py-2 rounded-lg font-semibold text-sm transition ${
                filter === "unread"
                  ? "bg-white text-slate-900"
                  : "bg-white/10 text-white/80 hover:bg-white/20"
              }`}
            >
              Unread
              {notifications.filter((n) => !n.read).length > 0 && (
                <span className="ml-2 rounded-full bg-rose-200 px-2 py-0.5 text-xs font-semibold text-rose-700">
                  {notifications.filter((n) => !n.read).length}
                </span>
              )}
            </button>
          </div>
        </div>

        <div className="px-6 py-6">
          {filteredNotifications.length === 0 ? (
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 px-6 py-12 text-center text-slate-500">
              <div className="mb-3 text-4xl">🔔</div>
              <p className="text-slate-800 font-semibold">No notifications</p>
              <p className="text-sm">You're all caught up.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredNotifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`${mutedCard} border-l-4 p-4 text-sm ${
                    typeStyles[notif.type] || "border-slate-100 bg-white"
                  } ${
                    !notif.read ? "border-l-emerald-400" : "border-l-slate-100"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className="text-xl">
                      {getNotificationIcon(notif.type)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-900">
                        {notif.message}
                      </p>
                      {notif.pickupLocation && (
                        <div className="mt-2 space-y-1 text-xs">
                          <p className="text-slate-600">
                            📍 {notif.pickupLocation}
                          </p>
                          <p className="text-slate-600">
                            ⏰ {notif.pickupTime}
                          </p>
                          {notif.pickupNotes && (
                            <p className="text-slate-500">
                              Note: {notif.pickupNotes}
                            </p>
                          )}
                        </div>
                      )}
                      <p className="mt-2 text-xs text-slate-400">
                        {new Date(notif.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <button
                      onClick={() => deleteNotification(notif.id)}
                      className="text-slate-400 transition hover:text-rose-500"
                      title="Delete"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default NotificationsModal;
