import type { Metadata } from "next";

import { OfflineClient } from "./offline-client";

export const metadata: Metadata = {
  title: "آفلاین هستید",
};

export default function OfflinePage() {
  return <OfflineClient />;
}
