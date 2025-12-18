
'use client';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useState, useEffect } from 'react';
import { useFirebase, errorEmitter, FirestorePermissionError } from '@/firebase';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { Loader2, Eye, EyeOff, AlertCircle, RefreshCcw } from 'lucide-react';
import { doc, setDoc, serverTimestamp, addDoc, collection, getDoc, query, where, getDocs } from 'firebase/firestore';
import { logActivity } from '@/lib/activity-logger';
import { AspinDimsLogo } from '@/components/icons';
import { Checkbox } from '@/components/ui/checkbox';
import PrivacyPolicyContent from '@/components/privacy-policy-content';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { romblonMunicipalities } from '@/lib/romblon-municipalities';

const registerFormSchema = z.object({
  name: z.string().min(2, { message: "Name must be at least 2 characters." }),
  email: z.string().email({ message: "Please enter a valid email address." }),
  phoneNumber: z.string().regex(/^09\d{9}$/, { message: "Please enter a valid 11-digit PH mobile number (e.g., 09xxxxxxxxx)."}).or(z.literal('')),
  address: z.string().min(5, { message: "Please enter a complete street address." }),
  city: z.string().min(1, { message: "Town/City is a required field." }),
  barangay: z.string().min(1, { message: "Barangay is a required field." }),
  password: z.string().min(8, { message: "Password must be at least 8 characters." })
    .regex(/[a-z]/, { message: "Password must contain at least one lowercase letter." })
    .regex(/[A-Z]/, { message: "Password must contain at least one uppercase letter." })
    .regex(/[0-9]/, { message: "Password must contain at least one number." })
    .regex(/[^a-zA-Z0-9]/, { message: "Password must contain at least one special character." }),
  confirmPassword: z.string(),
  agreedToPrivacy: z.boolean().refine(val => val === true, {
    message: "You must agree to the Privacy Policy to continue.",
  }),
}).refine(data => data.password === data.confirmPassword, {
  message: "Passwords do not match.",
  path: ["confirmPassword"],
});

type RegisterFormValues = z.infer<typeof registerFormSchema>;


