
"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useRouter } from "next/navigation";
import { Upload, Loader2, CalendarIcon, ShieldAlert, CheckCircle, Hourglass, Download, AlertCircle, Users, UserPlus, Camera, X } from "lucide-react";
import { useState, useEffect, useMemo, useRef } from "react";
import { collection, addDoc, serverTimestamp, updateDoc, doc, getDocs, query, orderBy, limit, where, getCountFromServer } from "firebase/firestore";
import { format, differenceInYears } from "date-fns";

import { AppLayout } from "@/components/app-layout";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useFirebase, useUser, useDoc, useMemoFirebase, errorEmitter, FirestorePermissionError, useCollection } from "@/firebase";
import { dogBreeds } from "@/lib/dog-breeds";
import { Combobox } from "@/components/ui/combobox";
import { vaccines } from "@/lib/vaccines";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { Calendar } from "@/components/ui/calendar";
import { Vaccination, UserProfile, DogProfile } from "@/lib/definitions";
import Image from "next/image";
import { logActivity } from "@/lib/activity-logger";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { getBarangayCode } from "@/lib/barangay-codes";

const dogFormSchema = z.object({
  isNewOwner: z.boolean().default(false),
  ownerId: z.string().optional(),
  newOwnerName: z.string().optional(),
  newOwnerEmail: z.string().email({ message: "Please enter a valid email." }).optional(),
  newOwnerPhone: z.string().regex(/^09\d{9}$/, { message: "Please enter a valid 11-digit PH mobile number (e.g., 09xxxxxxxxx)." }).optional(),
  newOwnerCity: z.string().optional(),
  newOwnerBarangay: z.string().optional(),

  name: z.string().min(2, "Name must be at least 2 characters."),
  breed: z.string({ required_error: "Please select a breed." }).min(1, "Please select a breed."),
  dateOfBirth: z.date({ required_error: "Date of birth is required."}),
  animalColor: z.string().min(2, "Color is required."),
  weight: z.coerce.number().positive("Weight must be a positive number."),
  gender: z.enum(["Male", "Female"], { required_error: "You need to select a gender." }),
  isNeutered: z.boolean().default(false),
  isPregnant: z.boolean().optional(),
  isLactating: z.boolean().optional(),
  habitat: z.enum(["Confined", "Roaming"], { required_error: "Please select a habitat." }),
  petOrigin: z.enum(["Local", "Other"], { required_error: "Please select a pet origin."}),
  petOriginOther: z.string().optional(),
  ownershipType: z.enum(["Household", "Community", "Others"], { required_error: "Please select an ownership type."}),
  ownershipTypeOther: z.string().optional(),
  tagType: z.enum(["None", "Collar", "Ear Tag", "Microchip", "Tattoo"], { required_error: "Please select a tag type."}),
  tagNumber: z.string().optional(),
  contactWithOtherAnimals: z.enum(["None", "With other pets", "With stray animals"], { required_error: "This field is required."}),
  photoUrls: z.array(z.string()).min(1, "At least one photo of the dog is required.").max(3, "You can upload a maximum of 3 photos."),
  vaccine: z.string().optional(),
  vaccineDate: z.date().optional(),
  veterinarian: z.string().optional(),
  vaccineStockNumber: z.string().optional(),
  vaccinationRemarks: z.string().optional(),
}).refine(data => !data.isNewOwner && !!data.ownerId, {
    message: "You must select an existing dog owner.",
    path: ["ownerId"],
}).refine(data => !data.isNewOwner || (data.newOwnerName && data.newOwnerEmail && data.newOwnerPhone && data.newOwnerCity && data.newOwnerBarangay), {
    message: "New owner name, email, phone, city, and barangay are required.",
    path: ["newOwnerName"],
}).refine(data => !data.vaccine || data.vaccineDate, {
    message: "Date is required if a vaccine is selected.",
    path: ["vaccineDate"],
}).refine(data => data.petOrigin !== 'Other' || (data.petOriginOther && data.petOriginOther.length > 0), {
    message: "Please specify the origin.",
    path: ["petOriginOther"],
}).refine(data => data.ownershipType !== 'Others' || (data.ownershipTypeOther && data.ownershipTypeOther.length > 0), {
    message: "Please specify the ownership type.",
    path: ["ownershipTypeOther"],
});


type DogFormValues = z.infer<typeof dogFormSchema>;

