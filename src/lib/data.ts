'use client';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import { useFirestore } from '@/firebase/firestore/use-collection';
import { DogProfile, IncidentReport, UserProfile } from './definitions';

// Hardcoded user for demonstration purposes.
// In a real app, this would come from the authenticated user.
const MOCK_USER_ID = 'user1';
const MOCK_USER: UserProfile = {
  id: 'user1',
  name: 'Juan dela Cruz',
  email: 'juan@example.com',
  phoneNumber: '09171234567',
  address: '123 Rizal St, Manila',
};

const dogs: DogProfile[] = [
  {
    id: 'dog1',
    ownerId: 'user1',
    name: 'Max',
    breed: 'Aspin',
    age: 3,
    photoUrl: 'https://picsum.photos/seed/dog1/800/600',
    photoHint: 'aspin dog',
    owner: MOCK_USER,
    vaccinationRecords: [
      { id: 'vac1', vaccine: 'Anti-Rabies', date: '2023-01-15' },
      { id: 'vac2', vaccine: '5-in-1 Vaccine', date: '2023-02-20' },
    ],
  },
  {
    id: 'dog2',
    ownerId: 'user1',
    name: 'Bella',
    breed: 'Shih Tzu',
    age: 5,
    photoUrl: 'https://picsum.photos/seed/dog2/800/600',
    photoHint: 'white dog',
    owner: {
      id: 'user2',
      name: 'Maria Santos',
      contact: '09287654321',
      address: '456 Mabini St, Quezon City',
    },
    vaccinationRecords: [
      { id: 'vac3', vaccine: 'Anti-Rabies', date: '2024-03-10' },
    ],
  },
  {
    id: 'dog3',
    ownerId: 'user1',
    name: 'Kuting',
    breed: 'Aspin',
    age: 2,
    photoUrl: 'https://picsum.photos/seed/dog3/800/600',
    photoHint: 'black dog',
    owner: {
      id: 'user3',
      name: 'Jose Rodriguez',
      contact: '09159876543',
      address: '789 Bonifacio St, Cebu City',
    },
    vaccinationRecords: [
      { id: 'vac4', vaccine: 'Anti-Rabies', date: '2023-11-05' },
      { id: 'vac5', vaccine: '5-in-1 Vaccine', date: '2023-11-05' },
    ],
  },
  {
    id: 'dog4',
    ownerId: 'user1',
    name: 'Rocky',
    breed: 'Labrador',
    age: 4,
    photoUrl: 'https://picsum.photos/seed/dog4/800/600',
    photoHint: 'playful puppy',
    owner: {
      id: 'user4',
      name: 'Ana Garcia',
      contact: '09451112233',
      address: '101 Aguinaldo St, Davao City',
    },
    vaccinationRecords: [
      { id: 'vac6', vaccine: 'Anti-Rabies', date: '2023-08-12' },
      { id: 'vac7', vaccine: 'Bordetella', date: '2023-09-01' },
    ],
  },
  {
    id: 'dog5',
    ownerId: 'user1',
    name: 'Lolo',
    breed: 'Aspin',
    age: 8,
    photoUrl: 'https://picsum.photos/seed/dog5/800/600',
    photoHint: 'old dog',
    owner: MOCK_USER,
    vaccinationRecords: [{ id: 'vac8', vaccine: 'Anti-Rabies', date: '2022-07-20' }],
  },
  {
    id: 'dog6',
    ownerId: 'user1',
    name: 'Goldie',
    breed: 'Golden Retriever',
    age: 1,
    photoUrl: 'https://picsum.photos/seed/dog6/800/600',
    photoHint: 'golden dog',
    owner: {
      id: 'user5',
      name: 'Sofia Reyes',
      contact: '09334455667',
      address: '222 Luna St, Pasig City',
    },
    vaccinationRecords: [
      { id: 'vac9', vaccine: 'Anti-Rabies', date: '2024-05-01' },
      { id: 'vac10', vaccine: '5-in-1 Vaccine', date: '2024-05-01' },
    ],
  },
];

const incidents: IncidentReport[] = [
  {
    id: 'inc1',
    dogId: 'dog2',
    reporterId: 'user2',
    incidentType: 'Lost',
    location: 'SM Megamall',
    description:
      'Bella went missing near the entrance of the mall. She was wearing a pink collar.',
    reporterContact: '09287654321',
    reportDate: '2024-07-15',
    status: 'Open',
  },
  {
    id: 'inc2',
    dogId: 'unknown',
    reporterId: 'user_abc',
    incidentType: 'Found',
    location: 'Rizal Park',
    description: 'Found a friendly male Aspin. No collar or any identification.',
    reporterContact: '09181234567',
    reportDate: '2024-07-14',
    status: 'Closed',
  },
  {
    id: 'inc3',
    dogId: 'dog4',
    reporterId: 'user4',
    incidentType: 'Accident',
    location: 'EDSA corner Ayala Ave',
    description:
      'Dog was hit by a motorcycle. Brought to the nearest vet clinic.',
    reporterContact: '09451112233',
    reportDate: '2024-07-12',
    status: 'In Progress',
  },
  {
    id: 'inc4',
    dogId: 'dog1',
    reporterId: 'user1',
    incidentType: 'Lost',
    location: 'Greenbelt Park',
    description:
      'Max ran off while we were playing frisbee. He is very friendly.',
    reporterContact: '09171234567',
    reportDate: '2024-07-10',
    status: 'Open',
  },
  {
    id: 'inc5',
    dogId: 'dog3',
    reporterId: 'user_xyz',
    incidentType: 'Found',
    location: 'Ayala Triangle Gardens',
    description:
      'Found Kuting wandering alone. He seems scared but not aggressive. Have him secured.',
    reporterContact: '09998887766',
    reportDate: '2024-07-09',
    status: 'Closed',
  },
];

// MOCK FUNCTIONS - These will be replaced by Firestore calls
export function getDogs(): DogProfile[] {
  return dogs;
}

export function getDogById(id: string): DogProfile | undefined {
  return dogs.find(dog => dog.id === id);
}

export function getIncidents(): IncidentReport[] {
  return incidents;
}