export default function RegisterPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPrivacyDialogOpen, setIsPrivacyDialogOpen] = useState(false);
  const [availableBarangays, setAvailableBarangays] = useState<string[]>([]);

  const { auth, firestore } = useFirebase();
  const router = useRouter();

  
  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      name: '',
      email: '',
      phoneNumber: '',
      address: '',
      city: '',
      barangay: '',
      password: '',
      confirmPassword: '',
      agreedToPrivacy: false,
    },
  });

  const selectedCity = form.watch("city");

  useEffect(() => {
    // Open the dialog automatically when the component mounts
    setIsPrivacyDialogOpen(true);
  }, []);
  
  useEffect(() => {
    if (selectedCity) {
      const town = romblonMunicipalities.find(t => t.name === selectedCity);
      setAvailableBarangays(town ? town.barangays : []);
      form.setValue('barangay', ''); // Reset barangay when city changes
    } else {
      setAvailableBarangays([]);
    }
  }, [selectedCity, form]);


  async function onSubmit(data: RegisterFormValues) {
    setError(null);
    if (!auth || !firestore) {
      setError("Registration services are currently unavailable. Please try again later.");
      return;
    };
    setIsLoading(true);
    logActivity(`Attempted registration with email: ${data.email}`, 'info');

    try {
        const usersRef = collection(firestore, 'users');
        const q = query(usersRef, where('email', '==', data.email));
        const querySnapshot = await getDocs(q);
        if (!querySnapshot.empty) {
            throw new Error('This email address is already registered. Please log in instead.');
        }

        const userCredential = await createUserWithEmailAndPassword(auth, data.email, data.password);
        const user = userCredential.user;
        
        await updateProfile(user, { displayName: data.name });

        const userRef = doc(firestore, 'users', user.uid);
        const userPayload = {
            id: user.uid,
            name: data.name,
            email: data.email,
            role: 'dog owner' as const,
            status: 'pending' as const,
            phoneNumber: data.phoneNumber,
            address: data.address,
            city: data.city,
            barangay: data.barangay,
            createdAt: serverTimestamp(),
            province: 'Romblon',
        };
        await setDoc(userRef, userPayload);

        const notificationsCollection = collection(firestore, 'notifications');
        const notificationPayload = {
            recipientId: 'admins',
            senderId: user.uid,
            type: 'new_user' as const,
            message: `New owner registered: ${data.name}`,
            link: `/reports?tab=owners`,
            isRead: false,
            createdAt: serverTimestamp(),
        };
        await addDoc(notificationsCollection, notificationPayload);

        logActivity('Account creation successful, pending approval', 'success');
        router.push('/pending');

    } catch (error: any) {
        logActivity(`Registration failed: ${error.message}`, 'failure');
        if (error.code === 'auth/email-already-in-use') {
            setError('This email address is already registered. Please log in instead.');
        } else {
            setError(error.message);
        }
    } finally {
        setIsLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setError(null);

    if (!form.getValues('agreedToPrivacy')) {
      form.setError('agreedToPrivacy', {
        type: 'manual',
        message: 'You must agree to the Privacy Policy to sign up with Google.',
      });
      return;
    }
    
    if (!auth || !firestore) {
      setError("Registration services are currently unavailable. Please try again later.");
      return;
    };
    setIsGoogleLoading(true);
    logActivity('Attempted registration with Google', 'info');
    const provider = new GoogleAuthProvider();
    
    signInWithPopup(auth, provider)
      .then(async (result) => {
        const user = result.user;
        const userRef = doc(firestore, 'users', user.uid);
        const userDoc = await getDoc(userRef);

        const isNewUser = !userDoc.exists();

        if (isNewUser) {
          const userPayload = {
              id: user.uid,
              name: user.displayName,
              email: user.email,
              role: 'dog owner' as const,
              status: 'pending' as const,
              phoneNumber: user.phoneNumber || '',
              address: '',
              city: '',
              barangay: '', 
              province: 'Romblon',
              createdAt: serverTimestamp(),
          };
          setDoc(userRef, userPayload, { merge: true }).catch(error => {
               errorEmitter.emit('permission-error', new FirestorePermissionError({
                    path: userRef.path,
                    operation: 'create',
                    requestResourceData: userPayload,
                }));
          });
          
          const notificationsCollection = collection(firestore, 'notifications');
          const notificationPayload = {
              recipientId: 'admins',
              senderId: user.uid,
              type: 'new_user' as const,
              message: `New owner from Google: ${user.displayName}`,
              link: `/reports?tab=owners`,
              isRead: false,
              createdAt: serverTimestamp(),
          };
          addDoc(notificationsCollection, notificationPayload).catch(error => {
            errorEmitter.emit('permission-error', new FirestorePermissionError({
                path: notificationsCollection.path,
                operation: 'create',
                requestResourceData: notificationPayload,
            }));
          });
          logActivity('New Google user profile created', 'success');
        }

        logActivity('Google Sign-In successful', 'success');
        
        const finalDoc = await getDoc(userRef);
        if (finalDoc.exists() && finalDoc.data().status === 'approved') {
            router.push('/dashboard');
        } else {
             router.push('/pending');
        }

      }).catch((error: any) => {
        let description = "An unknown error occurred during Google Sign-In.";
        if (error.code === 'auth/popup-closed-by-user') {
            description = "The sign-in pop-up was closed before completing. Please try again.";
        } else if (error.code === 'auth/popup-blocked') {
            description = "The sign-in pop-up was blocked by your browser. Please allow pop-ups for this site and try again.";
        } else if (error.code) {
            description = error.message;
        }

        logActivity(`Google Sign-In failed: ${description}`, 'failure');
        setError(description);
      }).finally(() => {
        setIsGoogleLoading(false);
      });
  };

  const handleDisagree = () => {
    form.setValue('agreedToPrivacy', false);
    setIsPrivacyDialogOpen(false);
  };

  const handleAgree = () => {
    form.setValue('agreedToPrivacy', true, { shouldValidate: true });
    setIsPrivacyDialogOpen(false);
  };

  const resetError = () => {
    setError(null);
  };

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen p-4">
        <Card className="mx-auto max-w-sm w-full bg-card/80 backdrop-blur-lg">
          <CardHeader className="space-y-4 text-center">
             <AlertCircle className="mx-auto h-12 w-12 text-destructive" />
             <CardTitle className="text-2xl">Registration Failed</CardTitle>
             <CardDescription className="text-base">
                An error occurred while creating your account. Please review the message below.
             </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
             <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Error Details</AlertTitle>
                <AlertDescription>
                    {error}
                </AlertDescription>
             </Alert>
             <Button onClick={resetError} className="w-full">
                <RefreshCcw className="mr-2 h-4 w-4" />
                Try Again
             </Button>
              <div className="mt-4 text-center text-sm">
                Already have an account?{' '}
                <Link href="/login" className="underline font-semibold">
                Sign in
                </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center min-h-screen p-4">
      <AlertDialog open={isPrivacyDialogOpen} onOpenChange={setIsPrivacyDialogOpen}>
        <AlertDialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
          <AlertDialogHeader>
            <AlertDialogTitle>Privacy Policy & Terms of Service</AlertDialogTitle>
            <AlertDialogDescription>
              Please read and agree to our Privacy Policy before you can register.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <PrivacyPolicyContent />
          <AlertDialogFooter>
            <AlertDialogCancel onClick={handleDisagree}>Disagree & Exit</AlertDialogCancel>
            <AlertDialogAction onClick={handleAgree}>Agree & Continue</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
        
        <Card className="mx-auto max-w-sm w-full bg-card/80 backdrop-blur-lg">
            <CardHeader className="space-y-4">
            <div className="flex flex-col items-center justify-center gap-2">
                <AspinDimsLogo className="h-16 w-auto" />
                <CardTitle className="text-2xl text-center">Join the ASPIN Community</CardTitle>
            </div>
            <CardDescription className="text-center text-base">
                Create an account to register your dog and help build a safer community. Your registration provides a digital identity for your pet, making it easier to find them if they get lost.
            </CardDescription>
            </CardHeader>
            <CardContent>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        <FormField
                        control={form.control}
                        name="name"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>Full Name</FormLabel>
                            <FormControl>
                                <Input placeholder="Max Robinson" {...field} />
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                        <FormField
                        control={form.control}
                        name="email"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>Email</FormLabel>
                            <FormControl>
                                <Input type="email" placeholder="m@example.com" {...field} />
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                        <FormField
                        control={form.control}
                        name="phoneNumber"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>Phone Number (Optional)</FormLabel>
                            <FormControl>
                                <Input type="tel" placeholder="09171234567" {...field} />
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                       <FormField
                          control={form.control}
                          name="city"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Town/City</FormLabel>
                              <Select onValueChange={field.onChange} defaultValue={field.value}>
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select your municipality" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {romblonMunicipalities.map(town => (
                                    <SelectItem key={town.name} value={town.name}>{town.name}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                         <FormField
                          control={form.control}
                          name="barangay"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Barangay</FormLabel>
                              <Select onValueChange={field.onChange} value={field.value} disabled={!selectedCity}>
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue placeholder={selectedCity ? "Select your barangay" : "Select a town first"} />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {availableBarangays.map(barangay => (
                                    <SelectItem key={barangay} value={barangay}>{barangay}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                        control={form.control}
                        name="address"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>Street Address</FormLabel>
                            <FormControl>
                                <Input type="text" placeholder="123 Rizal St." {...field} onChange={(e) => field.onChange(e.target.value.toUpperCase())} />
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                        <FormField
                        control={form.control}
                        name="password"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>Password</FormLabel>
                            <FormControl>
                                <div className="relative">
                                    <Input type={showPassword ? 'text' : 'password'} {...field} className="pr-10" />
                                    <Button type="button" variant="ghost" size="icon" className="absolute top-1/2 right-2 -translate-y-1/2 h-7 w-7 text-muted-foreground hover:bg-accent hover:text-accent-foreground" onClick={() => setShowPassword(!showPassword)}>
                                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </Button>
                                </div>
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                        <FormField
                        control={form.control}
                        name="confirmPassword"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>Confirm Password</FormLabel>
                            <FormControl>
                                <div className="relative">
                                <Input type={showConfirmPassword ? 'text' : 'password'} {...field} className="pr-10" />
                                <Button type="button" variant="ghost" size="icon" className="absolute top-1/2 right-2 -translate-y-1/2 h-7 w-7 text-muted-foreground hover:bg-accent hover:text-accent-foreground" onClick={() => setShowConfirmPassword(!showConfirmPassword)}>
                                        {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </Button>
                                </div>
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                         <FormField
                            control={form.control}
                            name="agreedToPrivacy"
                            render={({ field }) => (
                                <FormItem className="items-top flex space-x-2 pt-2">
                                <FormControl>
                                    <Checkbox checked={field.value} onCheckedChange={field.onChange} id="terms" />
                                </FormControl>
                                <div className="grid gap-1.5 leading-none">
                                    <label
                                        htmlFor="terms"
                                        className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                                    >
                                       I have read and agree to the <Button type="button" variant="link" className="p-0 h-auto -translate-y-px" onClick={() => setIsPrivacyDialogOpen(true)}>Privacy Policy</Button>.
                                    </label>
                                    <FormMessage />
                                </div>
                                </FormItem>
                            )}
                         />

                    <Button type="submit" className="w-full text-base py-6" disabled={isLoading || isGoogleLoading}>
                        {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Create an account
                    </Button>
                    </form>
                </Form>
                <Button variant="outline" className="w-full text-base py-6 mt-4" type="button" onClick={handleGoogleSignUp} disabled={isLoading || isGoogleLoading}>
                    {isGoogleLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Sign up with Google
                </Button>
            <div className="mt-4 text-center text-sm">
                Already have an account?{' '}
                <Link href="/login" className="underline font-semibold">
                Sign in
                </Link>
            </div>
            <div className="mt-2 text-center text-sm">
                <Link href="/" className="underline font-semibold">
                Back to Home
                </Link>
            </div>
            </CardContent>
        </Card>
    </div>
  );
}
