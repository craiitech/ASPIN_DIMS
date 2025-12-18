

'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  CalendarIcon,
  Loader2,
  CheckCircle,
  Search,
  Camera,
  Video,
  AlertTriangle,
  Lightbulb,
  Dog as DogIcon,
  ShieldQuestion,
  X,
  Upload,
  Play,
  Pause,
} from 'lucide-react';
import { useState, useEffect, useRef, Suspense, useCallback } from 'react';
import {
  collection,
  addDoc,
  serverTimestamp,
  getDoc,
  doc,
  where,
  query,
  getDocs,
  updateDoc,
} from 'firebase/firestore';
import { format } from 'date-fns';
import dynamic from 'next/dynamic';
import jsQR from 'jsqr';
import Image from 'next/image';
import Link from 'next/link';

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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { logActivity } from '@/lib/activity-logger';
import {
  useFirebase,
  useUser,
  errorEmitter,
  FirestorePermissionError,
  useDoc,
  useMemoFirebase,
} from '@/firebase';
import { Skeleton } from '@/components/ui/skeleton';
import { DogProfile, UserProfile } from '@/lib/definitions';
import { useToast } from '@/hooks/use-toast';
import { AspinDimsLogo } from '@/components/icons';
import { cn } from '@/lib/utils';
import { addNotification } from '@/lib/notifications';
import { suggestDogMatches } from '@/ai/flows/dog-recognition-suggestions';
import { Label } from '@/components/ui/label';
import { romblonMunicipalities } from '@/lib/romblon-municipalities';

// Dynamically import MapDisplay with SSR disabled
const MapDisplay = dynamic(() => import('@/components/ui/map-display'), {
  ssr: false,
  loading: () => <Skeleton className="h-[400px] w-full" />,
});

const reportSchema = z.object({
  incidentType: z.enum(
    ['Lost', 'Found', 'Accident', 'Abused Dog', 'Biting Incident'],
    {
      required_error: 'You need to select an incident type.',
    }
  ),
  location: z.string().min(5, 'A location description or address is required.'),
  city: z.string().min(1, 'Please select the city/municipality.'),
  barangay: z.string().min(1, 'Please select the barangay.'),
  nearestLandmark: z.string().optional(),
  locationCoordinates: z.string().optional(),
  description: z
    .string()
    .min(10, 'Please provide a detailed description.')
    .max(500),
  reporterContact: z
    .string()
    .regex(/^09\d{9}$/, 'Please enter a valid PH mobile number (09xxxxxxxxx).'),
  dogId: z.string().optional(),
  incidentPhotoUrls: z.array(z.string()).optional(), // Array of Base64 data URIs
});

type ReportFormValues = z.infer<typeof reportSchema>;

