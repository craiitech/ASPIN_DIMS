
'use client';

import { collection, addDoc, serverTimestamp, Firestore } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { Notification, NotificationType } from './definitions';

type NotificationPayload = {
    recipientId: string;
    senderId: string;
    type: NotificationType;
    message: string;
    link?: string;
};

/**
 * Creates a new notification document in Firestore. This is a non-blocking operation.
 * It will automatically handle permission errors via the global error emitter.
 *
 * @param firestore The Firestore instance.
 * @param payload The notification data to save.
 */
export function addNotification(firestore: Firestore, payload: NotificationPayload): void {
  const notificationsCollection = collection(firestore, 'notifications');
  const notificationData = {
    ...payload,
    isRead: false,
    createdAt: serverTimestamp(),
  };

  addDoc(notificationsCollection, notificationData).catch(error => {
    // If the notification fails (e.g., due to security rules), we don't
    // want to block the main flow. We'll emit the error for logging/debugging
    // but the user experience should not be interrupted.
    const permissionError = new FirestorePermissionError({
      path: notificationsCollection.path,
      operation: 'create',
      requestResourceData: notificationData,
    });
    errorEmitter.emit('permission-error', permissionError);
    console.error("Failed to create notification:", error);
  });
}
