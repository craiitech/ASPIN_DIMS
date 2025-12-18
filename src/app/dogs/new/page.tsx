
"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useRouter } from "next/navigation";
import { Upload, Loader2, CalendarIcon, ShieldAlert, CheckCircle, Hourglass, Download, AlertCircle, Camera, X } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { collection, addDoc, serverTimestamp, updateDoc, doc } from "firebase/firestore";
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
import { useFirebase, useUser, useDoc, useMemoFirebase, errorEmitter, FirestorePermissionError } from "@/firebase";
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
import { addNotification } from "@/lib/notifications";
import { useToast } from "@/hooks/use-toast";

const dogFormSchema = z.object({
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

function NewDogPageSkeleton({ servicesReady, authReady, profileReady }: { servicesReady: boolean, authReady: boolean, profileReady: boolean }) {
    
    const StatusItem = ({ isDone, text }: { isDone: boolean, text: string }) => (
        <div className="flex items-center gap-3">
            {isDone ? <CheckCircle className="h-5 w-5 text-green-500" /> : <Hourglass className="h-5 w-5 text-muted-foreground animate-spin" />}
            <span className={cn("text-muted-foreground", isDone && "text-foreground font-medium")}>{text}</span>
        </div>
    );

    return (
        <div className="max-w-4xl mx-auto w-full flex items-center justify-center min-h-[60vh]">
            <Card className="w-full max-w-md p-8">
                 <CardHeader className="p-0 pb-6">
                    <CardTitle className="text-xl text-center">Preparing Your Form...</CardTitle>
                    <CardDescription className="text-center">Please wait while we get everything ready for you.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col items-start justify-center gap-4 p-0">
                    <StatusItem isDone={servicesReady} text={servicesReady ? "Database Ready!" : "Preparing the Database..."} />
                    <StatusItem isDone={authReady} text={authReady ? "User Authenticated!" : "Authenticating User..."} />
                    <StatusItem isDone={profileReady} text={profileReady ? "Profile Fetched!" : "Fetching Your Profile..."} />
                </CardContent>
            </Card>
        </div>
    )
}

function SuccessDialog({ dog, open, onOpenChange }: { dog: Omit<DogProfile, 'petRegistrationNumber'> & { petRegistrationNumber?: string }; open: boolean; onOpenChange: (open: boolean) => void }) {
  if (!dog) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Profile Submitted for Validation</DialogTitle>
          <DialogDescription>
            The profile for {dog.name} has been successfully submitted. An administrator will review and validate it shortly.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="flex flex-col items-center justify-center space-y-4">
            <div className="relative w-40 h-40 rounded-full overflow-hidden ring-4 ring-primary/50">
                <Image src={dog.mainPhotoUrl} alt={`Photo of ${dog.name}`} fill style={{ objectFit: 'cover' }} />
            </div>
            <h3 className="text-xl font-bold">{dog.name}</h3>
            <p className="text-muted-foreground">{dog.breed}</p>
          </div>
           <Alert>
              <Hourglass className="h-4 w-4" />
              <AlertTitle>What's Next?</AlertTitle>
              <AlertDescription>
                Once validated, your dog will be assigned an official Pet Registration Number (PRN) and QR code.
              </AlertDescription>
            </Alert>
        </div>
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)} className="w-full">Done</Button>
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


export default function NewDogPage() {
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

  const userRef = useMemoFirebase(() => (firestore && user ? doc(firestore, 'users', user.uid) : null), [user, firestore]);
  const { data: userProfile, isLoading: isProfileLoading } = useDoc<UserProfile>(userRef);

  const servicesReady = !!(auth && firestore);
  const authReady = !isUserLoading && !!user;
  const profileReady = !isProfileLoading && !!userProfile;
  const isLoading = !servicesReady || !authReady || !profileReady;

  const form = useForm<DogFormValues>({
    resolver: zodResolver(dogFormSchema),
    defaultValues: {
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
  const watchTagType = form.watch("tagType");
  const dogPhotos = form.watch("photoUrls") || [];

  const resetForm = () => {
    form.reset();
    setShowVaccineForm(false);
    setError(null);
  }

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
    
    // Resize and convert camera capture to WebP (same as file uploads)
    const tempCanvas = document.createElement('canvas');
    const MAX_WIDTH = 600;
    const MAX_HEIGHT = 450;
    let width = canvas.width;
    let height = canvas.height;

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
    
    tempCanvas.width = width;
    tempCanvas.height = height;
    const ctx = tempCanvas.getContext('2d');
    if (ctx) {
        ctx.drawImage(canvas, 0, 0, width, height);
    }
    
    const dataUrl = tempCanvas.toDataURL('image/webp', 0.75);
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
  
      // Validate file sizes before attempting to resize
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
          description: 'Could not process one or more of the selected images. Please try again.',
        });
      }
    }
    setIsPhotoDialogVisible(false);
  };
  
  const removePhoto = (indexToRemove: number) => {
    const currentPhotos = form.getValues('photoUrls') || [];
    form.setValue('photoUrls', currentPhotos.filter((_, index) => index !== indexToRemove));
  };
  
  async function onSubmit(data: DogFormValues) {
    if (!auth || !firestore || !user || !userProfile) {
        logActivity('Create profile failed: User or Firebase services not ready.', 'failure');
        setError('Your session might have expired. Please refresh and try again.');
        return;
    }
    
    setIsSubmitting(true);
    setSubmissionStatus('Saving Profile...');
    setError(null);
    logActivity(`Dog Owner submitting new dog profile for "${data.name}"`, 'info');

    try {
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
        
        const newDogProfileData: Omit<DogProfile, 'id' | 'qrCode' | 'age'> & { createdAt: any } = {
            petRegistrationNumber: null, // Explicitly set to null
            ownerId: user.uid,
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
            validatedBy: '', // To be filled by an admin
            qrCodePrinted: false,
            createdAt: serverTimestamp(),
        };
          
        const dogProfilesCollection = collection(firestore, 'dogProfiles');
        const docRef = await addDoc(dogProfilesCollection, newDogProfileData);
        
        await updateDoc(docRef, { id: docRef.id });
        
        logActivity(`Owner created dog profile for "${data.name}" awaiting validation`, 'success');
        
        // Notify admins
        await addNotification(firestore, {
            recipientId: 'admins',
            senderId: user.uid,
            type: 'new_dog',
            message: `New dog "${data.name}" registered by ${userProfile.name} is awaiting validation.`,
            link: '/reports?tab=dogs'
        });

        setNewlyCreatedDog({
            id: docRef.id,
            ...newDogProfileData,
            age: differenceInYears(new Date(), data.dateOfBirth)
        });

        setShowSuccessDialog(true);
        resetForm();
  
    } catch (serverError: any) {
        console.error("Profile creation failed:", serverError);
        const errorMsg = `Profile creation failed: ${serverError.message}. Please check your permissions or network connection and try again.`;
        logActivity(`Failed to create dog profile: ${errorMsg}`, 'failure');
        setError(errorMsg);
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
            <NewDogPageSkeleton servicesReady={servicesReady} authReady={authReady} profileReady={profileReady} />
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
                        <CardTitle>Register New Dog</CardTitle>
                        {userProfile && (
                            <CardDescription>
                                You are adding a new dog under your profile, <span className="font-semibold text-foreground">{userProfile.name}</span>. The profile will be submitted for validation.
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
                                For best AI results, use a clear, well-lit photo showing the dog's face and body. The first image will be the main profile picture.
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