function AdminNewDogPageSkeleton() {
    return (
        <div className="max-w-4xl mx-auto w-full flex items-center justify-center min-h-[60vh]">
            <Card className="w-full max-w-md p-8">
                 <CardHeader className="p-0 pb-6">
                    <CardTitle className="text-xl text-center">Loading Registration Form...</CardTitle>
                    <CardDescription className="text-center">Please wait while we prepare the necessary data.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col items-center justify-center gap-4 p-0">
                    <Hourglass className="h-8 w-8 animate-spin" />
                </CardContent>
            </Card>
        </div>
    )
}

function SuccessDialog({ dog, open, onOpenChange }: { dog: DogProfile | null; open: boolean; onOpenChange: (open: boolean) => void }) {
  if (!dog) return null;

  const handleDownloadQr = async () => {
    if (!dog.qrCode) return;
    try {
        const response = await fetch(dog.qrCode);
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${dog.name}-qr-code.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
    } catch (error) {
        console.error("Failed to download QR code", error);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Profile Created Successfully!</DialogTitle>
          <DialogDescription>
            The profile for {dog.name} is now active. The Pet Registration Number is <span className="font-bold text-foreground">{dog.petRegistrationNumber}</span>.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="flex flex-col items-center justify-center space-y-4">
            <div className="relative w-40 h-40 rounded-full overflow-hidden ring-4 ring-primary/50">
                <Image src={dog.mainPhotoUrl} alt={`Photo of ${dog.name}`} fill style={{ objectFit: 'cover' }} />
            </div>
             {dog.qrCode ? (
                <Image src={dog.qrCode} alt={`QR Code for ${dog.name}`} width={150} height={150} />
             ) : (
                <div className="text-sm text-muted-foreground">QR code is being generated...</div>
             )}
            <h3 className="text-xl font-bold">{dog.name}</h3>
            <p className="text-muted-foreground">{dog.breed}</p>
          </div>
        </div>
        <DialogFooter className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={handleDownloadQr}><Download className="mr-2 h-4 w-4" /> Download QR</Button>
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


// Helper function to resize and compress image client-side
const resizeImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (event) => {
            if (!event.target?.result) {
                return reject(new Error("FileReader did not return a result."));
            }
            const img = new window.Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const MAX_WIDTH = 600;
                const MAX_HEIGHT = 450;
                let width = img.width;
                let height = img.height;

                if (width > height) {
                    if (width > MAX_WIDTH) {
                        height *= MAX_WIDTH / width;
                        width = MAX_WIDTH;
                    }
                } else {
                    if (height > MAX_HEIGHT) {
                        width *= MAX_HEIGHT / height;
                        height = MAX_HEIGHT;
                    }
                }
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    return reject(new Error("Could not get canvas context."));
                }
                ctx.drawImage(img, 0, 0, width, height);
                const dataUrl = canvas.toDataURL('image/webp', 0.75); // Use high quality WebP
                resolve(dataUrl);
            };
            img.onerror = reject;
            img.src = event.target.result as string;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
};


export default function AdminRegisterDogPage() {
  const router = useRouter();
  const { auth, firestore } = useFirebase();
  const { user, isUserLoading } = useUser();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionStatus, setSubmissionStatus] = useState('');
  const [showVaccineForm, setShowVaccineForm] = useState(false);

  const [newlyCreatedDog, setNewlyCreatedDog] = useState<DogProfile | null>(null);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isPhotoDialogVisible, setIsPhotoDialogVisible] = useState(false);
  const [isCameraViewVisible, setIsCameraViewVisible] = useState(false);
  const hiddenFileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDobOpen, setIsDobOpen] = useState(false);
  
  const adminProfileRef = useMemoFirebase(() => (firestore && user ? doc(firestore, 'users', user.uid) : null), [user, firestore]);
  const { data: adminProfile, isLoading: isAdminProfileLoading } = useDoc<UserProfile>(adminProfileRef);

  const ownersQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'users'), where('role', '==', 'dog owner')) : null, [firestore]);
  const { data: owners, isLoading: areOwnersLoading, refetch: refetchOwners } = useCollection<UserProfile>(ownersQuery);

  const ownerOptions = useMemo(() => owners?.map(o => ({ value: o.id, label: `${o.name} (${o.email})` })) || [], [owners]);

  const isLoading = isUserLoading || isAdminProfileLoading || areOwnersLoading;

  const form = useForm<DogFormValues>({
    resolver: zodResolver(dogFormSchema),
    defaultValues: {
      isNewOwner: false,
      ownerId: "",
      name: "",
      breed: "",
      animalColor: "",
      gender: undefined,
      isNeutered: false,
      isPregnant: false,
      isLactating: false,
      petOriginOther: "",
      ownershipTypeOther: "",
      tagType: "None",
      tagNumber: "",
      vaccine: "",
      veterinarian: "",
      vaccineStockNumber: "",
      vaccinationRemarks: "",
      photoUrls: [],
    },
  });
  
  const watchGender = form.watch("gender");
  const watchPetOrigin = form.watch("petOrigin");
  const watchOwnershipType = form.watch("ownershipType");
  const watchIsNewOwner = form.watch("isNewOwner");
  const watchTagType = form.watch("tagType");
  const dogPhotos = form.watch("photoUrls") || [];

  // Camera activation effect
  useEffect(() => {
    let stream: MediaStream | null = null;
    const enableCamera = async () => {
        if (isCameraViewVisible && videoRef.current) {
            try {
                stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
                videoRef.current.srcObject = stream;
            } catch (err) {
                console.error("Camera access denied:", err);
                toast({
                    variant: 'destructive',
                    title: 'Camera Access Denied',
                    description: 'Please enable camera permissions in your browser settings to use this feature.',
                });
                setIsCameraViewVisible(false);
            }
        }
    };
    enableCamera();
    return () => {
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
        }
    };
  }, [isCameraViewVisible, toast]);

  const handlePhotoCapture = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
    
    const dataUrl = canvas.toDataURL('image/webp', 0.85);
    const currentPhotos = form.getValues('photoUrls') || [];
    form.setValue('photoUrls', [...currentPhotos, dataUrl]);
    setIsCameraViewVisible(false);
    setIsPhotoDialogVisible(false);
  };
  
  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files) {
      const currentPhotos = form.getValues('photoUrls') || [];
      const totalPhotos = currentPhotos.length + files.length;
  
      if (totalPhotos > 3) {
        toast({
          variant: 'destructive',
          title: 'Photo Limit Exceeded',
          description: 'You can only upload a maximum of 3 photos.',
        });
        return;
      }
  
      const validFiles = Array.from(files).filter(file => {
        if (file.size > 10 * 1024 * 1024) { // 10MB limit
          toast({
            variant: 'destructive',
            title: 'Image Too Large',
            description: `The file "${file.name}" is too large. Please select files under 10MB.`,
          });
          return false;
        }
        return true;
      });
  
      if (validFiles.length === 0) return;
  
      try {
        const resizedImages = await Promise.all(validFiles.map(file => resizeImage(file)));
        form.setValue('photoUrls', [...currentPhotos, ...resizedImages]);
      } catch (error) {
        toast({
          variant: 'destructive',
          title: 'Image Processing Error',
          description: 'Could not process one or more images. Please try again.',
        });
      }
    }
    setIsPhotoDialogVisible(false);
  };
  
  const removePhoto = (indexToRemove: number) => {
    const currentPhotos = form.getValues('photoUrls') || [];
    form.setValue('photoUrls', currentPhotos.filter((_, index) => index !== indexToRemove));
  };


  const resetForm = () => {
    form.reset();
    setShowVaccineForm(false);
    setError(null);
  }
  
  const generatePRN = async (ownerId: string): Promise<string> => {
    if (!firestore) throw new Error("Firestore not initialized");

    const ownerRef = doc(firestore, 'users', ownerId);
    const ownerSnap = await getDoc(ownerRef);
    if (!ownerSnap.exists() || !ownerSnap.data()?.barangay) {
        throw new Error("Cannot generate PRN. Owner's profile is incomplete or their barangay is not specified.");
    }
    
    const ownerBarangay = ownerSnap.data()?.barangay;
    const barangayCode = getBarangayCode(ownerBarangay);

    if (barangayCode === 'XX') {
        throw new Error(`The barangay "${ownerBarangay}" does not have a valid PRN code.`);
    }

    const validatedDogsQuery = query(collection(firestore, "dogProfiles"), where("petRegistrationNumber", ">=", `${barangayCode}-000`), where("petRegistrationNumber", "<", `${barangayCode}-ZZZ`), orderBy("petRegistrationNumber", "desc"), limit(1));
    const snapshot = await getDocs(validatedDogsQuery);
    
    let lastPRN = `${barangayCode}-000`; 
    if (!snapshot.empty) {
        lastPRN = snapshot.docs[0].data().petRegistrationNumber;
    }

    const parts = lastPRN.split('-');
    let sequence = parseInt(parts[1], 10);
    sequence++;
    const newPRN = `${barangayCode}-${String(sequence).padStart(3, '0')}`;
    
    return newPRN;
  }

  async function onSubmit(data: DogFormValues) {
    if (!auth || !firestore || !user || !adminProfile) {
        logActivity('Admin create profile failed: User or Firebase services not ready.', 'failure');
        setError('Your session might have expired. Please refresh and try again.');
        return;
    }
    
    setIsSubmitting(true);
    setSubmissionStatus('Saving Profile...');
    setError(null);
    logActivity(`Admin submitting new dog profile for "${data.name}"`, 'info');

    let ownerIdToUse = data.ownerId;

    try {
        if (data.isNewOwner) {
            if (!data.newOwnerName || !data.newOwnerEmail || !data.newOwnerPhone || !data.newOwnerCity || !data.newOwnerBarangay) {
                throw new Error("Missing new owner details");
            }
            logActivity(`Admin creating new owner: ${data.newOwnerName}`, 'info');
            const newOwnerRef = await addDoc(collection(firestore, "users"), {
                name: data.newOwnerName,
                email: data.newOwnerEmail,
                phoneNumber: data.newOwnerPhone,
                city: data.newOwnerCity,
                barangay: data.newOwnerBarangay,
                role: 'dog owner',
                createdAt: serverTimestamp(),
            });
            await updateDoc(newOwnerRef, { id: newOwnerRef.id });

            ownerIdToUse = newOwnerRef.id;
            logActivity(`Admin successfully created new owner ${data.newOwnerName} with ID: ${ownerIdToUse}`, 'success');
            refetchOwners(); // Refresh the owner list in the background
        }

        if (!ownerIdToUse) {
            throw new Error("An owner must be selected or created.");
        }
        
        if (data.photoUrls.length === 0) {
            throw new Error('At least one photo is required. Please upload an image.');
        }
        
        const newPRN = await generatePRN(ownerIdToUse);
        
        const vaccinationRecords: Vaccination[] = [];
        if (showVaccineForm && data.vaccine && data.vaccineDate) {
            vaccinationRecords.push({
                vaccine: data.vaccine,
                date: format(data.vaccineDate, 'yyyy-MM-dd'),
                veterinarian: data.veterinarian || '',
                vaccineStockNumber: data.vaccineStockNumber || '',
                vaccinationRemarks: data.vaccinationRemarks || '',
            });
        }
    
        const dogProfilesCollection = collection(firestore, 'dogProfiles');
        const dogPayload: Omit<DogProfile, 'id' | 'age'> & { createdAt: any } = {
            petRegistrationNumber: newPRN,
            ownerId: ownerIdToUse,
            name: data.name,
            mainPhotoUrl: data.photoUrls[0],
            photoUrls: data.photoUrls,
            breed: data.breed,
            dateOfBirth: format(data.dateOfBirth, 'yyyy-MM-dd'),
            animalColor: data.animalColor,
            weight: data.weight,
            gender: data.gender,
            isNeutered: data.isNeutered,
            isPregnant: data.isPregnant ?? false,
            isLactating: data.isLactating ?? false,
            habitat: data.habitat,
            petOrigin: data.petOrigin,
            petOriginOther: data.petOriginOther,
            ownershipType: data.ownershipType,
            ownershipTypeOther: data.ownershipTypeOther,
            tagType: data.tagType,
            tagNumber: data.tagNumber,
            contactWithOtherAnimals: data.contactWithOtherAnimals,
            vaccinationRecords,
            isVaccinated: vaccinationRecords.length > 0,
            validatedBy: adminProfile.name,
            qrCodePrinted: false,
            createdAt: serverTimestamp(),
        };

        const docRef = await addDoc(dogProfilesCollection, dogPayload);
        
        const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:9002';
        const urlToEncode = `${appUrl}/dogs/${docRef.id}`;
        const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(urlToEncode)}`;
        
        await updateDoc(docRef, { qrCode: qrCodeUrl, id: docRef.id });
        
        logActivity(`Admin created dog profile for "${data.name}" with PRN: ${newPRN}`, 'success');
        
        setNewlyCreatedDog({
            ...dogPayload,
            id: docRef.id,
            qrCode: qrCodeUrl,
            age: differenceInYears(new Date(), data.dateOfBirth)
        });

        setShowSuccessDialog(true);
        resetForm();
  
    } catch (serverError: any) {
        logActivity(`Admin failed to create dog profile: ${serverError.message}`, 'failure');
        setError(`Profile creation failed: ${serverError.message}. Please check permissions or network connection.`);
    } finally {
        setIsSubmitting(false);
        setSubmissionStatus('');
    }
  }


  return (
    <AppLayout>
      <SuccessDialog dog={newlyCreatedDog} open={showSuccessDialog} onOpenChange={setShowSuccessDialog} />
      <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
        {isLoading ? (
            <AdminNewDogPageSkeleton />
        ) : (
            <div className="max-w-4xl mx-auto w-full">
            <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-8">
                  {error && (
                      <Alert variant="destructive">
                          <AlertCircle className="h-4 w-4" />
                          <AlertTitle>Creation Failed</AlertTitle>
                          <AlertDescription>{error}</AlertDescription>
                      </Alert>
                  )}
                  <Card>
                    <CardHeader>
                        <CardTitle>Admin: Register New Dog</CardTitle>
                        {adminProfile && (
                            <CardDescription>
                                You are adding a new dog as <span className="font-semibold text-foreground">{adminProfile.name}</span>. Select or create an owner for this dog.
                            </CardDescription>
                        )}
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <FormField
                            control={form.control}
                            name="isNewOwner"
                            render={({ field }) => (
                                <FormItem className="flex flex-row items-center space-x-2 space-y-0">
                                    <FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                                    <FormLabel className="text-base font-normal">Create New Owner</FormLabel>
                                </FormItem>
                            )}
                        />
                        {watchIsNewOwner ? (
                             <Card className="p-6 bg-muted/50">
                                <CardHeader className="p-0 mb-6">
                                    <CardTitle className="text-lg flex items-center"><UserPlus className="h-5 w-5 mr-2" /> New Owner Details</CardTitle>
                                </CardHeader>
                                <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4 p-0">
                                    <FormField control={form.control} name="newOwnerName" render={({ field }) => (<FormItem><FormLabel>Owner Name <span className="text-destructive">*</span></FormLabel><FormControl><Input placeholder="Juan dela Cruz" {...field} /></FormControl><FormMessage /></FormItem>)} />
                                    <FormField control={form.control} name="newOwnerEmail" render={({ field }) => (<FormItem><FormLabel>Owner Email <span className="text-destructive">*</span></FormLabel><FormControl><Input type="email" placeholder="juan@example.com" {...field} /></FormControl><FormMessage /></FormItem>)} />
                                    <FormField control={form.control} name="newOwnerPhone" render={({ field }) => (<FormItem><FormLabel>Owner Phone <span className="text-destructive">*</span></FormLabel><FormControl><Input placeholder="09171234567" {...field} /></FormControl><FormMessage /></FormItem>)} />
                                    <div className="grid grid-cols-2 gap-4">
                                        <FormField control={form.control} name="newOwnerCity" render={({ field }) => (<FormItem><FormLabel>City <span className="text-destructive">*</span></FormLabel><FormControl><Input placeholder="Manila" {...field} /></FormControl><FormMessage /></FormItem>)} />
                                        <FormField control={form.control} name="newOwnerBarangay" render={({ field }) => (<FormItem><FormLabel>Barangay <span className="text-destructive">*</span></FormLabel><FormControl><Input placeholder="Sampaloc" {...field} /></FormControl><FormMessage /></FormItem>)} />
                                    </div>
                                </CardContent>
                             </Card>
                        ) : (
                             <FormField
                                control={form.control}
                                name="ownerId"
                                render={({ field }) => (
                                    <FormItem className="flex flex-col">
                                    <FormLabel>Dog Owner <span className="text-destructive">*</span></FormLabel>
                                    <Combobox
                                        options={ownerOptions}
                                        value={field.value}
                                        onChange={field.onChange}
                                        placeholder="Select an owner..."
                                        searchPlaceholder="Search owners by name or email..."
                                        noResultsMessage="Owner not found."
                                    />
                                    <FormMessage />
                                    </FormItem>
                                )}
                            />
                        )}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                        <CardTitle>Dog Information</CardTitle>
                        {adminProfile && (
                            <CardDescription>
                                The new Pet Registration Number will be generated automatically.
                            </CardDescription>
                        )}
                    </CardHeader>
                    <CardContent className="grid gap-6">
                         <FormField
                            control={form.control}
                            name="photoUrls"
                            render={() => (
                            <FormItem>
                                <FormLabel>Dog's Photos (up to 3) <span className="text-destructive">*</span></FormLabel>
                                <div className="grid grid-cols-3 gap-2">
                                {dogPhotos.map((url, index) => (
                                    <div key={index} className="relative aspect-video w-full group">
                                    <Image src={url} alt={`Dog photo ${index + 1}`} fill className="rounded-md object-cover" />
                                    <Button type="button" variant="destructive" size="icon" className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => removePhoto(index)}>
                                        <X className="h-4 w-4" />
                                    </Button>
                                    </div>
                                ))}
                                {dogPhotos.length < 3 && (
                                    <Dialog open={isPhotoDialogVisible} onOpenChange={setIsPhotoDialogVisible}>
                                    <DialogTrigger asChild>
                                        <div className="aspect-video w-full border-2 border-dashed rounded-md flex items-center justify-center cursor-pointer hover:bg-muted">
                                        <div className="text-center">
                                            <Upload className="mx-auto h-8 w-8 text-muted-foreground" />
                                            <p className="text-xs text-muted-foreground mt-1">Add Photo</p>
                                        </div>
                                        </div>
                                    </DialogTrigger>
                                    <DialogContent>
                                        <DialogHeader>
                                        <DialogTitle>Add Dog Photo</DialogTitle>
                                        </DialogHeader>
                                        {isCameraViewVisible ? (
                                        <div className="space-y-4">
                                            <div className="relative aspect-video w-full bg-black rounded-md overflow-hidden">
                                                <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline />
                                                <canvas ref={canvasRef} className="hidden" />
                                            </div>
                                            <div className="grid grid-cols-2 gap-2">
                                                <Button variant="outline" onClick={() => setIsCameraViewVisible(false)}>Back</Button>
                                                <Button onClick={handlePhotoCapture}><Camera className="mr-2 h-4 w-4"/>Capture</Button>
                                            </div>
                                        </div>
                                        ) : (
                                        <div className="grid grid-cols-2 gap-4 py-4">
                                            <Button variant="outline" onClick={() => hiddenFileInputRef.current?.click()}>
                                            <Upload className="mr-2 h-4 w-4" /> Upload from File
                                            </Button>
                                            <Button onClick={() => setIsCameraViewVisible(true)}>
                                            <Camera className="mr-2 h-4 w-4" /> Use Camera
                                            </Button>
                                        </div>
                                        )}
                                    </DialogContent>
                                    </Dialog>
                                )}
                                </div>
                                <FormControl>
                                    <Input ref={hiddenFileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={handleFileSelect} />
                                </FormControl>
                                <FormDescription>
                                For best AI results, use clear, well-lit photos. The first image will be the main profile picture.
                                </FormDescription>
                                <FormMessage />
                            </FormItem>
                            )}
                        />

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <FormField control={form.control} name="name" render={({ field }) => ( <FormItem><FormLabel>Dog's Name <span className="text-destructive">*</span></FormLabel><FormControl><Input placeholder="Max" {...field} /></FormControl><FormMessage /></FormItem>)} />
                            <FormField control={form.control} name="breed" render={({ field }) => ( <FormItem className="flex flex-col"><FormLabel>Breed <span className="text-destructive">*</span></FormLabel><Combobox options={dogBreeds} value={field.value} onChange={field.onChange} placeholder="Select breed..." searchPlaceholder="Search breeds..." noResultsMessage="Breed not found." /><FormMessage /></FormItem> )} />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                             <FormField
                                control={form.control}
                                name="dateOfBirth"
                                render={({ field }) => (
                                <FormItem className="flex flex-col">
                                    <FormLabel>Date of Birth <span className="text-destructive">*</span></FormLabel>
                                    <Popover open={isDobOpen} onOpenChange={setIsDobOpen}>
                                    <PopoverTrigger asChild>
                                        <FormControl>
                                        <Button
                                            variant={"outline"}
                                            className={cn("pl-3 text-left font-normal", !field.value && "text-muted-foreground")}
                                        >
                                            {field.value ? format(field.value, "PPP") : (<span>Pick a date</span>)}
                                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                        </Button>
                                        </FormControl>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0" align="start">
                                        <Calendar
                                        mode="single"
                                        captionLayout="dropdown-buttons"
                                        fromYear={new Date().getFullYear() - 30}
                                        toYear={new Date().getFullYear()}
                                        selected={field.value}
                                        onSelect={(date) => {
                                            field.onChange(date);
                                            setIsDobOpen(false);
                                        }}
                                        disabled={(date) => date > new Date()}
                                        initialFocus
                                        />
                                    </PopoverContent>
                                    </Popover>
                                    <FormDescription>Age: {field.value ? `${differenceInYears(new Date(), field.value)} years old` : '...'}</FormDescription>
                                    <FormMessage />
                                </FormItem>
                                )}
                            />
                             <FormField control={form.control} name="animalColor" render={({ field }) => ( <FormItem><FormLabel>Color / Markings <span className="text-destructive">*</span></FormLabel><FormControl><Input placeholder="e.g., Brown with white spots" {...field} /></FormControl><FormMessage /></FormItem>)} />
                        </div>
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                             <FormField control={form.control} name="weight" render={({ field }) => ( <FormItem><FormLabel>Weight (kg) <span className="text-destructive">*</span></FormLabel><FormControl><Input type="number" step="0.1" placeholder="15" {...field} /></FormControl><FormMessage /></FormItem>)} />
                             <FormField control={form.control} name="gender" render={({ field }) => ( <FormItem className="space-y-3"><FormLabel>Gender <span className="text-destructive">*</span></FormLabel><FormControl><RadioGroup onValueChange={field.onChange} defaultValue={field.value} className="flex items-center space-x-4"><FormItem className="flex items-center space-x-2 space-y-0"><FormControl><RadioGroupItem value="Male" /></FormControl><FormLabel className="font-normal">Male</FormLabel></FormItem><FormItem className="flex items-center space-x-2 space-y-0"><FormControl><RadioGroupItem value="Female" /></FormControl><FormLabel className="font-normal">Female</FormLabel></FormItem></RadioGroup></FormControl><FormMessage /></FormItem>)} />
                        </div>
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                            <FormField control={form.control} name="isNeutered" render={({ field }) => (<FormItem className="flex flex-row items-center space-x-2 space-y-0 rounded-md border p-4 h-fit mt-5"><FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange}/></FormControl><div className="space-y-1 leading-none"><FormLabel>Is the dog neutered/spayed?</FormLabel></div></FormItem>)} />
                            {watchGender === 'Female' && (
                                <div className="grid grid-cols-2 gap-4">
                                     <FormField control={form.control} name="isPregnant" render={({ field }) => (<FormItem className="flex flex-row items-center space-x-2 space-y-0 rounded-md border p-4 h-fit"><FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange}/></FormControl><div className="space-y-1 leading-none"><FormLabel>Pregnant?</FormLabel></div></FormItem>)} />
                                     <FormField control={form.control} name="isLactating" render={({ field }) => (<FormItem className="flex flex-row items-center space-x-2 space-y-0 rounded-md border p-4 h-fit"><FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange}/></FormControl><div className="space-y-1 leading-none"><FormLabel>Lactating?</FormLabel></div></FormItem>)} />
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader><CardTitle>Behavior and Environment</CardTitle></CardHeader>
                    <CardContent className="grid gap-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                             <FormField control={form.control} name="petOrigin" render={({ field }) => ( <FormItem><FormLabel>Pet Origin <span className="text-destructive">*</span></FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select origin..." /></SelectTrigger></FormControl><SelectContent><SelectItem value="Local">Local</SelectItem><SelectItem value="Other">Other</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
                            {watchPetOrigin === 'Other' && <FormField control={form.control} name="petOriginOther" render={({ field }) => ( <FormItem><FormLabel>Specify Origin <span className="text-destructive">*</span></FormLabel><FormControl><Input placeholder="e.g., Imported from US" {...field} /></FormControl><FormMessage /></FormItem>)} />}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                             <FormField control={form.control} name="ownershipType" render={({ field }) => ( <FormItem><FormLabel>Ownership Type <span className="text-destructive">*</span></FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select ownership..." /></SelectTrigger></FormControl><SelectContent><SelectItem value="Household">Household</SelectItem><SelectItem value="Community">Community</SelectItem><SelectItem value="Others">Others</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
                            {watchOwnershipType === 'Others' && <FormField control={form.control} name="ownershipTypeOther" render={({ field }) => ( <FormItem><FormLabel>Specify Ownership <span className="text-destructive">*</span></FormLabel><FormControl><Input placeholder="e.g., Shelter" {...field} /></FormControl><FormMessage /></FormItem>)} />}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                             <FormField control={form.control} name="tagType" render={({ field }) => ( <FormItem><FormLabel>Tag Type <span className="text-destructive">*</span></FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select tag..." /></SelectTrigger></FormControl><SelectContent><SelectItem value="None">None</SelectItem><SelectItem value="Collar">Collar</SelectItem><SelectItem value="Ear Tag">Ear Tag</SelectItem><SelectItem value="Microchip">Microchip</SelectItem><SelectItem value="Tattoo">Tattoo</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
                             <FormField control={form.control} name="tagNumber" render={({ field }) => ( <FormItem><FormLabel>Tag Number (if any)</FormLabel><FormControl><Input placeholder="Enter tag number" {...field} disabled={watchTagType === 'None'} /></FormControl><FormMessage /></FormItem>)} />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <FormField control={form.control} name="habitat" render={({ field }) => ( <FormItem><FormLabel>Habitat <span className="text-destructive">*</span></FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select habitat..." /></SelectTrigger></FormControl><SelectContent><SelectItem value="Confined">Confined (in house/yard)</SelectItem><SelectItem value="Roaming">Roaming (free to roam)</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
                             <FormField control={form.control} name="contactWithOtherAnimals" render={({ field }) => ( <FormItem><FormLabel>Contact with other animals <span className="text-destructive">*</span></FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select level of contact..." /></SelectTrigger></FormControl><SelectContent><SelectItem value="None">None</SelectItem><SelectItem value="With other pets">With other pets</SelectItem><SelectItem value="With stray animals">With stray animals</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                    <CardTitle>Vaccination Service</CardTitle>
                    <CardDescription>Add a vaccination record or mark the dog as not vaccinated.</CardDescription>
                    </CardHeader>
                    <CardContent>
                    {showVaccineForm ? (
                        <div className="grid gap-6">
                            <div className="grid gap-4 md:grid-cols-3">
                                <FormField control={form.control} name="vaccine" render={({ field }) => ( <FormItem className="flex flex-col"><FormLabel>Vaccine</FormLabel><Combobox options={vaccines} value={field.value} onChange={field.onChange} placeholder="Select vaccine..." searchPlaceholder="Search vaccines..." noResultsMessage="Vaccine not found." /><FormMessage /></FormItem>)} />
                                <FormField control={form.control} name="vaccineDate" render={({ field }) => ( <FormItem className="flex flex-col"><FormLabel>Date of Vaccination <span className="text-destructive">*</span></FormLabel><Popover><PopoverTrigger asChild><FormControl><Button variant={"outline"} className={cn("pl-3 text-left font-normal", !field.value && "text-muted-foreground")} >{field.value ? format(field.value, "PPP") : (<span>Pick a date</span>)}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" /></Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value} onSelect={field.onChange} disabled={(date) => date > new Date() || date < new Date("1900-01-01")} initialFocus /></PopoverContent></Popover><FormMessage /></FormItem>)} />
                                <FormField control={form.control} name="veterinarian" render={({ field }) => ( <FormItem><FormLabel>Veterinarian (Optional)</FormLabel><FormControl><Input placeholder="Dr. Smith" {...field} /></FormControl><FormMessage /></FormItem>)} />
                            </div>
                            <div className="grid gap-4 md:grid-cols-2">
                                <FormField control={form.control} name="vaccineStockNumber" render={({ field }) => ( <FormItem><FormLabel>Vaccine Stock Number</FormLabel><FormControl><Input placeholder="e.g., VS-12345" {...field} /></FormControl><FormMessage /></FormItem>)} />
                                <FormField control={form.control} name="vaccinationRemarks" render={({ field }) => ( <FormItem><FormLabel>Vaccination Remarks</FormLabel><FormControl><Input placeholder="e.g., Booster shot" {...field} /></FormControl><FormMessage /></FormItem>)} />
                            </div>
                            <div className="flex justify-end">
                                <Button variant="link" onClick={() => setShowVaccineForm(false)}>Or, Mark as Not Vaccinated</Button>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center gap-4 p-4 rounded-lg bg-secondary/50 border border-dashed">
                            <ShieldAlert className="w-8 h-8 text-muted-foreground" />
                            <p className="text-sm font-medium text-center text-muted-foreground">This dog will be marked as not having any vaccination records.</p>
                            <Button variant="secondary" onClick={() => setShowVaccineForm(true)}>Add a vaccine record instead</Button>
                        </div>
                    )}
                    </CardContent>
                </Card>

                <div className="flex justify-end gap-2">
                    <Button variant="outline" type="button" onClick={() => router.back()}>Cancel</Button>
                    <Button type="submit" disabled={isSubmitting || isLoading}>
                        {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        {isSubmitting ? submissionStatus : 'Create Profile'}
                    </Button>
                </div>
                </form>
            </Form>
            </div>
        )}
      </main>
    </AppLayout>
  );
}
