
'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, CalendarIcon, Upload, AlertCircle } from 'lucide-react';
import { useEffect, useState, Suspense } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { getStorage, ref as storageRef, uploadString, getDownloadURL } from 'firebase/storage';
import { format, parseISO } from 'date-fns';
import Image from 'next/image';

import { AppLayout } from '@/components/app-layout';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { useFirebase, useUser, useDoc, useMemoFirebase } from '@/firebase';
import { UserProfile } from '@/lib/definitions';
import { Skeleton } from '@/components/ui/skeleton';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { logActivity } from '@/lib/activity-logger';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

const profileFormSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters.'),
  clientBirthday: z.date().optional(),
  phoneNumber: z.string().regex(/^09\d{9}$/, "Please enter a valid PH mobile number (09xxxxxxxxx).").or(z.literal('')),
  province: z.string().min(1, 'Province is required.'),
  city: z.string().min(1, 'Town/City is a required field.'),
  barangay: z.string().min(1, 'Barangay is a required field.'),
  address: z.string().min(5, 'Please enter a valid street address.'),
  organizationName: z.string().optional(),
  organizationAddress: z.string().optional(),
  organizationPhoneNumber: z.string().optional(),
  organizationLogo: z.any().optional(), // For file upload
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;

// Helper function to resize and compress image to WebP
const resizeImageToWebp = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (event) => {
            if (!event.target?.result) {
                return reject(new Error("FileReader did not return a result."));
            }
            const img = new window.Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const MAX_WIDTH = 200; // Small size for a logo
                let width = img.width;
                let height = img.height;

                if (width > height) {
                    if (width > MAX_WIDTH) {
                        height *= MAX_WIDTH / width;
                        width = MAX_WIDTH;
                    }
                } else {
                    const MAX_HEIGHT = 200;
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
                // Convert to WebP format
                const dataUrl = canvas.toDataURL('image/webp', 0.9);
                resolve(dataUrl);
            };
            img.onerror = reject;
            img.src = event.target.result as string;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
};


function SettingsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const { firestore } = useFirebase();
  const { user, isUserLoading } = useUser();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [showCompletionAlert, setShowCompletionAlert] = useState(searchParams.get('new_user') === 'true');


  const userRef = useMemoFirebase(
    () => (firestore && user ? doc(firestore, 'users', user.uid) : null),
    [firestore, user]
  );
  const { data: userProfile, isLoading: isProfileLoading } = useDoc<UserProfile>(userRef);
  const isAdmin = userProfile?.role === 'admin';

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      name: '',
      phoneNumber: '',
      address: '',
      city: '',
      barangay: '',
      province: '',
      organizationName: '',
      organizationAddress: '',
      organizationPhoneNumber: '',
    },
  });

  useEffect(() => {
    if (userProfile) {
      form.reset({
        name: userProfile.name || '',
        clientBirthday: userProfile.clientBirthday ? parseISO(userProfile.clientBirthday) : undefined,
        phoneNumber: userProfile.phoneNumber || '',
        address: userProfile.address || '',
        city: userProfile.city || '',
        barangay: userProfile.barangay || '',
        province: userProfile.province || '',
        organizationName: userProfile.organizationName || '',
        organizationAddress: userProfile.organizationAddress || '',
        organizationPhoneNumber: userProfile.organizationPhoneNumber || '',
      });
      if (userProfile.organizationLogoUrl) {
        setLogoPreview(userProfile.organizationLogoUrl);
      }
    }
  }, [userProfile, form]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      logActivity('Admin selected a logo for upload', 'info');
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoPreview(reader.result as string);
        form.setValue("organizationLogo", file);
      };
      reader.readAsDataURL(file);
    }
  };

  async function onSubmit(data: ProfileFormValues) {
    if (!userRef || !user) return;

    setIsSubmitting(true);
    logActivity('Updating user profile', 'info');
    
    let organizationLogoUrl = userProfile?.organizationLogoUrl || null;

    if (data.organizationLogo instanceof File) {
        try {
            logActivity('Resizing and converting logo to WebP', 'info');
            const webpDataUrl = await resizeImageToWebp(data.organizationLogo);
            
            const storage = getStorage();
            const logoStorageRef = storageRef(storage, `logos/${user.uid}.webp`);
            
            const uploadResult = await uploadString(logoStorageRef, webpDataUrl, 'data_url');
            organizationLogoUrl = await getDownloadURL(uploadResult.ref);
            logActivity('Logo uploaded successfully', 'success');

        } catch (uploadError) {
            console.error("Logo upload failed:", uploadError);
            logActivity('Logo upload failed', 'failure');
            toast({
              title: 'Upload Failed',
              description: 'Could not upload the selected logo. Please try another image.',
              variant: 'destructive',
            });
            setIsSubmitting(false);
            return;
        }
    }

    const { organizationLogo, ...restOfData } = data;
    const updateData: any = {
        ...restOfData,
        clientBirthday: data.clientBirthday ? format(data.clientBirthday, 'yyyy-MM-dd') : null,
    };
    
    if (organizationLogoUrl) {
        updateData.organizationLogoUrl = organizationLogoUrl;
    }

    updateDoc(userRef, updateData)
      .then(() => {
        logActivity('Profile updated successfully', 'success');
        toast({
          title: 'Profile Updated',
          description: 'Your information has been successfully updated.',
        });
        setShowCompletionAlert(false); // Hide alert after successful save
        router.refresh();
      })
      .catch((serverError) => {
        const permissionError = new FirestorePermissionError({
          path: userRef.path,
          operation: 'update',
          requestResourceData: data,
        });
        errorEmitter.emit('permission-error', permissionError);
        logActivity(`Profile update failed: ${serverError.message}`, 'failure');
        toast({
          title: 'Update Failed',
          description: "You don't have permission to edit this profile.",
          variant: 'destructive',
        });
      }).finally(() => {
        setIsSubmitting(false);
      });
  }
  
  const isLoading = isUserLoading || isProfileLoading;

  return (
    <AppLayout>
      <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
        <div className="max-w-2xl mx-auto w-full">
          <h1 className="text-2xl font-bold tracking-tight mb-8">Settings</h1>
          
          {showCompletionAlert && (
            <Alert className="mb-6">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Welcome!</AlertTitle>
              <AlertDescription>
                Please complete your profile information below. Your address is required to register your dog.
              </AlertDescription>
            </Alert>
          )}

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              <Card>
                <CardHeader>
                  <CardTitle>Personal Information</CardTitle>
                  <CardDescription>
                    Update your account details. This information will be displayed on your dog's public profile if found.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {isLoading ? (
                    <div className="space-y-8">
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                    </div>
                  ) : (
                    <div className="space-y-8">
                      <FormField control={form.control} name="name" render={({ field }) => ( <FormItem> <FormLabel>Full Name</FormLabel> <FormControl><Input placeholder="Juan dela Cruz" {...field} /></FormControl> <FormMessage /> </FormItem> )} />
                      <FormField control={form.control} name="clientBirthday" render={({ field }) => ( <FormItem className="flex flex-col"> <FormLabel>Date of Birth</FormLabel> <Popover><PopoverTrigger asChild><FormControl><Button variant={"outline"} className={cn("pl-3 text-left font-normal", !field.value && "text-muted-foreground")} > {field.value ? format(field.value, "PPP") : <span>Pick a date</span>} <CalendarIcon className="ml-auto h-4 w-4 opacity-50" /> </Button></FormControl></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" captionLayout="dropdown-buttons" fromYear={1950} toYear={new Date().getFullYear()} selected={field.value} onSelect={field.onChange} disabled={(date) => date > new Date() || date < new Date("1900-01-01")} initialFocus /></PopoverContent></Popover> <FormMessage /> </FormItem> )} />
                      <FormField control={form.control} name="phoneNumber" render={({ field }) => ( <FormItem> <FormLabel>Phone Number</FormLabel> <FormControl><Input placeholder="09171234567" {...field} /></FormControl> <FormDescription>Your contact number in case your dog is found.</FormDescription> <FormMessage /> </FormItem> )} />
                      <FormField control={form.control} name="province" render={({ field }) => ( <FormItem> <FormLabel>Province</FormLabel> <FormControl><Input placeholder="e.g., Romblon" {...field} /></FormControl> <FormMessage /> </FormItem> )} />
                      <FormField control={form.control} name="city" render={({ field }) => ( <FormItem> <FormLabel>Town/City</FormLabel> <FormControl><Input placeholder="e.g., Odiongan" {...field} /></FormControl> <FormMessage /> </FormItem> )} />
                      <FormField control={form.control} name="barangay" render={({ field }) => ( <FormItem> <FormLabel>Barangay</FormLabel> <FormControl><Input placeholder="e.g., Liwanag" {...field} /></FormControl> <FormMessage /> </FormItem> )} />
                      <FormField control={form.control} name="address" render={({ field }) => ( <FormItem> <FormLabel>Street Address</FormLabel> <FormControl><Input placeholder="123 Rizal St." {...field} /></FormControl> <FormDescription>Your detailed home address (street, house number, etc.).</FormDescription> <FormMessage /> </FormItem> )} />
                    </div>
                  )}
                </CardContent>
              </Card>

              {isAdmin && (
                <Card>
                  <CardHeader>
                    <CardTitle>Organization Information</CardTitle>
                    <CardDescription>
                      This information will be used as the header for generated reports.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                     {isLoading ? (
                        <div className="space-y-8">
                            <Skeleton className="h-10 w-full" />
                            <Skeleton className="h-10 w-full" />
                            <Skeleton className="h-10 w-full" />
                        </div>
                     ) : (
                        <div className="space-y-8">
                             <FormField control={form.control} name="organizationLogo" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Organization Logo</FormLabel>
                                    <div className="flex items-center gap-4">
                                        <div className="w-24 h-24 rounded-lg border-2 border-dashed flex items-center justify-center bg-muted">
                                            {logoPreview ? (
                                                <Image src={logoPreview} alt="Logo preview" width={96} height={96} className="object-contain rounded-md" />
                                            ) : (
                                                <Upload className="h-8 w-8 text-muted-foreground" />
                                            )}
                                        </div>
                                        <FormControl>
                                            <Input type="file" accept="image/png, image/jpeg, image/webp" onChange={handleFileChange} className="max-w-xs" />
                                        </FormControl>
                                    </div>
                                    <FormDescription>Upload a logo for your organization. It will be resized and converted to WebP.</FormDescription>
                                    <FormMessage />
                                </FormItem>
                             )} />
                            <FormField control={form.control} name="organizationName" render={({ field }) => ( <FormItem> <FormLabel>Organization Name</FormLabel> <FormControl><Input placeholder="e.g., ASPIN DIMS Foundation" {...field} /></FormControl> <FormMessage /> </FormItem> )} />
                            <FormField control={form.control} name="organizationAddress" render={({ field }) => ( <FormItem> <FormLabel>Organization Address</FormLabel> <FormControl><Input placeholder="e.g., 123 Community Lane, Quezon City" {...field} /></FormControl> <FormMessage /> </FormItem> )} />
                            <FormField control={form.control} name="organizationPhoneNumber" render={({ field }) => ( <FormItem> <FormLabel>Organization Telephone Number</FormLabel> <FormControl><Input placeholder="e.g., (02) 8123-4567" {...field} /></FormControl> <FormMessage /> </FormItem> )} />
                        </div>
                     )}
                  </CardContent>
                </Card>
              )}

              <div className="flex justify-end">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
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

export default function SettingsPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <SettingsPageContent />
    </Suspense>
  );
}
