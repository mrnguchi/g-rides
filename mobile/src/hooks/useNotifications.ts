import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import { authenticatedRequest } from "../services/auth";
import type { AppNotification } from "../types/notification";

export type InboxNotice = {
  id: string;
  kind: string;
  title: string;
  body: string;
  rentalId: string;
  workspace: "owner" | "renter";
  readAt: string | null;
  createdAt: string;
};
type Target = {
  rentalId: string;
  workspace: "owner" | "renter";
  notificationId?: string;
};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function notificationTarget(
  data: Record<string, unknown>,
): Target | undefined {
  if (
    typeof data.rentalId !== "string" ||
    !uuid.test(data.rentalId) ||
    !["owner", "renter"].includes(String(data.workspace))
  )
    return;
  return {
    rentalId: data.rentalId,
    workspace: data.workspace as Target["workspace"],
    notificationId:
      typeof data.notificationId === "string" && uuid.test(data.notificationId)
        ? data.notificationId
        : undefined,
  };
}
export function useNotifications(
  userId: string | undefined,
  onOpen: (target: Target) => Promise<void>,
  onRefresh: () => Promise<void>,
) {
  const [items, setItems] = useState<InboxNotice[]>([]);
  const [pushStatus, setPushStatus] = useState("");
  const [error, setError] = useState("");
  const callbacks = useRef({ onOpen, onRefresh });
  callbacks.current = { onOpen, onRefresh };
  const deviceId = useRef<string | undefined>(undefined);
  const currentUser = useRef(userId);
  currentUser.current = userId;
  const inboxRequest = useRef<string | undefined>(undefined);
  const inboxGeneration = useRef(0);
  const lastInboxFetch = useRef({ userId, at: 0 });
  const refresh = useCallback(async (force = true) => {
    if (!userId) return;
    if (inboxRequest.current === userId) return;
    if (!force && lastInboxFetch.current.userId === userId && Date.now() - lastInboxFetch.current.at < 120000) return;
    inboxRequest.current = userId;
    const generation = inboxGeneration.current;
    try {
      const result = await authenticatedRequest<{ items: InboxNotice[] }>(
        "?limit=50",
        undefined,
        { resource: "notifications" },
      );
      if (currentUser.current !== userId || generation !== inboxGeneration.current) return;
      lastInboxFetch.current = { userId, at: Date.now() };
      setItems(result.items);
      setError("");
    } catch {
      if (currentUser.current === userId && generation === inboxGeneration.current) setError("Unable to update notifications. Try again when connected.");
    } finally {
      if (generation === inboxGeneration.current && inboxRequest.current === userId) inboxRequest.current = undefined;
    }
  }, [userId]);
  const read = async (id: string) => {
    await authenticatedRequest(`${id}/read`, {}, { resource: "notifications" });
    setItems((rows) =>
      rows.map((item) =>
        item.id === id ? { ...item, readAt: new Date().toISOString() } : item,
      ),
    );
  };
  const open = async (target: Target) => {
    try {
      // The destination re-fetches the rental with backend ownership checks.
      await callbacks.current.onOpen(target);
      if (target.notificationId) await read(target.notificationId);
    } catch {
      setError("Unable to open this booking. Refresh and try again.");
    }
  };
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    inboxGeneration.current++;
    inboxRequest.current = undefined;
    lastInboxFetch.current = { userId, at: 0 };
    setItems([]); setError(''); setPushStatus(''); deviceId.current = undefined;
    if (!userId) return;
    let disposed = false;
    let registering = false;
    let registeredAt = 0;
    const subscriptions: { remove(): void }[] = [];
    const seen = new Set<string>();
    void refresh();
    // Avoid loading unsupported native notification APIs inside Expo Go.
    const supported =
      Platform.OS !== "web" &&
      Constants.appOwnership !== "expo" &&
      Device.isDevice;
    const notifications: typeof import("expo-notifications") | undefined =
      supported ? require("expo-notifications") : undefined;
    if (notifications) {
      notifications.setNotificationHandler({
        handleNotification: async (n) => {
          const id = String(
            n.request.content.data?.notificationId ?? n.request.identifier,
          );
          const duplicate = seen.has(id);
          seen.add(id);
          return {
            shouldShowBanner: !duplicate,
            shouldShowList: !duplicate,
            shouldPlaySound: !duplicate,
            shouldSetBadge: false,
          };
        },
      });
    } else
      setPushStatus(
        "Push alerts aren’t available in this app version. Your updates still appear here.",
      );
    const register = async (force = false) => {
      if (!notifications || registering || disposed) return;
      if (!force && Date.now() - registeredAt < 10 * 60 * 1000) return;
      registering = true;
      try {
        if (Platform.OS === "android")
          await notifications.setNotificationChannelAsync("default", {
            name: "Booking updates",
            importance: notifications.AndroidImportance.HIGH,
          });
        let permission = await notifications.getPermissionsAsync();
        if (!permission.granted && permission.canAskAgain)
          permission = await notifications.requestPermissionsAsync();
        if (!permission.granted) {
          if (deviceId.current)
            await authenticatedRequest(
              `devices/${deviceId.current}`,
              undefined,
              { resource: "notifications", method: "DELETE" },
            );
          setPushStatus(
            "Notifications are off. Enable them in your phone settings.",
          );
          return;
        }
        const projectId =
          Constants.expoConfig?.extra?.eas?.projectId ??
          Constants.easConfig?.projectId;
        if (!projectId) {
          setPushStatus("Expo project setup is incomplete.");
          return;
        }
        const token = await notifications.getExpoPushTokenAsync({ projectId });
        if (disposed) return;
        const device = await authenticatedRequest<{ id: string }>(
          "devices",
          { token: token.data, enabled: true },
          { resource: "notifications" },
        );
        if (disposed) return;
        registeredAt = Date.now();
        deviceId.current = device.id;
        setPushStatus("Push notifications enabled.");
      } catch {
        if (!disposed)
          setPushStatus(
            "Push registration will retry when the app reconnects.",
          );
      } finally {
        registering = false;
      }
    };
    const response = (
      value: import("expo-notifications").NotificationResponse,
    ) => {
      if (disposed) return;
      const target = notificationTarget(
        value.notification.request.content.data ?? {},
      );
      if (target) void openRef.current(target);
      void notifications?.clearLastNotificationResponseAsync();
    };
    if (notifications) {
      subscriptions.push(
        notifications.addNotificationReceivedListener(() => {
          void refresh();
          void callbacks.current.onRefresh();
        }),
      );
      subscriptions.push(
        notifications.addNotificationResponseReceivedListener(response),
      );
      subscriptions.push(
        notifications.addPushTokenListener(() => void register(true)),
      );
      void notifications
        .getLastNotificationResponseAsync()
        .then((value) => {
          if (value) response(value);
        })
        .catch(() => {});
    }
    void register();
    subscriptions.push(
      AppState.addEventListener("change", (value) => {
        if (value === "active") {
          void register();
          void refresh(false);
        }
      }),
    );
    const timer = setInterval(() => {
      if (AppState.currentState === "active") {
        void refresh(false);
        void register();
      }
    }, 120000);
    return () => {
      disposed = true;
      clearInterval(timer);
      subscriptions.forEach((s) => s.remove());
    };
  }, [userId, refresh]);
  const unread = items.filter((item) => !item.readAt).length;
  const view: AppNotification[] = items.map((item) => ({
    id: item.id,
    kind: "booking",
    title: item.title,
    message: item.body,
    read: !!item.readAt,
    timeLabel: new Date(item.createdAt).toLocaleDateString(),
    destination: "activity",
    actionLabel: "View booking",
  }));
  return {
    items,
    view,
    unread,
    pushStatus,
    error,
    refresh,
    read,
    open,
    markAll: async () => {
      try {
        for (const item of items.filter((i) => !i.readAt)) await read(item.id);
      } catch {
        setError("Unable to mark notifications read.");
      }
    },
    openNotice: (id: string) => {
      const item = items.find((i) => i.id === id);
      if (item)
        void open({
          rentalId: item.rentalId,
          workspace: item.workspace,
          notificationId: id,
        });
    },
  };
}