function SuccessView({ isGuest }: { isGuest: boolean }) {
  const router = useRouter();
  const [countdown, setCountdown] = useState(5);

  useEffect(() => {
    const destination = isGuest ? '/' : '/dashboard';
    if (countdown <= 0) {
      router.push(destination);
      return;
    }

    const timer = setInterval(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [countdown, router, isGuest]);

  const buttonText = isGuest ? 'Return to Home Page' : 'Return to Dashboard';

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-4 md:gap-8 md:p-8">
      <Card className="w-full max-w-lg text-center">
        <CardHeader>
          <CheckCircle className="mx-auto h-16 w-16 text-green-500" />
          <CardTitle className="mt-4 text-2xl">Report Submitted</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">
            The incident report has been submitted. You will now be redirected.
          </p>
          <Button
            onClick={() => router.push(isGuest ? '/' : '/dashboard')}
            className="mt-6 w-full"
          >
            {buttonText} {countdown > 0 ? `(${countdown})` : ''}
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}

function IdentificationDialog({
  onDogSelect,
  onDialogChange,
  mode,
}: {
  onDogSelect: (dogId: string) => void;
  onDialogChange: (open: boolean) => void;
  mode: 'link' | 'redirect';
}) {
  const { firestore } = useFirebase();
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hasCameraPermission, setHasCameraPermission] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const [activeTab, setActiveTab] = useState('scan');
  const [scanStatus, setScanStatus] = useState<'scanning' | 'success' | 'error'>(
    'scanning'
  );
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const { toast } = useToast();

  // State for photo identification
  const [isIdentifying, setIsIdentifying] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [suggestedMatches, setSuggestedMatches] = useState<DogProfile[]>([]);
  const [noMatchesFound, setNoMatchesFound] = useState(false);
  const [isNotADog, setIsNotADog] = useState(false);
  const [dialogAlert, setDialogAlert] = useState<string | null>(null);
  const liveIdentificationIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const [isLiveIdentificationPaused, setIsLiveIdentificationPaused] = useState(false);


  // State for PRN identification
  const [prnInput, setPrnInput] = useState('');
  const [isFindingByPrn, setIsFindingByPrn] = useState(false);
  const [prnResult, setPrnResult] = useState<DogProfile | null>(null);
  const [prnNotFound, setPrnNotFound] = useState(false);

  // Function to handle the recognition logic
  const handleRecognize = useCallback(async (image: string | null) => {
    if (!image || !firestore) return;
    setIsIdentifying(true);
    setSuggestedMatches([]);
    setNoMatchesFound(false);
    setIsNotADog(false);
    setDialogAlert(null);
    logActivity('Initiating AI dog recognition from incident report', 'info');
    try {
        const response = await suggestDogMatches({ photoDataUri: image });
        if (!response.isDog) {
            logActivity('AI recognition result: Not a dog', 'info');
            setIsNotADog(true);
            return;
        }
        logActivity('AI recognition result: Is a dog', 'success');
        setNoMatchesFound(true);
    } catch (error) {
        console.error('Dog recognition failed:', error);
        logActivity(`AI recognition failed: ${error}`, 'failure');
        setDialogAlert('Could not process the image. Please try again.');
    } finally {
        setIsIdentifying(false);
    }
  }, [firestore]);
  
  // Effect for camera and scanning logic
  useEffect(() => {
    let stream: MediaStream | null = null;

    const startCamera = async () => {
        if (activeTab === 'prn' || !videoRef.current) return;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
            setHasCameraPermission(true);
            videoRef.current.srcObject = stream;
            videoRef.current.play();
            
            if (activeTab === 'scan') {
                setIsScanning(true);
            } else if (activeTab === 'identify' && !isLiveIdentificationPaused) {
                // Start live identification loop
                liveIdentificationIntervalRef.current = setInterval(() => {
                    if (videoRef.current && canvasRef.current) {
                        const canvas = canvasRef.current;
                        const video = videoRef.current;
                        canvas.width = video.videoWidth;
                        canvas.height = video.videoHeight;
                        canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
                        const dataUri = canvas.toDataURL('image/jpeg', 0.8);
                        handleRecognize(dataUri);
                    }
                }, 3000); // Run every 3 seconds
            }

        } catch (error) {
            console.error('Error accessing camera:', error);
            setHasCameraPermission(false);
            if (activeTab !== 'prn') {
                toast({
                    variant: 'destructive',
                    title: 'Camera Access Denied',
                    description: 'Please enable camera permissions in your browser settings.',
                });
            }
        }
    };
    
    startCamera();

    return () => {
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
        }
        if (liveIdentificationIntervalRef.current) {
            clearInterval(liveIdentificationIntervalRef.current);
        }
        setIsScanning(false);
    };
  }, [activeTab, toast, handleRecognize, isLiveIdentificationPaused]);


  // QR Code Scanning Effect
  useEffect(() => {
    if (
      !isScanning ||
      activeTab !== 'scan' ||
      !videoRef.current ||
      !canvasRef.current
    )
      return;

    setScanStatus('scanning');
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d', { willReadFrequently: true });

    let animationFrameId: number;

    const tick = () => {
      if (video.readyState === video.HAVE_ENOUGH_DATA && context) {
        canvas.height = video.videoHeight;
        canvas.width = video.videoWidth;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });

        if (code) {
          setIsScanning(false);
          // Use regex to find the dog ID at the end of the URL path
          const match = code.data.match(/\/dogs\/([a-zA-Z0-9]+)$/);
          const dogId = match ? match[1] : null;

          if (dogId) {
            logActivity(`Scanned QR code and found dog: ${dogId}`, 'success');
            setScanStatus('success');

            if (mode === 'redirect') {
              setScanMessage('Dog profile found! Redirecting...');
              setTimeout(() => {
                router.push(`/dogs/${dogId}`);
              }, 1500);
            } else {
              setScanMessage(`Success! Dog profile found. Linking now...`);
              setTimeout(() => {
                onDogSelect(dogId);
                onDialogChange(false);
              }, 1500);
            }
          } else {
            logActivity(`Scanned invalid QR code data: ${code.data}`, 'failure');
            setScanStatus('error');
            setScanMessage('Invalid QR Code. This is not a valid ASPIN DIMS code.');
            setTimeout(() => {
              setScanMessage(null);
              setIsScanning(true);
            }, 2000);
          }
          return;
        }
      }
      if (isScanning) {
        // Continue ticking only if we are still scanning
        animationFrameId = requestAnimationFrame(tick);
      }
    };

    animationFrameId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [isScanning, activeTab, onDogSelect, onDialogChange, router, mode]);

  const resetIdentifyState = () => {
    setCapturedImage(null);
    setSuggestedMatches([]);
    setNoMatchesFound(false);
    setIsNotADog(false);
    setPrnInput('');
    setPrnResult(null);
    setPrnNotFound(false);
    setIsLiveIdentificationPaused(false);
  };

  const handleTabChange = (value: string) => {
    setActiveTab(value);
    setIsScanning(value === 'scan');
    resetIdentifyState();
  };

  const handleManualCapture = () => {
    if (!videoRef.current || !canvasRef.current) return;
    setIsLiveIdentificationPaused(true); // Pause live loop
    if (liveIdentificationIntervalRef.current) {
        clearInterval(liveIdentificationIntervalRef.current);
    }
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    if (context) {
      canvas.height = video.videoHeight;
      canvas.width = video.videoWidth;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUri = canvas.toDataURL('image/jpeg');
      logActivity('Manually captured photo for AI identification', 'info');
      setCapturedImage(dataUri);
      handleRecognize(dataUri); // Manually trigger recognition
    }
  };

  const handleResumeLive = () => {
    setIsLiveIdentificationPaused(false);
    setCapturedImage(null);
  }

  const handleDogSelected = (dogId: string) => {
    logActivity(`Selected dog ${dogId} from AI results`, 'info');
    if (mode === 'redirect') {
      router.push(`/dogs/${dogId}`);
    } else {
      onDogSelect(dogId);
      onDialogChange(false);
    }
  };

  const handleFindByPrn = async () => {
    if (!prnInput || !firestore) return;
    setIsFindingByPrn(true);
    setPrnResult(null);
    setPrnNotFound(false);
    logActivity(`Searching for dog with PRN: ${prnInput}`, 'info');

    try {
        const q = query(collection(firestore, 'dogProfiles'), where('petRegistrationNumber', '==', prnInput.toUpperCase().trim()));
        const querySnapshot = await getDocs(q);

        if (querySnapshot.empty) {
            setPrnNotFound(true);
            logActivity(`No dog found with PRN: ${prnInput}`, 'info');
        } else {
            const dogData = querySnapshot.docs[0].data() as DogProfile;
            setPrnResult(dogData);
            logActivity(`Found dog ${dogData.name} with PRN: ${prnInput}`, 'success');
        }
    } catch (error) {
        console.error("Error finding dog by PRN:", error);
        logActivity(`Error finding dog by PRN: ${error}`, 'failure');
        setDialogAlert('An error occurred while searching. Please try again.');
    } finally {
        setIsFindingByPrn(false);
    }
  };


  const scannerBoxClass = cn(
    'absolute inset-0 border-[30px] transition-colors duration-300',
    scanStatus === 'scanning' && 'border-black/30',
    scanStatus === 'success' && 'border-green-500/50',
    scanStatus === 'error' && 'border-red-500/50'
  );
  const scannerCornersClass = cn(
    'absolute -top-1 -left-1 h-12 w-12 border-t-4 border-l-4 rounded-tl-lg',
    'transition-colors duration-300',
    scanStatus === 'scanning' && 'border-primary',
    scanStatus === 'success' && 'border-green-500',
    scanStatus === 'error' && 'border-red-500'
  );

  return (
    <>
      <DialogHeader>
        <DialogTitle>Identify Dog</DialogTitle>
        <DialogDescription>
          Scan a QR code, use a photo, or enter a PRN to find the dog in our system.
        </DialogDescription>
      </DialogHeader>
      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="scan">Scan QR</TabsTrigger>
          <TabsTrigger value="identify">Use Photo</TabsTrigger>
          <TabsTrigger value="prn">By PRN</TabsTrigger>
        </TabsList>
        <TabsContent value="scan">
          <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-slate-900 flex items-center justify-center mt-4">
            <video
              ref={videoRef}
              className="w-full h-full object-cover"
              autoPlay
              muted
              playsInline
            />
            <canvas ref={canvasRef} className="hidden" />
            <div className={scannerBoxClass}></div>
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3/4 h-3/4">
              <div className={scannerCornersClass}></div>
              <div
                className={cn(
                  scannerCornersClass,
                  'left-auto -right-1 -top-1 rounded-tl-none rounded-tr-lg border-l-0 border-r-4'
                )}
              ></div>
              <div
                className={cn(
                  scannerCornersClass,
                  'top-auto -bottom-1 -left-1 rounded-tl-none rounded-bl-lg border-t-0 border-b-4'
                )}
              ></div>
              <div
                className={cn(
                  scannerCornersClass,
                  'left-auto top-auto -bottom-1 -right-1 rounded-tl-none rounded-br-lg border-l-0 border-t-0 border-b-4 border-r-4'
                )}
              ></div>
            </div>
            {scanMessage && (
              <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
                <div className="text-center text-white p-4">
                  {scanStatus === 'success' && (
                    <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-2" />
                  )}
                  {scanStatus === 'error' && (
                    <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-2" />
                  )}
                  <p className="font-semibold">{scanMessage}</p>
                </div>
              </div>
            )}
            {isScanning && !scanMessage && (
              <div className="absolute bottom-5 left-1/2 -translate-x-1/2">
                <p className="text-white text-sm bg-black/50 px-3 py-1 rounded-full animate-pulse">
                  Scanning for QR Code...
                </p>
              </div>
            )}
          </div>
        </TabsContent>
        <TabsContent value="identify">
           <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-slate-900 flex items-center justify-center mt-4">
                <video ref={videoRef} className={cn("w-full h-full object-cover", capturedImage && "hidden")} autoPlay muted playsInline />
                {capturedImage && (
                    <Image src={capturedImage} alt="Manually captured dog" fill style={{ objectFit: 'cover' }} />
                )}
                <canvas ref={canvasRef} className="hidden" />

                {!isLiveIdentificationPaused && !capturedImage && (
                    <div className="absolute bottom-5 left-1/2 -translate-x-1/2">
                        <p className="text-white text-sm bg-black/50 px-3 py-1 rounded-full animate-pulse">
                            <Loader2 className="inline-block mr-2 h-4 w-4 animate-spin" />
                            Live identification active...
                        </p>
                    </div>
                )}
            </div>
            
            <div className="grid grid-cols-2 gap-2 mt-4">
                {isLiveIdentificationPaused ? (
                    <Button onClick={handleResumeLive} className="col-span-2">
                        <Play className="mr-2 h-4 w-4" /> Resume Live Identification
                    </Button>
                ) : (
                    <Button onClick={handleManualCapture} disabled={!hasCameraPermission} className="col-span-2">
                        <Camera className="mr-2 h-4 w-4" /> Pause and Capture Manually
                    </Button>
                )}
            </div>

            <div className="mt-4">
                {isIdentifying && (
                <div className="text-center py-4">
                    <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
                    <p className="mt-2 text-sm text-muted-foreground">Analyzing...</p>
                </div>
                )}
                 {noMatchesFound && (
                <div className="text-center py-4 bg-muted rounded-md">
                    <DogIcon className="mx-auto h-8 w-8 text-muted-foreground" />
                    <p className="mt-2 text-sm text-muted-foreground">
                    The AI confirmed this is a dog, but no direct matches were found
                    in our records.
                    </p>
                </div>
                )}
                {isNotADog && (
                <div className="text-center py-4 bg-muted rounded-md">
                    <ShieldQuestion className="mx-auto h-8 w-8 text-muted-foreground" />
                    <p className="mt-2 text-sm text-muted-foreground">
                    The image does not appear to contain a dog.
                    </p>
                </div>
                )}
            </div>
        </TabsContent>
        <TabsContent value="prn">
            <div className="space-y-4 mt-4">
                <div className="space-y-2">
                    <Label htmlFor="prn-input">Pet Registration Number</Label>
                    <div className="flex gap-2">
                        <Input 
                            id="prn-input" 
                            placeholder="e.g., A-001" 
                            value={prnInput}
                            onChange={(e) => setPrnInput(e.target.value)}
                        />
                        <Button onClick={handleFindByPrn} disabled={isFindingByPrn || !prnInput}>
                            {isFindingByPrn ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                        </Button>
                    </div>
                </div>
                <div className="mt-4">
                    {isFindingByPrn && (
                        <div className="text-center py-4">
                            <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
                            <p className="mt-2 text-sm text-muted-foreground">Searching for PRN...</p>
                        </div>
                    )}
                    {prnResult && (
                        <>
                           <h3 className="font-semibold mb-2">Result</h3>
                           <Card
                                key={prnResult.id}
                                className="overflow-hidden hover:shadow-lg transition-shadow cursor-pointer"
                                onClick={() => handleDogSelected(prnResult.id)}
                            >
                                <Image
                                    src={prnResult.mainPhotoUrl}
                                    alt={`Photo of ${prnResult.name}`}
                                    width={200}
                                    height={150}
                                    className="w-full aspect-video object-cover"
                                />
                                <div className="p-3">
                                    <h4 className="font-semibold">{prnResult.name}</h4>
                                    <p className="text-sm text-muted-foreground">{prnResult.breed}</p>
                                </div>
                            </Card>
                        </>
                    )}
                    {prnNotFound && (
                        <div className="text-center py-4 bg-muted rounded-md">
                            <ShieldQuestion className="mx-auto h-8 w-8 text-muted-foreground" />
                            <p className="mt-2 text-sm text-muted-foreground">
                                No dog found with that Pet Registration Number.
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </TabsContent>
      </Tabs>
      {!hasCameraPermission && activeTab !== 'prn' && (
        <Alert variant="destructive" className="mt-4">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Camera Access Required</AlertTitle>
          <AlertDescription>
            Please allow camera access in your browser settings to use this
            feature.
          </AlertDescription>
        </Alert>
      )}
      {dialogAlert && (
        <Alert variant="destructive" className="mt-4">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Action Failed</AlertTitle>
          <AlertDescription>{dialogAlert}</AlertDescription>
        </Alert>
      )}
    </>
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


function ReportIncidentPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dogIdFromQuery = searchParams.get('dogId');
  const actionParam = searchParams.get('action'); // To auto-open dialog

  const { firestore } = useFirebase();
  const { user } = useUser();
  const userRef = useMemoFirebase(() => (firestore && user ? doc(firestore, 'users', user.uid) : null), [firestore, user]);
  const { data: userProfile } = useDoc<UserProfile>(userRef);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionSuccess, setSubmissionSuccess] = useState(false);
  const [mapPosition, setMapPosition] = useState<[number, number]>([
    14.5995, 120.9842,
  ]);
  const [isClient, setIsClient] = useState(false);
  const [currentDateTime, setCurrentDateTime] = useState(new Date());
  const [isIdentifyDialogOpen, setIsIdentifyDialogOpen] = useState(
    actionParam === 'scan'
  );
  const [linkedDog, setLinkedDog] = useState<DogProfile | null>(null);
  const [pageAlert, setPageAlert] = useState<string | null>(null);

  // New states for camera/file upload feature
  const [isPhotoDialogVisible, setIsPhotoDialogVisible] = useState(false);
  const [isCameraViewVisible, setIsCameraViewVisible] = useState(false);
  const hiddenFileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { toast } = useToast();
  const [availableBarangays, setAvailableBarangays] = useState<string[]>([]);

  const identificationMode = actionParam === 'scan' ? 'redirect' : 'link';

  useEffect(() => {
    setIsClient(true);
    const timer = setInterval(() => setCurrentDateTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const form = useForm<ReportFormValues>({
    resolver: zodResolver(reportSchema),
    defaultValues: {
      dogId: dogIdFromQuery || '',
      location: '',
      barangay: userProfile?.barangay || '',
      city: userProfile?.city || '',
      nearestLandmark: '',
      locationCoordinates: '14.5995, 120.9842',
      incidentType: undefined,
      description: '',
      reporterContact: userProfile?.phoneNumber || '',
      incidentPhotoUrls: [],
    },
  });

  const incidentPhotoUrls = form.watch('incidentPhotoUrls') || [];
  const selectedCity = form.watch("city");
  
  useEffect(() => {
    if (selectedCity) {
      const town = romblonMunicipalities.find(t => t.name === selectedCity);
      setAvailableBarangays(town ? town.barangays : []);
      form.setValue('barangay', ''); // Reset barangay when city changes
    } else {
      setAvailableBarangays([]);
    }
  }, [selectedCity, form]);

  useEffect(() => {
    if (identificationMode === 'redirect' && !isIdentifyDialogOpen) {
      router.back();
    }
  }, [isIdentifyDialogOpen, identificationMode, router]);

  useEffect(() => {
    if (dogIdFromQuery && !form.getValues('dogId')) {
      form.setValue('dogId', dogIdFromQuery);
    }
  }, [dogIdFromQuery, form]);

  useEffect(() => {
    if (form.getValues('dogId') && firestore) {
      const fetchDog = async () => {
        const dogRef = doc(firestore, 'dogProfiles', form.getValues('dogId')!);
        const dogSnap = await getDoc(dogRef);
        if (dogSnap.exists()) {
          setLinkedDog(dogSnap.data() as DogProfile);
        }
      };
      fetchDog();
    } else {
      setLinkedDog(null);
    }
  }, [form.getValues('dogId'), firestore]);

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          setMapPosition([latitude, longitude]);
          form.setValue('locationCoordinates', `${latitude}, ${longitude}`);
        },
        (error) => {
          console.error('Geolocation error:', error);
        }
      );
    }
  }, [form]);
  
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
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    const currentPhotos = form.getValues('incidentPhotoUrls') || [];
    form.setValue('incidentPhotoUrls', [...currentPhotos, dataUrl]);
    setIsCameraViewVisible(false);
    setIsPhotoDialogVisible(false);
  };
  
  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files) {
        const currentPhotos = form.getValues('incidentPhotoUrls') || [];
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
            form.setValue('incidentPhotoUrls', [...currentPhotos, ...resizedImages]);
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


  const handleDogSelected = (dogId: string) => {
    form.setValue('dogId', dogId);
  };

  const removePhoto = (indexToRemove: number) => {
    const currentPhotos = form.getValues('incidentPhotoUrls') || [];
    form.setValue(
      'incidentPhotoUrls',
      currentPhotos.filter((_, index) => index !== indexToRemove)
    );
  };

  async function onSubmit(data: ReportFormValues) {
    if (!firestore) return;
    setIsSubmitting(true);
    setPageAlert(null);
    logActivity(`Submitting incident report of type "${data.incidentType}"`, 'info');

    const reportDate = format(new Date(), 'yyyy-MM-dd HH:mm:ss');
    const newReportData = {
      ...data,
      reporterId: user?.uid || 'anonymous',
      reportDate,
      status: 'Open' as const,
    };

    const reportsCollection = collection(firestore, 'incidentReports');

    addDoc(reportsCollection, newReportData)
      .then((docRef) => {
        updateDoc(docRef, { id: docRef.id });
        logActivity('Incident report submitted successfully', 'success');

        addNotification(firestore, {
          recipientId: 'admins',
          senderId: user?.uid || 'anonymous',
          type: 'new_incident',
          message: `New ${data.incidentType} incident reported in ${data.barangay}`,
          link: `/reports?tab=incidents`,
        });

        setIsSubmitting(false);
        setSubmissionSuccess(true);
      })
      .catch((serverError) => {
        logActivity(
          `Incident report submission failed: ${serverError.message}`,
          'failure'
        );
        const permissionError = new FirestorePermissionError({
          path: reportsCollection.path,
          operation: 'create',
          requestResourceData: newReportData,
        });
        errorEmitter.emit('permission-error', permissionError);
        setPageAlert(
          'Submission Failed: You may not have permission to perform this action.'
        );
        setIsSubmitting(false);
      });
  }

  const PageContent =
    identificationMode === 'redirect' ? (
      <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
        <Dialog open={isIdentifyDialogOpen} onOpenChange={setIsIdentifyDialogOpen}>
          <DialogContent className="max-w-md">
            <IdentificationDialog
              onDogSelect={handleDogSelected}
              onDialogChange={setIsIdentifyDialogOpen}
              mode={identificationMode}
            />
          </DialogContent>
        </Dialog>
      </main>
    ) : (
      <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
        <div className="max-w-2xl mx-auto w-full grid gap-8">
          <Card>
            <CardHeader>
              <CardTitle>Identify Dog (Optional)</CardTitle>
              <CardDescription>
                If this incident involves a specific dog, use this tool to link their profile to the report.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {linkedDog ? (
                <div className="flex items-center gap-4 p-4 bg-muted rounded-lg">
                  <Image
                    src={linkedDog.mainPhotoUrl}
                    alt={`Photo of ${linkedDog.name}`}
                    width={80}
                    height={80}
                    className="rounded-md object-cover"
                  />
                  <div className="flex-1">
                    <p className="text-sm text-muted-foreground">
                      Linked to Report:
                    </p>
                    <p className="font-bold text-lg">{linkedDog.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {linkedDog.breed}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => form.setValue('dogId', '')}
                  >
                    Unlink
                  </Button>
                </div>
              ) : (
                <Dialog
                  open={isIdentifyDialogOpen}
                  onOpenChange={setIsIdentifyDialogOpen}
                >
                  <DialogTrigger asChild>
                    <Button variant="outline" className="w-full">
                      <Search className="mr-2 h-4 w-4" /> Scan QR, Use Photo, or
                      Find by PRN
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-md">
                    <IdentificationDialog
                      onDogSelect={handleDogSelected}
                      onDialogChange={setIsIdentifyDialogOpen}
                      mode={identificationMode}
                    />
                  </DialogContent>
                </Dialog>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Report an Incident</CardTitle>
              <CardDescription>
                Report a lost, found, or dog-related accident. Your report will
                be sent to administrators.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form
                  onSubmit={form.handleSubmit(onSubmit)}
                  className="space-y-8"
                >
                  {pageAlert && (
                    <Alert variant="destructive">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertTitle>Error</AlertTitle>
                      <AlertDescription>{pageAlert}</AlertDescription>
                    </Alert>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <FormField
                      control={form.control}
                      name="incidentType"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Incident Type</FormLabel>
                          <Select
                            onValueChange={field.onChange}
                            defaultValue={field.value}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select an incident type" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="Lost">Lost Dog</SelectItem>
                              <SelectItem value="Found">Found Dog</SelectItem>
                              <SelectItem value="Accident">
                                Dog-related Accident
                              </SelectItem>
                              <SelectItem value="Abused Dog">Abused Dog</SelectItem>
                              <SelectItem value="Biting Incident">
                                Biting Incident
                              </SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormItem>
                      <FormLabel>Date & Time of Report</FormLabel>
                      <FormControl>
                        <Input
                          value={format(currentDateTime, 'PPP, h:mm:ss a')}
                          disabled
                        />
                      </FormControl>
                      <FormDescription>
                        This is the current system time.
                      </FormDescription>
                    </FormItem>
                  </div>
                  
                   {/* New Image Upload Section */}
                  <FormField
                    control={form.control}
                    name="incidentPhotoUrls"
                    render={() => (
                      <FormItem>
                        <FormLabel>Incident Photos (up to 3)</FormLabel>
                        <div className="grid grid-cols-3 gap-2">
                          {incidentPhotoUrls.map((url, index) => (
                            <div key={index} className="relative aspect-video w-full group">
                              <Image src={url} alt={`Incident photo ${index + 1}`} fill className="rounded-md object-cover" />
                              <Button type="button" variant="destructive" size="icon" className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => removePhoto(index)}>
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          ))}
                          {incidentPhotoUrls.length < 3 && (
                            <Dialog open={isPhotoDialogVisible} onOpenChange={setIsPhotoDialogVisible}>
                              <DialogTrigger asChild>
                                <div className="aspect-video w-full border-2 border-dashed rounded-md flex items-center justify-center cursor-pointer hover:bg-muted">
                                  <div className="text-center">
                                    <Camera className="mx-auto h-8 w-8 text-muted-foreground" />
                                    <p className="text-xs text-muted-foreground mt-1">Add Photo</p>
                                  </div>
                                </div>
                              </DialogTrigger>
                              <DialogContent>
                                <DialogHeader>
                                  <DialogTitle>Add Incident Photo</DialogTitle>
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
                            <Input ref={hiddenFileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileSelect} />
                        </FormControl>
                        <FormDescription>Photos can serve as important evidence for the report.</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                     <FormField
                      control={form.control}
                      name="city"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Town/City</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select municipality" />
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
                                <SelectValue placeholder={selectedCity ? "Select barangay" : "Select a town first"} />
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
                  </div>

                  <FormField
                    control={form.control}
                    name="location"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Specific Location Details</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g., Corner of Rizal Ave and Recto Ave"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          Enter a specific street, sitio, or area name.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="nearestLandmark"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nearest Landmark (Optional)</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g., In front of the blue gate, near the 7-Eleven"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          Provide any nearby landmarks to help pinpoint the
                          location.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="locationCoordinates"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>GPS Coordinates</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g., 14.5995, 120.9842"
                            {...field}
                            disabled
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <div className="space-y-2">
                    <FormLabel>Map Location</FormLabel>
                    <FormDescription>
                      Your approximate location is shown on the map for
                      reference.
                    </FormDescription>
                    {isClient ? (
                      <MapDisplay position={mapPosition} />
                    ) : (
                      <Skeleton className="h-[400px] w-full" />
                    )}
                  </div>
                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Detailed Description</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Describe the dog, the situation, time of incident, etc."
                            className="min-h-32"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="reporterContact"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Your Contact Number</FormLabel>
                        <FormControl>
                          <Input placeholder="09171234567" {...field} />
                        </FormControl>
                        <FormDescription>
                          We will only use this to contact you regarding this
                          report.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={isSubmitting}
                  >
                    {isSubmitting && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    {isSubmitting ? 'Submitting...' : 'Submit Report'}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        </div>
      </main>
    );

  if (submissionSuccess) {
    return user ? (
      <AppLayout>
        <SuccessView isGuest={false} />
      </AppLayout>
    ) : (
      <SuccessView isGuest={true} />
    );
  }

  if (user && identificationMode === 'link') {
    return <AppLayout>{PageContent}</AppLayout>;
  }

  return (
    <div className="flex flex-col min-h-screen bg-muted/40">
      <header className="sticky top-0 z-10 flex h-16 items-center gap-4 border-b bg-background px-4 md:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <AspinDimsLogo className="h-8 w-auto" />
          <span className="text-xl">ASPIN</span>
        </Link>
        <nav className="flex-1 flex justify-end">
          <Button asChild variant="outline">
            <Link href="/">Exit to Home</Link>
          </Button>
        </nav>
      </header>
      {PageContent}
    </div>
  );
}

export default function ReportIncidentPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-full items-center justify-center">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
        </div>
      }
    >
      <ReportIncidentPageInner />
    </Suspense>
  );
}
