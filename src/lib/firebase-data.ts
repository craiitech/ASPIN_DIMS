
'use server';

import { initializeFirebase } from "@/firebase/server";
import { DogProfile } from "@/lib/definitions";
import { collection, getDocs } from "firebase/firestore";

/**
 * Fetches all dog profiles from the Firestore database.
 * This function is intended for server-side use, like in Genkit flows.
 * @returns A promise that resolves to an array of DogProfile objects.
 */
export async function getAllDogProfiles(): Promise<DogProfile[]> {
    // We need to initialize Firebase here because this is a server-side function
    // that might be called outside the normal React component tree.
    const { firestore } = initializeFirebase();
    
    const dogProfilesCollection = collection(firestore, 'dogProfiles');
    const snapshot = await getDocs(dogProfilesCollection);

    if (snapshot.empty) {
        return [];
    }

    const profiles: DogProfile[] = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
    } as DogProfile));

    return profiles;
}
