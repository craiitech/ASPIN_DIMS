
'use client';

import { firebaseConfig } from '@/firebase/config';
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, enableIndexedDbPersistence, initializeFirestore, memoryLocalCache } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

let firebaseServices: ReturnType<typeof getFirebaseServices> | undefined;

function getFirebaseServices() {
    const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
    const db = getFirestore(app);
    return {
        firebaseApp: app,
        auth: getAuth(app),
        firestore: db,
        storage: getStorage(app),
    };
}


export function initializeFirebase() {
    if (!firebaseServices) {
        if (typeof window === 'undefined') {
            // For server-side rendering, just initialize without persistence
            firebaseServices = getFirebaseServices();
        } else {
            // For client-side, handle persistence
            const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
            const firestoreInstance = getFirestore(app);

            enableIndexedDbPersistence(firestoreInstance).then(() => {
                console.log("Firestore offline persistence enabled.");
            }).catch((err) => {
                if (err.code === 'failed-precondition') {
                    console.warn('Firestore offline persistence failed: another tab is active. Re-initializing in memory-only mode.');
                    // This is the critical part: re-initialize with memory cache if IndexedDB is locked.
                    const newFirestore = initializeFirestore(app, {
                        localCache: memoryLocalCache(),
                    });
                    firebaseServices = {
                        ...getFirebaseServices(),
                        firestore: newFirestore,
                    };
                } else if (err.code === 'unimplemented') {
                    console.warn('Firestore offline persistence is not available in this browser. App will work online.');
                }
            });

            // Set the services immediately. If re-initialization happens, it will be updated.
            firebaseServices = {
                firebaseApp: app,
                auth: getAuth(app),
                firestore: firestoreInstance,
                storage: getStorage(app),
            };
        }
    }
    return firebaseServices;
}


export * from './provider';
export * from './client-provider';
export * from './firestore/use-collection';
export * from './firestore/use-doc';
export * from './non-blocking-updates';
export * from './non-blocking-login';
export * from './errors';
export * from './error-emitter';
