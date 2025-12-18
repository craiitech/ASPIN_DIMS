
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Dog,
  Home,
  Menu,
  ScanSearch,
  ShieldQuestion,
  Users,
  LogOut,
  Settings,
  LifeBuoy,
  FileText,
  MessageSquareHeart,
  PlusCircle,
  Wifi,
  WifiOff,
} from "lucide-react";
import { doc } from 'firebase/firestore';
import { useState, useEffect, useRef } from 'react';
import dynamic from "next/dynamic";

import { AspinDimsLogo } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { logActivity } from "@/lib/activity-logger";
import { cn } from "@/lib/utils";
import { useDoc, useFirebase, useUser, useMemoFirebase } from "@/firebase";
import { UserProfile } from "@/lib/definitions";
import { FeedbackDialog } from "@/components/feedback-dialog";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "./ui/skeleton";

const NotificationsDropdown = dynamic(() => import("./notifications-dropdown"), { ssr: false });

function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div className="flex items-center gap-2 text-xs text-destructive-foreground bg-destructive/80 px-3 py-1 rounded-full shadow-lg shadow-destructive/30">
      <WifiOff className="h-4 w-4" />
      <span>Offline</span>
    </div>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { firestore } = useFirebase();
  const { user, isUserLoading } = useUser();
  const [isFeedbackDialogOpen, setIsFeedbackDialogOpen] = useState(false);
  
  const userRef = useMemoFirebase(
    () => (firestore && user ? doc(firestore, 'users', user.uid) : null),
    [firestore, user]
  );
  const { data: userProfile, isLoading: isProfileLoading } = useDoc<UserProfile>(userRef);

  const isLoading = isUserLoading || isProfileLoading;
  const isAdmin = userProfile?.role === 'admin';
  const isDogOwner = userProfile?.role === 'dog owner';
  const isBarangayRep = userProfile?.role === 'barangay representative';

  const navItems = [
    { href: "/dashboard", label: "Home", icon: Home, admin: true, owner: true, rep: true },
    { href: "/dogs", label: "Dog Profiles", icon: Dog, admin: false, owner: true, rep: false },
    { href: "/my-incidents", label: "My Incidents", icon: FileText, admin: false, owner: true, rep: false },
    { href: "/admin/register-dog", label: "Register New Dog", icon: PlusCircle, admin: true, owner: false, rep: true },
    { href: "/reports", label: "Reports", icon: FileText, admin: true, owner: false, rep: true },
    { href: "/scan", label: "Scan / Identify", icon: ScanSearch, admin: true, owner: true, rep: true },
    { href: "/report-incident", label: "Report Incident", icon: ShieldQuestion, admin: true, owner: true, rep: true },
  ];

  const filteredNavItems = navItems.filter(item => {
    if (isLoading) return false;
    if (isAdmin) return item.admin;
    if (isDogOwner) return item.owner;
    if (isBarangayRep) return item.rep;
    return false;
  });

  const handleLogout = () => {
    logActivity('Clicked "Logout" from user menu', 'info');
    router.push('/logout');
  };

  const handleNavClick = (href: string, label: string) => {
    logActivity(`Navigated to ${label}`, 'info');
  };

  return (
    <div className="grid min-h-screen w-full md:grid-cols-[240px_1fr] lg:grid-cols-[300px_1fr]">
      <FeedbackDialog 
        open={isFeedbackDialogOpen} 
        onOpenChange={setIsFeedbackDialogOpen} 
        userProfile={userProfile ?? null}
      />
      <div className="hidden border-r bg-black/20 backdrop-blur-sm border-white/10 md:block">
        <div className="flex h-full max-h-screen flex-col gap-2">
          <div className="flex h-14 items-center border-b border-white/10 px-4 lg:h-[60px] lg:px-6">
            <Link href="/dashboard" className="flex items-center gap-2 font-semibold group">
              <AspinDimsLogo className="h-8 w-auto text-primary group-hover:animate-pulse" />
               <div>
                <span className="text-xl tracking-wider text-white">ASPIN</span>
                {(isAdmin || isBarangayRep) && userProfile?.organizationName && (
                    <div className="text-xs text-muted-foreground -mt-1">{userProfile.organizationName}</div>
                )}
                {isBarangayRep && userProfile?.barangay && (
                    <div className="text-xs text-muted-foreground -mt-1">Brgy. {userProfile.barangay}</div>
                )}
              </div>
            </Link>
          </div>
          <div className="flex-1">
            <nav className="grid items-start px-2 text-sm font-medium lg:px-4">
             {isLoading ? (
              <div className="space-y-2 p-2">
                <Skeleton className="h-10 w-full bg-white/10" />
                <Skeleton className="h-10 w-full bg-white/10" />
                <Skeleton className="h-10 w-full bg-white/10" />
              </div>
            ) : (
              filteredNavItems.map(({ href, label, icon: Icon }) => (
                <Link
                  key={label}
                  href={href}
                  onClick={() => handleNavClick(href, label)}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-white/70 transition-all hover:bg-accent hover:text-accent-foreground",
                    pathname === href && "bg-primary/20 text-white font-semibold"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              ))
            )}
            </nav>
          </div>
        </div>
      </div>
      <div className="flex flex-col">
        <header className="flex h-14 items-center gap-4 border-b border-white/10 bg-black/30 backdrop-blur-sm px-4 lg:h-[60px] lg:px-6 sticky top-0 z-30">
          <Sheet>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="shrink-0 md:hidden"
              >
                <Menu className="h-5 w-5" />
                <span className="sr-only">Toggle navigation menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="flex flex-col bg-background border-r-border/50">
               <SheetHeader className="sr-only">
                  <SheetTitle>Mobile Menu</SheetTitle>
                  <SheetDescription>Main navigation links for the ASPIN platform.</SheetDescription>
                </SheetHeader>
              <nav className="grid gap-2 text-lg font-medium">
                <Link
                  href="/dashboard"
                  className="flex items-center gap-2 text-lg font-semibold mb-4"
                >
                  <AspinDimsLogo className="h-8 w-auto text-primary" />
                   <div>
                    <span className="text-xl">ASPIN</span>
                     {(isAdmin || isBarangayRep) && userProfile?.organizationName && (
                        <div className="text-xs text-muted-foreground -mt-1">{userProfile.organizationName}</div>
                    )}
                     {isBarangayRep && userProfile?.barangay && (
                        <div className="text-xs text-muted-foreground -mt-1">Brgy. {userProfile.barangay}</div>
                    )}
                  </div>
                </Link>
                {isLoading ? (
                  <div className="space-y-2">
                     <Skeleton className="h-10 w-full bg-white/10" />
                     <Skeleton className="h-10 w-full bg-white/10" />
                     <Skeleton className="h-10 w-full bg-white/10" />
                  </div>
                 ) : (
                  filteredNavItems.map(({ href, label, icon: Icon }) => (
                    <Link
                      key={label}
                      href={href}
                      onClick={() => handleNavClick(href, label)}
                      className={cn(
                        "mx-[-0.65rem] flex items-center gap-4 rounded-xl px-3 py-2 text-muted-foreground hover:text-foreground",
                        pathname === href && "bg-primary/20 text-primary"
                      )}
                    >
                      <Icon className="h-5 w-5" />
                      {label}
                    </Link>
                  ))
                )}
              </nav>
            </SheetContent>
          </Sheet>
          <div className="w-full flex-1">
          </div>
          <OfflineIndicator />
          {isAdmin && <NotificationsDropdown />}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-full hover:bg-primary/20 text-white">
                <Users className="h-5 w-5" />
                <span className="sr-only">Toggle user menu</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="bg-background/80 backdrop-blur-lg border-white/10 text-foreground">
              <DropdownMenuLabel>My Account</DropdownMenuLabel>
              <DropdownMenuSeparator className="bg-white/10" />
               <DropdownMenuItem asChild>
                <Link href="/settings">
                  <Settings className="mr-2 h-4 w-4" />
                  <span>Settings</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/support">
                  <LifeBuoy className="mr-2 h-4 w-4" />
                  <span>Support</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setIsFeedbackDialogOpen(true)}>
                <MessageSquareHeart className="mr-2 h-4 w-4" />
                <span>Send Feedback</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-white/10" />
              <DropdownMenuItem onClick={handleLogout}>
                <LogOut className="mr-2 h-4 w-4" />
                <span>Logout</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>
        <main className="flex-1 overflow-auto page-transition">{children}</main>
      </div>
    </div>
  );
}
