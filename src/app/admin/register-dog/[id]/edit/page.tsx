"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useRouter, useParams, notFound } from "next/navigation";
import { Upload, Loader2, CalendarIcon, ShieldAlert, CheckCircle, Hourglass, Download, AlertCircle, Edit, Save } from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import { collection, updateDoc, serverTimestamp, getDoc, doc, arrayUnion } from "firebase/firestore";
import { format, differenceInYears, parseISO } from "date-fns";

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
import { useFirebase, useUser, useDoc, useMemoFirebase } from "@/firebase";
import { dogBreeds } from "@/lib/dog-breeds";
import { Combobox } from "@/components/ui/combobox";
import { vaccines } from "@/lib/vaccines";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { Calendar } from "@/components/ui/calendar";
import { Vaccination, UserProfile, DogProfile } from "@/lib/definitions";
import Image from "next/image";
import { logActivity } from "@/lib/activity-logger";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const dogFormSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters."),
  petRegistrationNumber: z.string().regex(/^[A-Z]-\d{3}$/, "PRN format must be like 'A-001'.").optional(),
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
  photo: z.any().optional(),
  newVaccine: z.object({
    vaccine: z.string().optional(),
    date: z.date().optional(),
    veterinarian: z.string().optional(),
    vaccineStockNumber: z.string().optional(),
    vaccinationRemarks: z.string().optional(),
  }).refine(data => !data.vaccine || data.date, { // if vaccine is entered, date must be too
    message: "Date is required if vaccine is selected.",
    path: ["date"],
  }).optional(),
}).refine(data => data.petOrigin !== 'Other' || (data.petOriginOther && data.petOriginOther.length > 0), {
    message: "Please specify the origin.",
    path: ["petOriginOther"],
}).refine(data => data.ownershipType !== 'Others' || (data.ownershipTypeOther && data.ownershipTypeOther.length > 0), {
    message: "Please specify the ownership type.",
    path: ["ownershipTypeOther"],
});

type DogFormValues = z.infer<typeof dogFormSchema>;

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
                const dataUrl = canvas.toDataURL('image/webp', 0.75);
                resolve(dataUrl);
            };
            img.onerror = reject;
            img.src = event.target.result as string;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
};


