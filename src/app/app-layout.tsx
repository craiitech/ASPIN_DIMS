"use client";

import { useEffect, useRef } from "react";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { useToast } from "@/hooks/use-toast";
import { AppLayout as MainAppLayout } from "@/components/app-layout";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const isOnline = useOnlineStatus();
  const { toast } = useToast();
  const firstLoad = useRef(true);

  useEffect(() => {
    // Skip the notification on the very first render
    if (firstLoad.current) {
      firstLoad.current = false;
      return;
    }

    if (!isOnline) {
      toast({
        title: "You are offline",
        description: "The app is now running in offline mode. Changes will be saved locally.",
        duration: 3000,
      });
    } else {
       toast({
        title: "You are back online",
        description: "Your connection has been restored.",
        duration: 3000,
      });
    }
  }, [isOnline, toast]);
  
  return (
    <MainAppLayout>
      <main className="flex-1 overflow-auto page-transition">{children}</main>
    </MainAppLayout>
  )
}
