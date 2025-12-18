
'use client';

import { ActivityLog } from './definitions';

const LOG_STORAGE_KEY = 'userActivityLogs';

/**
 * Logs a user activity to local storage.
 * @param action A description of the action performed.
 * @param status The status of the action.
 */
export function logActivity(action: string, status: 'success' | 'failure' | 'info'): void {
  try {
    const newLog: ActivityLog = {
      action,
      status,
      timestamp: new Date().toISOString(),
    };

    const existingLogs = getActivities();
    const updatedLogs = [newLog, ...existingLogs];

    // Limit logs to a reasonable number, e.g., 50
    if (updatedLogs.length > 50) {
      updatedLogs.pop();
    }

    localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(updatedLogs));
  } catch (error) {
    console.error("Failed to log activity:", error);
  }
}

/**
 * Retrieves all activity logs from local storage.
 * @returns An array of ActivityLog objects.
 */
export function getActivities(): ActivityLog[] {
  try {
    const storedLogs = localStorage.getItem(LOG_STORAGE_KEY);
    return storedLogs ? JSON.parse(storedLogs) : [];
  } catch (error) {
    console.error("Failed to retrieve activities:", error);
    return [];
  }
}

/**
 * Clears all activity logs from local storage.
 */
export function clearActivities(): void {
  try {
    localStorage.removeItem(LOG_STORAGE_KEY);
  } catch (error) {
    console.error("Failed to clear activities:", error);
  }
}