export default function AdminEditDogPage() {
  const router = useRouter();
  const params = useParams();
  const { id } = params;
  const { firestore } = useFirebase();
  const { user, isUserLoading } = useUser();
  
  const [dog, setDog] = useState<DogProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isDobOpen, setIsDobOpen] = useState(false);
  
  const dogRef = useMemoFirebase(() => (firestore && id ? doc(firestore, 'dogProfiles', id as string) : null), [firestore, id]);

  const form = useForm<DogFormValues>({
    resolver: zodResolver(dogFormSchema),
    defaultValues: {
      name: '',
      petRegistrationNumber: '',
      breed: '',
      animalColor: '',
      weight: 0,
      gender: undefined,
      isNeutered: false,
      isPregnant: false,
      isLactating: false,
      habitat: undefined,
      petOrigin: undefined,
      petOriginOther: '',
      ownershipType: undefined,
      ownershipTypeOther: '',
      tagType: undefined,
      tagNumber: '',
      contactWithOtherAnimals: undefined,
    }
  });

  useEffect(() => {
    if (!dogRef) return;
    
    const fetchDog = async () => {
        setIsLoading(true);
        try {
            const docSnap = await getDoc(dogRef);
            if (docSnap.exists()) {
                const dogData = { id: docSnap.id, ...docSnap.data() } as DogProfile;
                setDog(dogData);
                setImagePreview(dogData.mainPhotoUrl);
                form.reset({
                    name: dogData.name || '',
                    petRegistrationNumber: dogData.petRegistrationNumber || '',
                    breed: dogData.breed || '',
                    dateOfBirth: dogData.dateOfBirth ? parseISO(dogData.dateOfBirth) : undefined,
                    animalColor: dogData.animalColor || '',
                    weight: dogData.weight || 0,
                    gender: dogData.gender,
                    isNeutered: dogData.isNeutered || false,
                    isPregnant: dogData.isPregnant || false,
                    isLactating: dogData.isLactating || false,
                    habitat: dogData.habitat,
                    petOrigin: dogData.petOrigin,
                    petOriginOther: dogData.petOriginOther || '',
                    ownershipType: dogData.ownershipType,
                    ownershipTypeOther: dogData.ownershipTypeOther || '',
                    tagType: dogData.tagType,
                    tagNumber: dogData.tagNumber || '',
                    contactWithOtherAnimals: dogData.contactWithOtherAnimals,
                });
            } else {
                notFound();
            }
        } catch (e) {
            console.error("Error fetching dog:", e);
            setError("Failed to fetch dog profile.");
        } finally {
            setIsLoading(false);
        }
    };

    fetchDog();
  }, [dogRef, form]);


  async function onSubmit(data: DogFormValues) {
    if (!dogRef || !dog) return;

    setIsSubmitting(true);
    setError(null);
    setSuccess(null);
    logActivity(`Admin submitting updates for dog: ${dog.name}`, 'info');

    let mainPhotoUrl = dog.mainPhotoUrl; // Keep existing photo by default
    if (data.photo instanceof File) {
        try {
            logActivity('Admin resizing new image client-side', 'info');
            mainPhotoUrl = await resizeImage(data.photo);
        } catch (resizeError) {
            console.error("Image resizing failed:", resizeError);
            logActivity('Admin image resize failed', 'failure');
            setError('Could not process the selected image. Please try another one.');
            setIsSubmitting(false);
            return;
        }
    }
    
    // eslint-disable-next-line no-unused-vars
    const { photo, newVaccine, ...restOfData } = data;

    const updatedDogData: any = {
        ...restOfData,
        mainPhotoUrl,
        // If mainPhotoUrl is new, update the photoUrls array
        ...(mainPhotoUrl !== dog.mainPhotoUrl && { photoUrls: [mainPhotoUrl, ...(dog.photoUrls || []).slice(1)] }),
        isPregnant: data.isPregnant ?? false,
        isLactating: data.isLactating ?? false,
        dateOfBirth: format(data.dateOfBirth, 'yyyy-MM-dd'),
        updatedAt: serverTimestamp(),
    };
    
    let newRecordAdded = false;
    if (newVaccine && newVaccine.vaccine && newVaccine.date) {
        newRecordAdded = true;
        logActivity(`Admin adding new vaccine record: ${newVaccine.vaccine}`, 'info');
        updatedDogData.isVaccinated = true;
        updatedDogData.vaccinationRecords = arrayUnion({
            vaccine: newVaccine.vaccine,
            date: format(newVaccine.date, "yyyy-MM-dd"),
            veterinarian: newVaccine.veterinarian || '',
            vaccineStockNumber: newVaccine.vaccineStockNumber || '',
            vaccinationRemarks: newVaccine.vaccinationRemarks || '',
        });
    }
    
    updateDoc(dogRef, updatedDogData)
        .then(() => {
            logActivity(`Admin successfully updated profile for: ${data.name}`, 'success');
            setSuccess(`${data.name}'s profile has been successfully updated.`);
            if(newRecordAdded) router.refresh();
            form.reset({
                ...form.getValues(),
                newVaccine: { vaccine: '', date: undefined, veterinarian: '', vaccineStockNumber: '', vaccinationRemarks: '' }
            });

            setTimeout(() => {
                router.back();
            }, 1000);
        })
        .catch((serverError) => {
            logActivity(`Admin failed to update profile: ${serverError.message}`, 'failure');
            setError("Update Failed: You may not have permission to edit this profile.");
        }).finally(() => {
            setIsSubmitting(false);
        });
  }

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      logActivity('Admin selected a photo for upload', 'info');
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
        form.setValue("photo", file);
      };
      reader.readAsDataURL(file);
    }
  };


  const { watch } = form;
  const watchGender = watch("gender");
  const watchPetOrigin = watch("petOrigin");
  const watchOwnershipType = watch("ownershipType");
  const watchTagType = watch("tagType");
  
  if (isLoading) {
    return (
        <AppLayout>
            <main className="flex flex-1 flex-col items-center justify-center gap-4 p-4 md:gap-8 md:p-8">
               <Loader2 className="h-10 w-10 animate-spin" />
               <p>Loading dog profile for editing...</p>
            </main>
        </AppLayout>
    );
  }

  if (error && !dog) {
      return (
        <AppLayout>
             <main className="flex flex-1 flex-col items-center justify-center gap-4 p-4 md:gap-8 md:p-8">
                 <Alert variant="destructive" className="max-w-lg">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Error</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                 </Alert>
             </main>
        </AppLayout>
      )
  }


  return (
    <AppLayout>
      <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
            <div className="max-w-4xl mx-auto w-full">
            <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-8">
                   {error && (
                      <Alert variant="destructive">
                          <AlertCircle className="h-4 w-4" />
                          <AlertTitle>Update Failed</AlertTitle>
                          <AlertDescription>{error}</AlertDescription>
                      </Alert>
                  )}
                   {success && (
                    <Alert variant="default" className="bg-green-50 border-green-200 dark:bg-green-950 dark:border-green-800">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      <AlertTitle className="text-green-800 dark:text-green-300">Success!</AlertTitle>
                      <AlertDescription className="text-green-700 dark:text-green-400">{success}</AlertDescription>
                    </Alert>
                  )}
                  <Card>
                    <CardHeader>
                        <CardTitle>Admin Edit: {dog?.name}</CardTitle>
                        <CardDescription>
                            You are editing this profile. Any changes made here will be permanent. Be cautious when editing the PRN.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-6">
                        <FormField control={form.control} name="photo" render={({ field }) => (
                           <FormItem>
                                <FormLabel>Dog's Photo</FormLabel>
                                <FormControl>
                                <div className="flex items-center justify-center w-full">
                                    <label htmlFor="dropzone-file" className="relative flex flex-col items-center justify-center w-full h-64 border-2 border-dashed rounded-lg cursor-pointer bg-muted hover:bg-accent">
                                    {imagePreview ? (
                                        <Image src={imagePreview} alt="Dog photo preview" className="object-cover" fill />
                                    ): (
                                        <div className="flex flex-col items-center justify-center pt-5 pb-6">
                                            <Upload className="w-8 h-8 mb-4 text-muted-foreground" />
                                            <p className="mb-2 text-sm text-muted-foreground"><span className="font-semibold">Click to upload</span> or drag and drop</p>
                                            <p className="text-xs text-muted-foreground">Upload a new photo to replace the current one.</p>
                                        </div>
                                    )}
                                    <input id="dropzone-file" type="file" className="hidden" accept="image/*" onChange={handleFileChange}/>
                                    </label>
                                </div>
                                </FormControl>
                                <FormDescription>
                                To change the photo, click the box above and select a new image file.
                                </FormDescription>
                                <FormMessage />
                            </FormItem>
                        )} />
                        <FormField control={form.control} name="petRegistrationNumber" render={({ field }) => ( <FormItem><FormLabel>Pet Registration Number (PRN)</FormLabel><FormControl><Input placeholder="e.g., A-001" {...field} /></FormControl><FormMessage /></FormItem>)} />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <FormField control={form.control} name="name" render={({ field }) => ( <FormItem><FormLabel>Dog's Name</FormLabel><FormControl><Input placeholder="Max" {...field} /></FormControl><FormMessage /></FormItem>)} />
                            <FormField control={form.control} name="breed" render={({ field }) => ( <FormItem className="flex flex-col"><FormLabel>Breed</FormLabel><Combobox options={dogBreeds} value={field.value} onChange={field.onChange} placeholder="Select breed..." searchPlaceholder="Search breeds..." noResultsMessage="Breed not found." /><FormMessage /></FormItem> )} />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <FormField
                                control={form.control}
                                name="dateOfBirth"
                                render={({ field }) => (
                                <FormItem className="flex flex-col">
                                    <FormLabel>Date of Birth</FormLabel>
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
                             <FormField control={form.control} name="animalColor" render={({ field }) => ( <FormItem><FormLabel>Color / Markings</FormLabel><FormControl><Input placeholder="e.g., Brown with white spots" {...field} /></FormControl><FormMessage /></FormItem>)} />
                        </div>
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                             <FormField control={form.control} name="weight" render={({ field }) => ( <FormItem><FormLabel>Weight (kg)</FormLabel><FormControl><Input type="number" step="0.1" placeholder="15" {...field} /></FormControl><FormMessage /></FormItem>)} />
                             <FormField control={form.control} name="gender" render={({ field }) => ( <FormItem className="space-y-3"><FormLabel>Gender</FormLabel><FormControl><RadioGroup onValueChange={field.onChange} defaultValue={field.value} className="flex items-center space-x-4"><FormItem className="flex items-center space-x-2 space-y-0"><FormControl><RadioGroupItem value="Male" /></FormControl><FormLabel className="font-normal">Male</FormLabel></FormItem><FormItem className="flex items-center space-x-2 space-y-0"><FormControl><RadioGroupItem value="Female" /></FormControl><FormLabel className="font-normal">Female</FormLabel></FormItem></RadioGroup></FormControl><FormMessage /></FormItem>)} />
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
                             <FormField control={form.control} name="petOrigin" render={({ field }) => ( <FormItem><FormLabel>Pet Origin</FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select origin..." /></SelectTrigger></FormControl><SelectContent><SelectItem value="Local">Local</SelectItem><SelectItem value="Other">Other</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
                            {watchPetOrigin === 'Other' && <FormField control={form.control} name="petOriginOther" render={({ field }) => ( <FormItem><FormLabel>Specify Origin</FormLabel><FormControl><Input placeholder="e.g., Imported from US" {...field} /></FormControl><FormMessage /></FormItem>)} />}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                             <FormField control={form.control} name="ownershipType" render={({ field }) => ( <FormItem><FormLabel>Ownership Type</FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select ownership..." /></SelectTrigger></FormControl><SelectContent><SelectItem value="Household">Household</SelectItem><SelectItem value="Community">Community</SelectItem><SelectItem value="Others">Others</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
                            {watchOwnershipType === 'Others' && <FormField control={form.control} name="ownershipTypeOther" render={({ field }) => ( <FormItem><FormLabel>Specify Ownership</FormLabel><FormControl><Input placeholder="e.g., Shelter" {...field} /></FormControl><FormMessage /></FormItem>)} />}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                             <FormField control={form.control} name="tagType" render={({ field }) => ( <FormItem><FormLabel>Tag Type</FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select tag..." /></SelectTrigger></FormControl><SelectContent><SelectItem value="None">None</SelectItem><SelectItem value="Collar">Collar</SelectItem><SelectItem value="Ear Tag">Ear Tag</SelectItem><SelectItem value="Microchip">Microchip</SelectItem><SelectItem value="Tattoo">Tattoo</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
                             <FormField control={form.control} name="tagNumber" render={({ field }) => ( <FormItem><FormLabel>Tag Number (if any)</FormLabel><FormControl><Input placeholder="Enter tag number" {...field} disabled={watchTagType === 'None'} /></FormControl><FormMessage /></FormItem>)} />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <FormField control={form.control} name="habitat" render={({ field }) => ( <FormItem><FormLabel>Habitat</FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select habitat..." /></SelectTrigger></FormControl><SelectContent><SelectItem value="Confined">Confined (in house/yard)</SelectItem><SelectItem value="Roaming">Roaming (free to roam)</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
                             <FormField control={form.control} name="contactWithOtherAnimals" render={({ field }) => ( <FormItem><FormLabel>Contact with other animals</FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select level of contact..." /></SelectTrigger></FormControl><SelectContent><SelectItem value="None">None</SelectItem><SelectItem value="With other pets">With other pets</SelectItem><SelectItem value="With stray animals">With stray animals</SelectItem></SelectContent></Select><FormMessage /></FormItem>)} />
                        </div>
                    </CardContent>
                </Card>

                 <Card>
                    <CardHeader>
                        <CardTitle>Add New Vaccination Service</CardTitle>
                        <CardDescription>Add a new vaccination record to this profile. It will be added to the existing list. Click "Save Changes" to save both profile edits and the new record.</CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-6">
                        <div className="grid gap-4 md:grid-cols-3">
                             <FormField
                                control={form.control}
                                name="newVaccine.vaccine"
                                render={({ field }) => (
                                    <FormItem className="flex flex-col">
                                        <FormLabel>Vaccine</FormLabel>
                                        <Combobox
                                            options={vaccines}
                                            value={field.value}
                                            onChange={field.onChange}
                                            placeholder="Select vaccine..."
                                            searchPlaceholder="Search vaccines..."
                                            noResultsMessage="Vaccine not found."
                                        />
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                             <FormField
                                control={form.control}
                                name="newVaccine.date"
                                render={({ field }) => (
                                    <FormItem className="flex flex-col">
                                        <FormLabel>Date of Vaccination</FormLabel>
                                        <Popover>
                                            <PopoverTrigger asChild>
                                            <FormControl>
                                                <Button
                                                variant={"outline"}
                                                className={cn(
                                                    "pl-3 text-left font-normal",
                                                    !field.value && "text-muted-foreground"
                                                )}
                                                >
                                                {field.value ? (
                                                    format(field.value, "PPP")
                                                ) : (
                                                    <span>Pick a date</span>
                                                )}
                                                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                                </Button>
                                            </FormControl>
                                            </PopoverTrigger>
                                            <PopoverContent className="w-auto p-0" align="start">
                                                <Calendar
                                                    mode="single"
                                                    selected={field.value}
                                                    onSelect={field.onChange}
                                                    disabled={(date) =>
                                                    date > new Date() || date < new Date("1900-01-01")
                                                    }
                                                    initialFocus
                                                />
                                            </PopoverContent>
                                        </Popover>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                             <FormField
                                control={form.control}
                                name="newVaccine.veterinarian"
                                render={({ field }) => (
                                    <FormItem>
                                    <FormLabel>Veterinarian (Optional)</FormLabel>
                                    <FormControl>
                                        <Input placeholder="Dr. Smith" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>
                         <div className="grid gap-4 md:grid-cols-2">
                            <FormField
                                control={form.control}
                                name="newVaccine.vaccineStockNumber"
                                render={({ field }) => (
                                    <FormItem>
                                    <FormLabel>Vaccine Stock Number</FormLabel>
                                    <FormControl>
                                        <Input placeholder="e.g., VS-12345" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="newVaccine.vaccinationRemarks"
                                render={({ field }) => (
                                    <FormItem>
                                    <FormLabel>Vaccination Remarks</FormLabel>
                                    <FormControl>
                                        <Input placeholder="e.g., Booster shot" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>
                    </CardContent>
                </Card>

                <div className="flex justify-end gap-2">
                    <Button variant="outline" type="button" onClick={() => router.back()}>Cancel / Back</Button>
                    <Button type="submit" disabled={isSubmitting || isLoading}>
                        {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                        Save Changes
                    </Button>
                </div>
                </form>
            </Form>
            </div>
      </main>
    </AppLayout>
  );
}
