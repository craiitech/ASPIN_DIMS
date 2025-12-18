
import { z } from 'zod';

export type UserProfile = {
  id: string;
  email: string;
  name: string;
  clientBirthday?: string;
  phoneNumber: string;
  address: string;
  barangay: string;
  city: string;
  province?: string;
  role?: 'admin' | 'dog owner' | 'barangay representative';
  status?: 'pending' | 'approved' | 'rejected';
  createdAt?: any; // Can be a server timestamp
  organizationName?: string;
  organizationAddress?: string;
  organizationPhoneNumber?: string;
  organizationLogoUrl?: string; // New field for the logo
};

export type Vaccination = {
  vaccine: string;
  date: string;
  veterinarian?: string;
  vaccineStockNumber?: string;
  vaccinationRemarks?: string;
};

export type DogProfile = {
  id:string;
  petRegistrationNumber: string | null;
  ownerId: string;
  mainPhotoUrl: string; // The primary image
  photoUrls: string[]; // Array of all images
  photoHint?: string;
  name: string;
  breed: string;
  dateOfBirth: string;
  age?: number; // Should be calculated
  animalColor: string;
  weight: number;
  gender: 'Male' | 'Female';
  isNeutered: boolean;
  isPregnant?: boolean;
  isLactating?: boolean;
  habitat: 'Confined' | 'Roaming';
  petOrigin: 'Local' | 'Other';
  petOriginOther?: string;
  ownershipType: 'Household' | 'Community' | 'Others';
  ownershipTypeOther?: string;
  tagType?: 'Collar' | 'Ear Tag' | 'Microchip' | 'Tattoo';
  tagNumber?: string;
  contactWithOtherAnimals?: 'None' | 'With other pets' | 'With stray animals';
  qrCode?: string;
  qrCodePrinted?: boolean;
  isVaccinated: boolean;
  vaccinationRecords?: Vaccination[];
  validatedBy?: string; // Admin/Technician name
  owner?: UserProfile | null;
  createdAt?: any; // Can be a server timestamp
  isDeceased?: boolean;
  dateDeceased?: string;
};

export type IncidentStatus = "Open" | "In Progress" | "Closed" | "Verified" | "For further verification";

export type IncidentReport = {
  id:string;
  dogId?: string;
  reporterId: string;
  incidentType: "Lost" | "Found" | "Accident" | "Abused Dog" | "Biting Incident";
  incidentPhotoUrls?: string[];
  description: string;
  location: string;
  barangay?: string;
  city?: string;
  locationCoordinates?: string;
  nearestLandmark?: string;
  reportDate: string;
  reporterContact: string;
  status: IncidentStatus;
  summary?: string;
  verificationMode?: string;
  verificationNotes?: string;
  dog?: DogProfile;
};

export type ActivityLog = {
  action: string;
  status: 'success' | 'failure' | 'info';
  timestamp: string;
}

export type NotificationType = 'new_user' | 'new_dog' | 'new_incident' | 'incident_update' | 'vaccination_request';

export type Notification = {
    id: string;
    recipientId: string; // The user who should see this notification
    senderId: string; // The user who triggered this notification
    type: NotificationType;
    message: string;
    link?: string;
    isRead: boolean;
    createdAt: any; // Can be a server timestamp
};

export type Feedback = {
    id: string;
    rating: number;
    comment: string;
    userId: string;
    userRole: 'admin' | 'dog owner' | 'guest';
    submittedAt: any; // Can be a server timestamp
};

export type Evaluation = {
    id: string;
    userId: string;
    submittedAt: any;
    // Demographics
    name?: string;
    age?: number;
    sex?: 'Male' | 'Female';
    isDogOwner?: boolean;
    // Criteria Ratings
    functionalSuitability: number;
    performanceEfficiency: number;
    compatibility: number;
    usability: number;
    reliability: number;
    security: number;
    maintainability: number;
    portability: number;
    // Overall Feedback
    overallFeedback: string;
};


export type VaccinationRequestStatus = 'Pending' | 'Scheduled' | 'Completed' | 'Cancelled';

export type VaccinationRequest = {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerContact: string;
  dogs: { dogId: string; dogName: string; }[];
  requestDate: any; // server timestamp
  status: VaccinationRequestStatus;
  scheduleDate?: any;
  completionDate?: any;
  cancellationReason?: string;
};

// AI Flow Schemas
export const SummarizeReportDataInputSchema = z.object({
  reportType: z.enum(['dogs', 'owners', 'incidents', 'vaccination_requests']).describe('The type of data being reported on.'),
  data: z.string().describe('A JSON string representing an array of data to be summarized.'),
});
export type SummarizeReportDataInput = z.infer<typeof SummarizeReportDataInputSchema>;

export const SummarizeReportDataOutputSchema = z.object({
  overallSummary: z.string().optional().describe('A high-level summary of the entire dataset.'),
  // Dogs-specific fields
  registrationTrends: z.string().optional().describe('Analysis of registration trends over time (e.g., monthly, yearly).'),
  breedDistribution: z.string().optional().describe('Analysis of the distribution of different dog breeds.'),
  ageDemographics: z.string().optional().describe('Analysis of the age demographics of the dogs.'),
  healthAndSafety: z.string().optional().describe('Analysis of vaccination records and QR code printing status.'),
  // Incidents-specific fields
  incidentAnalysis: z.string().optional().describe('Analysis of incident types, statuses, and locations.'),
  // Owners-specific fields
  userAnalysis: z.string().optional().describe('Analysis of user registration trends and completeness of profiles.'),
});
export type SummarizeReportDataOutput = z.infer<typeof SummarizeReportDataOutputSchema>;
