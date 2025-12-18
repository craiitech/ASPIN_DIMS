
'use client';

import { useState } from 'react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { Star, Loader2 } from 'lucide-react';
import { useFirebase } from '@/firebase';
import { UserProfile } from '@/lib/definitions';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription, AlertTitle } from './ui/alert';
import { logActivity } from '@/lib/activity-logger';

interface FeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userProfile: UserProfile | null;
}

export function FeedbackDialog({ open, onOpenChange, userProfile }: FeedbackDialogProps) {
  const { firestore } = useFirebase();
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async () => {
    if (!firestore) {
      setError('Could not connect to the database. Please try again later.');
      return;
    }
    if (rating === 0) {
      setError('Please provide a star rating.');
      return;
    }
    if (comment.trim().length < 10) {
      setError('Please provide a comment with at least 10 characters.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setSuccess(false);

    try {
      await addDoc(collection(firestore, 'feedback'), {
        rating,
        comment,
        userId: userProfile?.id || 'anonymous',
        userRole: userProfile?.role || 'guest',
        submittedAt: serverTimestamp(),
      });
      setSuccess(true);
      logActivity('User submitted feedback.', 'success');

       // Store feedback in session storage to show on logout
      sessionStorage.setItem('sessionFeedback', JSON.stringify({ rating, comment }));

    } catch (e) {
      console.error('Feedback submission failed:', e);
      setError('There was an issue submitting your feedback. Please try again.');
       logActivity('Feedback submission failed.', 'failure');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    // Reset state when closing the dialog
    onOpenChange(false);
    setTimeout(() => {
        setRating(0);
        setHoverRating(0);
        setComment('');
        setSuccess(false);
        setError(null);
    }, 300); // Delay to allow dialog to close smoothly
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent>
        {success ? (
          <>
            <DialogHeader>
              <DialogTitle className="text-center">Thank You!</DialogTitle>
              <DialogDescription className="text-center">
                Your feedback has been submitted successfully. We appreciate you taking the time to help us improve.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button onClick={handleClose} className="w-full">Done</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Send Feedback</DialogTitle>
              <DialogDescription>
                We'd love to hear your thoughts on how we can improve the application.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              {error && (
                <Alert variant="destructive">
                  <AlertTitle>Error</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <div className="space-y-2">
                <label className="text-sm font-medium">Your Rating</label>
                <div className="flex items-center gap-1" onMouseLeave={() => setHoverRating(0)}>
                  {[...Array(5)].map((_, index) => {
                    const starValue = index + 1;
                    return (
                      <Star
                        key={starValue}
                        className={cn(
                          'h-8 w-8 cursor-pointer transition-colors',
                          starValue <= (hoverRating || rating)
                            ? 'text-yellow-400 fill-yellow-400'
                            : 'text-gray-300'
                        )}
                        onClick={() => setRating(starValue)}
                        onMouseEnter={() => setHoverRating(starValue)}
                      />
                    );
                  })}
                </div>
              </div>
              <div className="space-y-2">
                <label htmlFor="comment" className="text-sm font-medium">
                  Comments or Suggestions
                </label>
                <Textarea
                  id="comment"
                  placeholder="Tell us what you liked, what you didn't, or what you'd like to see next..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  className="min-h-32"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button type="submit" onClick={handleSubmit} disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Submit Feedback
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
