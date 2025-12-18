
'use client';

import {
  Bell,
  CheckCheck,
  Dog,
  FileText,
  UserPlus,
  AlertTriangle,
} from 'lucide-react';
import Link from 'next/link';
import {
  collection,
  query,
  updateDoc,
  doc,
  writeBatch,
  where,
  getDocs,
  limit,
  orderBy,
  deleteDoc,
  onSnapshot,
} from 'firebase/firestore';
import { formatDistanceToNow } from 'date-fns';
import { useEffect, useState } from 'react';

import { useDoc, useFirebase, useUser, useMemoFirebase, errorEmitter, FirestorePermissionError } from '@/firebase';
import { Notification, UserProfile } from '@/lib/definitions';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from './ui/skeleton';
import { cn } from '@/lib/utils';
import { useRouter } from 'next/navigation';


function NotificationIcon({ type }: { type: Notification['type'] }) {
  switch (type) {
    case 'new_user':
      return <UserPlus className="h-4 w-4 text-blue-500" />;
    case 'new_dog':
      return <Dog className="h-4 w-4 text-orange-500" />;
    case 'new_incident':
      return <FileText className="h-4 w-4 text-red-500" />;
    case 'incident_update':
        return <AlertTriangle className="h-4 w-4 text-yellow-600" />;
    default:
      return <Bell className="h-4 w-4 text-muted-foreground" />;
  }
}

export default function NotificationsDropdown() {
  const { firestore, user } = useFirebase();
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const userProfileRef = useMemoFirebase(() => (user ? doc(firestore, `users/${user.uid}`) : null), [user, firestore]);
  const { data: userProfile } = useDoc<UserProfile>(userProfileRef);
  const isAdmin = userProfile?.role === 'admin';

  useEffect(() => {
    if (!firestore || !user || !isAdmin) {
        setIsLoading(false);
        return;
    };

    const fetchNotifications = async () => {
        setIsLoading(true);
        try {
            const notificationsCollection = collection(firestore, 'notifications');
            // Query without ordering
            const adminNotifsQuery = query(
                notificationsCollection,
                where('recipientId', '==', 'admins'),
                limit(15)
            );
            
            const querySnapshot = await getDocs(adminNotifsQuery);

            let adminNotifs = querySnapshot.docs.map(d => ({ id: d.id, ...d.data() } as Notification));

            // Sort on the client-side
            adminNotifs.sort((a, b) => {
                const dateA = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0;
                const dateB = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0;
                return dateB - dateA; // Descending order
            });
            
            setNotifications(adminNotifs);

        } catch (error) {
            console.error("Failed to fetch notifications:", error);
            // Gracefully fail by setting notifications to an empty array
            setNotifications([]);
             errorEmitter.emit('permission-error', new FirestorePermissionError({
                path: 'notifications',
                operation: 'list',
            }));
        } finally {
            setIsLoading(false);
        }
    }

    fetchNotifications();
    
  }, [firestore, user, isAdmin]);


  const unreadCount = notifications?.length ?? 0;

  const handleNotificationClick = async (notification: Notification) => {
    if (!firestore) return;

    // Immediately navigate if there's a link
    if (notification.link) {
      router.push(notification.link);
    }
    
    // Delete the notification from Firestore
    const notifRef = doc(firestore, 'notifications', notification.id);
    deleteDoc(notifRef).catch((error) => {
        // Emit a detailed error if deletion fails.
        const contextualError = new FirestorePermissionError({
            path: notifRef.path,
            operation: 'delete',
        });
        errorEmitter.emit('permission-error', contextualError);
    });

    // Remove the notification from the local state to update the UI instantly
    setNotifications(prev => prev.filter(n => n.id !== notification.id));
  };

  const clearAllNotifications = async () => {
    if (!firestore || !notifications || notifications.length === 0) return;
    const batch = writeBatch(firestore);
    notifications.forEach(notif => {
      const notifRef = doc(firestore, 'notifications', notif.id);
      batch.delete(notifRef);
    });
    
    batch.commit().catch((error) => {
        // If the batch delete fails, emit a generic error for the collection.
        const contextualError = new FirestorePermissionError({
            path: 'notifications',
            operation: 'delete', // This was a batch delete operation
        });
        errorEmitter.emit('permission-error', contextualError);
    });

    setNotifications([]);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative rounded-full hover:bg-primary/20 text-white">
            {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-4 w-4 text-xs items-center justify-center bg-red-500 text-white">{unreadCount}</span>
                </span>
            )}
          <Bell className="h-5 w-5" />
          <span className="sr-only">Toggle notifications</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="flex items-center justify-between">
          <span>Notifications</span>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={e => {
                e.stopPropagation();
                clearAllNotifications();
              }}
              className="h-auto px-2 py-1 text-xs"
            >
              <CheckCheck className="mr-1 h-3 w-3" />
              Clear All
            </Button>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {isLoading ? (
          <div className="p-2 space-y-3">
             <Skeleton className="h-12 w-full" />
             <Skeleton className="h-12 w-full" />
             <Skeleton className="h-12 w-full" />
          </div>
        ) : notifications && notifications.length > 0 ? (
          notifications.map(notif => (
            <DropdownMenuItem
              key={notif.id}
              className={cn(
                'cursor-pointer grid grid-cols-[auto_1fr] gap-3 items-start p-3'
              )}
              onClick={() => handleNotificationClick(notif)}
            >
              <div className="mt-1">
                <NotificationIcon type={notif.type} />
              </div>
              <div className="space-y-1">
                <p className={cn("text-sm leading-snug font-semibold")}>{notif.message}</p>
                <p className="text-xs text-muted-foreground">
                  {notif.createdAt?.toDate &&
                    formatDistanceToNow(notif.createdAt.toDate(), {
                      addSuffix: true,
                    })}
                </p>
              </div>
            </DropdownMenuItem>
          ))
        ) : (
          <p className="p-4 text-center text-sm text-muted-foreground">
            No new notifications.
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
