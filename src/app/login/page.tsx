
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
import { useState } from 'react';
import { useFirebase } from '@/firebase';
import { signInWithEmailAndPassword, GoogleAuthProvider, signInWithPopup, User, sendPasswordResetEmail } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { Loader2, Eye, EyeOff, AlertCircle, CheckCircle } from 'lucide-react';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { logActivity } from '@/lib/activity-logger';
import { AspinDimsLogo } from '@/components/icons';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

function ResetPasswordDialog() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const { auth } = useFirebase();

  const handlePasswordReset = async () => {
    if (!auth || !email) {
      setError("Please enter a valid email address.");
      return;
    }
    
    setIsLoading(true);
    setError(null);
    setSuccess(false);
    logActivity(`Password reset requested for: ${email}`, 'info');

    try {
      await sendPasswordResetEmail(auth, email);
      setSuccess(true);
      logActivity(`Password reset email sent successfully to: ${email}`, 'success');
    } catch (error: any) {
        logActivity(`Password reset failed for ${email}: ${error.message}`, 'failure');
        if (error.code === 'auth/user-not-found') {
            setError("No account found with this email address.");
        } else {
            setError("Failed to send reset email. Please try again.");
        }
    } finally {
        setIsLoading(false);
    }
  }

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Reset Your Password</DialogTitle>
        <DialogDescription>
          Enter your account's email address below and we will send you a link to reset your password.
        </DialogDescription>
      </DialogHeader>
      <div className="py-4 space-y-4">
        {success ? (
             <Alert variant="default" className="bg-green-50 border-green-200 dark:bg-green-950 dark:border-green-800">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <AlertTitle className="text-green-800 dark:text-green-300">Email Sent!</AlertTitle>
                <AlertDescription className="text-green-700 dark:text-green-400">
                    A password reset link has been sent to <strong>{email}</strong>. Please check your inbox.
                </AlertDescription>
            </Alert>
        ) : (
            <>
            {error && <Alert variant="destructive"><AlertCircle className="h-4 w-4" /><AlertTitle>Error</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}
            <div className="space-y-2">
                <Label htmlFor="reset-email">Email Address</Label>
                <Input
                    id="reset-email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading}
                />
            </div>
            </>
        )}
      </div>
       <DialogFooter>
        {!success && (
             <Button onClick={handlePasswordReset} disabled={isLoading}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Send Reset Link
            </Button>
        )}
      </DialogFooter>
    </DialogContent>
  );
}


export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const { auth, firestore } = useFirebase();
  const router = useRouter();

  const checkUserRoleAndRedirect = async (user: User) => {
    if (!firestore || !auth) return;
    const userDocRef = doc(firestore, 'users', user.uid);
    const userDoc = await getDoc(userDocRef);

    if (userDoc.exists()) {
        const userData = userDoc.data();
        const role = userData.role;

        if (role === 'admin' || role === 'dog owner' || role === 'barangay representative') {
            logActivity('Login successful', 'success');
            router.push('/dashboard');
        } else {
            await auth.signOut();
            logActivity('Login failed: Insufficient permissions', 'failure');
            setError('You do not have the required role to access this application.');
        }
    } else {
         // If the user signed in with Google and doesn't have a profile, create one.
         if (user.providerData.some(p => p.providerId === 'google.com')) {
             await setDoc(userDocRef, {
                id: user.uid,
                name: user.displayName,
                email: user.email,
                role: 'dog owner',
                phoneNumber: user.phoneNumber || '',
                address: '',
                 city: 'Unknown',
                 barangay: 'Unknown',
                 province: 'Romblon',
                createdAt: serverTimestamp(),
            }, { merge: true });
            logActivity('New user profile created via Google Sign-In on login page', 'success');
            // Re-run the check now that the profile exists.
            await checkUserRoleAndRedirect(user);
         } else {
            // For email/password sign-in, if no profile exists, it's an error.
            await auth.signOut();
            logActivity('Login failed: User profile not found', 'failure');
            setError('User profile not found. Please contact an administrator.');
         }
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) return;
    setIsLoading(true);
    setError(null);
    logActivity(`Attempted login with email: ${email}`, 'info');
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      await checkUserRoleAndRedirect(userCredential.user);
    } catch (error: any) {
      logActivity(`Login failed: ${error.message}`, 'failure');
      let description = "An unknown error occurred. Please try again.";
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
        description = "Invalid email or password. Please check your credentials and try again.";
      } else if (error.code) {
        description = error.message;
      }
      setError(description);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    if (!auth || !firestore) return;
    setIsGoogleLoading(true);
    setError(null);
    logActivity('Attempted login with Google', 'info');
    const provider = new GoogleAuthProvider();
    
    signInWithPopup(auth, provider)
      .then(async (result) => {
        await checkUserRoleAndRedirect(result.user);
      })
      .catch((error: any) => {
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
      })
      .finally(() => {
        setIsGoogleLoading(false);
      });
  };


  return (
    <Dialog>
    <div className="flex items-center justify-center min-h-screen p-4">
      <ResetPasswordDialog />
      <Card className="mx-auto max-w-md w-full bg-card/80 backdrop-blur-lg">
        <CardHeader className="space-y-4">
            <div className="flex flex-col items-center justify-center gap-2">
                <AspinDimsLogo className="h-16 w-auto" />
                <CardTitle className="text-3xl text-center">Secure Account Access</CardTitle>
            </div>
            <CardDescription className="text-center text-base">
                Log in to manage your profiles. All actions are logged for security and auditing purposes.
            </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin}>
            <div className="grid gap-4">
              {error && (
                  <Alert variant="destructive">
                      <AlertCircle className="h-4 w-4" />
                      <AlertTitle>Login Failed</AlertTitle>
                      <AlertDescription>
                          {error}
                      </AlertDescription>
                  </Alert>
              )}
              <div className="grid gap-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="m@example.com"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <div className="flex items-center">
                  <Label htmlFor="password">Password</Label>
                   <DialogTrigger asChild>
                      <Button
                        type="button"
                        variant="link"
                        className="ml-auto inline-block text-sm underline hover:text-primary p-0 h-auto"
                      >
                        Forgot your password?
                      </Button>
                    </DialogTrigger>
                </div>
                <div className="relative">
                    <Input 
                        id="password" 
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        className="pr-10"
                    />
                     <Button type="button" variant="ghost" size="icon" className="absolute top-1/2 right-2 -translate-y-1/2 h-7 w-7 text-muted-foreground hover:bg-accent hover:text-accent-foreground" onClick={() => setShowPassword(!showPassword)}>
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                </div>
              </div>
              <Button type="submit" className="w-full text-base py-6" disabled={isLoading || isGoogleLoading}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Login
              </Button>
              <Button variant="outline" className="w-full text-base py-6" type="button" onClick={handleGoogleLogin} disabled={isLoading || isGoogleLoading}>
                {isGoogleLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Login with Google
              </Button>
            </div>
          </form>
          <div className="mt-4 text-center text-sm">
            Don&apos;t have an account?{' '}
            <Link href="/register" className="underline font-semibold hover:text-primary">
              Sign up
            </Link>
          </div>
          <div className="mt-2 text-center text-sm">
            <Link href="/" className="underline font-semibold hover:text-primary">
              Back to Home
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
    </Dialog>
  );
}
