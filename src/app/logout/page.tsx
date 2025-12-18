
'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useFirebase } from '@/firebase';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AspinDimsLogo } from '@/components/icons';
import { CheckCircle, AlertCircle, Info, Activity, Star, Loader2 } from 'lucide-react';
import { getActivities, clearActivities, logActivity } from '@/lib/activity-logger';
import { ActivityLog, Feedback } from '@/lib/definitions';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

function FeedbackForm({ onSubmitted, onCancel }: { onSubmitted: () => void, onCancel: () => void }) {
  const { firestore } = useFirebase();
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!firestore) {
      setError('Could not connect to the database.');
      return;
    }
    if (rating === 0) {
      setError('Please provide a star rating.');
      return;
    }
    if (comment.trim().length < 10) {
      setError('Please provide a comment of at least 10 characters.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const feedbackData = {
        rating,
        comment,
        userId: 'anonymous_logout',
        userRole: 'guest',
        submittedAt: serverTimestamp(),
      };
      await addDoc(collection(firestore, 'feedback'), feedbackData);
      logActivity('Submitted feedback on logout', 'success');
      sessionStorage.setItem('sessionFeedback', JSON.stringify({ rating, comment }));
      onSubmitted();
    } catch (e) {
      console.error('Logout feedback submission failed:', e);
      setError('Could not submit feedback. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
      <AlertDialogContent>
        <AlertDialogHeader>
            <AlertDialogTitle>Before you go...</AlertDialogTitle>
            <AlertDialogDescription>
                Help us improve the platform by sharing your feedback.
            </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-4 text-left">
        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
        <div className="space-y-2">
            <label className="text-sm font-medium">How was your experience?</label>
            <div className="flex items-center gap-1" onMouseLeave={() => setHoverRating(0)}>
            {[...Array(5)].map((_, index) => (
                <Star
                key={index}
                className={cn('h-8 w-8 cursor-pointer transition-colors', (hoverRating || rating) > index ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300')}
                onClick={() => setRating(index + 1)}
                onMouseEnter={() => setHoverRating(index + 1)}
                />
            ))}
            </div>
        </div>
        <div className="space-y-2">
            <label htmlFor="logout-comment" className="text-sm font-medium">Any comments or suggestions?</label>
            <Textarea
            id="logout-comment"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Your feedback helps us improve."
            />
        </div>
        </div>
        <AlertDialogFooter>
            <AlertDialogCancel onClick={onCancel}>Skip</AlertDialogCancel>
            <AlertDialogAction onClick={handleSubmit} disabled={isSubmitting}>
                 {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Submit Feedback
            </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
  );
}


export default function LogoutPage() {
  const router = useRouter();
  const { auth } = useFirebase();
  const [sessionLogs, setSessionLogs] = useState<ActivityLog[]>([]);
  const [isFeedbackDialogOpen, setIsFeedbackDialogOpen] = useState(false);

  useEffect(() => {
    logActivity('Logout process started', 'info');
    setSessionLogs(getActivities());

    if (auth) {
      auth.signOut().catch(error => {
        console.error("Logout failed:", error);
        logActivity('Logout failed in Firebase', 'failure');
      });
    }

    const feedbackTimer = setTimeout(() => {
      const storedFeedback = sessionStorage.getItem('sessionFeedback');
      if (!storedFeedback) {
        setIsFeedbackDialogOpen(true);
      } else {
        // If feedback already exists, just redirect after the delay
        clearActivities();
        sessionStorage.removeItem('sessionFeedback');
        router.push('/');
      }
    }, 5000); // 5-second delay before showing feedback dialog

    return () => {
      clearTimeout(feedbackTimer);
    };
  }, [auth, router]);
  
  const redirectToHome = () => {
      clearActivities();
      sessionStorage.removeItem('sessionFeedback');
      router.push('/');
  }

  const statusIcons: { [key in ActivityLog['status']]: React.ReactNode } = {
    success: <CheckCircle className="h-4 w-4 text-green-500" />,
    failure: <AlertCircle className="h-4 w-4 text-red-500" />,
    info: <Info className="h-4 w-4 text-blue-500" />,
  };
  
  const statusColors = {
      success: 'text-green-700 dark:text-green-300',
      failure: 'text-red-700 dark:text-red-300',
      info: 'text-blue-700 dark:text-blue-300',
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-muted p-4">
      <div className="mb-8">
        <AspinDimsLogo />
      </div>
      <Card className="w-full max-w-2xl text-center">
        <CardHeader>
          <CardTitle className="text-2xl">You have been successfully logged out.</CardTitle>
          <CardDescription>Thank you for using ASPIN. Here is a summary of your session activity.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6">
           <div className="space-y-4 rounded-lg border bg-background p-4 text-left">
              <div className="flex items-center gap-2 font-semibold">
                <Activity className="h-5 w-5"/>
                <span>Session Activity Log</span>
              </div>
                <ScrollArea className="h-48">
                    <div className="space-y-3 pr-4">
                    {sessionLogs.length > 0 ? sessionLogs.map((log, index) => (
                        <div key={index} className="flex items-start gap-3">
                            <div className="mt-1">{statusIcons[log.status]}</div>
                            <div className="flex-1">
                                <p className={cn("text-sm", statusColors[log.status])}>{log.action}</p>
                                <p className="text-xs text-muted-foreground">{new Date(log.timestamp).toLocaleTimeString()}</p>
                            </div>
                        </div>
                    )) : (
                        <p className="text-sm text-muted-foreground text-center pt-8">No activity was logged during this session.</p>
                    )}
                    </div>
                </ScrollArea>
           </div>
           <div className="text-sm text-muted-foreground">
                You will be redirected shortly...
            </div>
        </CardContent>
      </Card>
      <AlertDialog open={isFeedbackDialogOpen}>
          <FeedbackForm onSubmitted={redirectToHome} onCancel={redirectToHome} />
      </AlertDialog>
    </div>
  );
}
