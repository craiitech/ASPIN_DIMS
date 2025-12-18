
'use client';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useFirebase, useUser } from '@/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { Loader2, CheckCircle, AlertTriangle } from 'lucide-react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import Link from 'next/link';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';


const evaluationSchema = z.object({
  // Demographics
  name: z.string().optional(),
  age: z.coerce.number().min(1, 'Please enter a valid age.').optional(),
  sex: z.enum(['Male', 'Female']).optional(),
  isDogOwner: z.enum(['Yes', 'No'], { required_error: 'This field is required.'}),
  hasTestedApp: z.boolean().refine(val => val === true, {
    message: "You must confirm you have tested the application.",
  }),

  // Criteria
  functionalSuitability: z.coerce.number().min(1, 'Please select a rating.'),
  functionalSuitabilityComment: z.string().optional(),
  performanceEfficiency: z.coerce.number().min(1, 'Please select a rating.'),
  performanceEfficiencyComment: z.string().optional(),
  compatibility: z.coerce.number().min(1, 'Please select a rating.'),
  compatibilityComment: z.string().optional(),
  usability: z.coerce.number().min(1, 'Please select a rating.'),
  usabilityComment: z.string().optional(),
  reliability: z.coerce.number().min(1, 'Please select a rating.'),
  reliabilityComment: z.string().optional(),
  security: z.coerce.number().min(1, 'Please select a rating.'),
  securityComment: z.string().optional(),
  maintainability: z.coerce.number().min(1, 'Please select a rating.'),
  maintainabilityComment: z.string().optional(),
  portability: z.coerce.number().min(1, 'Please select a rating.'),
  portabilityComment: z.string().optional(),
  
  overallFeedback: z.string().min(1, 'Overall feedback is required.'),
});

type EvaluationFormValues = z.infer<typeof evaluationSchema>;

const evaluationCriteria = [
  { name: 'functionalSuitability', statement: "The application's features (dog registration, incident reporting, admin validation) are complete and meet their intended purpose.", commentName: 'functionalSuitabilityComment' },
  { name: 'performanceEfficiency', statement: "The application loads quickly and feels responsive, even when loading data like reports or dog profiles.", commentName: 'performanceEfficiencyComment' },
  { name: 'compatibility', statement: "The application displays and functions correctly on my primary device (e.g., phone, desktop).", commentName: 'compatibilityComment' },
  { name: 'usability', statement: "The process of registering a new dog or reporting an incident is straightforward and easy to understand.", commentName: 'usabilityComment' },
  { name: 'reliability', statement: "The application is stable and I did not encounter significant errors or crashes during use.", commentName: 'reliabilityComment' },
  { name: 'security', statement: "I feel that my personal data (and my dog's data) is handled securely and displayed appropriately based on who is viewing it.", commentName: 'securityComment' },
  { name: 'maintainability', statement: '(For Admins) The admin dashboard and reports section are easy to understand and allow me to manage the platform effectively.', commentName: 'maintainabilityComment' },
  { name: 'portability', statement: "The offline capabilities of the application (as a PWA) work as expected, allowing me to use it without an internet connection.", commentName: 'portabilityComment' },
] as const;


function CriteriaRatingCard({ control, name, statement, commentName }: { control: any; name: keyof EvaluationFormValues; statement: string; commentName: keyof EvaluationFormValues }) {
  return (
    <Card>
      <CardContent className="p-6">
        <p className="font-medium text-sm mb-4">{statement}</p>
        <Controller
          name={name}
          control={control}
          render={({ field, fieldState }) => (
            <>
              <RadioGroup
                onValueChange={field.onChange}
                defaultValue={String(field.value)}
                className="flex justify-around items-center"
              >
                {[5, 4, 3, 2, 1].map(value => (
                  <div key={value} className="flex flex-col items-center space-y-2">
                    <RadioGroupItem value={String(value)} id={`${String(name)}-${value}`} className="h-5 w-5" />
                    <Label htmlFor={`${String(name)}-${value}`} className="text-xs text-muted-foreground">{value}</Label>
                  </div>
                ))}
              </RadioGroup>
              {fieldState.error && <p className="text-xs text-destructive mt-2 text-center">{fieldState.error.message}</p>}
            </>
          )}
        />
        <div className="mt-4">
            <Label htmlFor={`${String(commentName)}-input`} className="text-xs text-muted-foreground">Comments (Optional)</Label>
            <Controller
                name={commentName}
                control={control}
                render={({ field }) => (
                    <Textarea
                        id={`${String(commentName)}-input`}
                        placeholder="Add any specific comments for this criterion..."
                        className="mt-1"
                        {...field}
                    />
                )}
            />
        </div>
      </CardContent>
    </Card>
  );
}



export default function EvaluationPage() {
  const { firestore } = useFirebase();
  const { user } = useUser();
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const form = useForm<EvaluationFormValues>({
    resolver: zodResolver(evaluationSchema),
    defaultValues: {
        hasTestedApp: false,
    }
  });

  const onSubmit = async (data: EvaluationFormValues) => {
    if (!firestore) {
      setError('Cannot connect to the database. Please try again later.');
      return;
    }
    setIsSubmitting(true);
    setError(null);

    const submissionData: any = {
        ...data,
        isDogOwner: data.isDogOwner === 'Yes',
        userId: user?.uid || 'guest',
        submittedAt: serverTimestamp(),
    };

    // Remove undefined fields before sending to Firestore
    Object.keys(submissionData).forEach(key => {
        if (submissionData[key] === undefined || submissionData[key] === '') {
            delete submissionData[key];
        }
    });

    try {
      await addDoc(collection(firestore, 'evaluations'), submissionData);
      setSuccess(true);
    } catch (e) {
      console.error('Evaluation submission failed:', e);
      setError('An error occurred while submitting your evaluation. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };
  
   if (success) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-muted">
        <Card className="w-full max-w-lg text-center p-8">
          <CardHeader>
            <CheckCircle className="mx-auto h-16 w-16 text-green-500" />
            <CardTitle className="mt-4 text-2xl">Thank You!</CardTitle>
            <CardDescription>Your evaluation has been submitted successfully. Your feedback is vital for improving this application.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="w-full">
              <Link href="/">Return to Home</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted p-4 md:p-8 flex items-center justify-center">
      <Card className="w-full max-w-4xl">
        <CardHeader>
          <CardTitle className="text-2xl">Software Quality Evaluation</CardTitle>
          <CardDescription>
            Please rate your experience with the following statements about our ASPIN Application. Use the scale provided to indicate your level of agreement with each statement.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            {error && <Alert variant="destructive"><AlertTriangle className="h-4 w-4" /><AlertTitle>Submission Error</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}

            <Card>
                <CardHeader>
                    <CardTitle className="text-lg">Respondent Information</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                    <div className="space-y-2">
                        <Label>Name (Optional)</Label>
                        <Input {...form.register('name')} placeholder="Juan dela Cruz"/>
                    </div>
                    <div className="space-y-2">
                        <Label>Age (Optional)</Label>
                        <Input type="number" {...form.register('age')} placeholder="e.g., 25" />
                    </div>
                    <div className="space-y-2">
                         <Label>Are you a dog owner?</Label>
                         <Controller name="isDogOwner" control={form.control} render={({ field }) => (
                            <RadioGroup onValueChange={field.onChange} defaultValue={field.value} className="flex items-center space-x-4 pt-2">
                                <div className="flex items-center space-x-2"><RadioGroupItem value="Yes" id="isDogOwner-yes" /><Label htmlFor="isDogOwner-yes">Yes</Label></div>
                                <div className="flex items-center space-x-2"><RadioGroupItem value="No" id="isDogOwner-no" /><Label htmlFor="isDogOwner-no">No</Label></div>
                            </RadioGroup>
                         )} />
                         {form.formState.errors.isDogOwner && <p className="text-sm font-medium text-destructive">{form.formState.errors.isDogOwner.message}</p>}
                    </div>
                    <div className="space-y-2">
                         <Label>Sex (Optional)</Label>
                         <Controller name="sex" control={form.control} render={({ field }) => (
                            <RadioGroup onValueChange={field.onChange} defaultValue={field.value} className="flex items-center space-x-4 pt-2">
                                <div className="flex items-center space-x-2"><RadioGroupItem value="Male" id="sex-male" /><Label htmlFor="sex-male">Male</Label></div>
                                <div className="flex items-center space-x-2"><RadioGroupItem value="Female" id="sex-female" /><Label htmlFor="sex-female">Female</Label></div>
                            </RadioGroup>
                         )} />
                    </div>
                     <div className="md:col-span-2">
                        <FormField
                            control={form.control}
                            name="hasTestedApp"
                            render={({ field }) => (
                                <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                                <FormControl>
                                    <Checkbox
                                        checked={field.value}
                                        onCheckedChange={field.onChange}
                                    />
                                </FormControl>
                                <div className="space-y-1 leading-none">
                                    <Label>
                                    I confirm that I have used and tested the ASPIN application features before submitting this evaluation.
                                    </Label>
                                    <FormMessage />
                                </div>
                                </FormItem>
                            )}
                        />
                     </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="text-lg">Rating Scale</CardTitle>
                    <ul className="text-sm text-muted-foreground space-y-1 pt-2">
                        <li><strong>5 - Strongly Agree:</strong> Highly positive experience, the application excels in this area.</li>
                        <li><strong>4 - Agree:</strong> The application performed well, making it user-friendly and efficient.</li>
                        <li><strong>3 - Neutral:</strong> The application performed adequately, but there might be room for improvement.</li>
                        <li><strong>2 - Disagree:</strong> There were noticeable problems or frustrations in this area.</li>
                        <li><strong>1 - Strongly Disagree:</strong> Faced significant difficulty or dissatisfaction in this area.</li>
                    </ul>
                </CardHeader>
                <CardContent className="space-y-4">
                     {evaluationCriteria.map((criterion) => (
                        <CriteriaRatingCard
                            key={criterion.name}
                            control={form.control}
                            name={criterion.name}
                            statement={criterion.statement}
                            commentName={criterion.commentName}
                        />
                    ))}
                </CardContent>
            </Card>

            <Card className="p-4">
              <CardHeader className="p-0 pb-4">
                <h3 className="font-semibold">Overall Feedback</h3>
                <p className="text-sm text-muted-foreground">Any other thoughts, suggestions, or issues you encountered?</p>
              </CardHeader>
              <CardContent className="p-0">
                 <Controller name="overallFeedback" control={form.control} render={({ field }) => ( <Textarea placeholder="Please provide your overall feedback here..." className="min-h-32" {...field} /> )} />
                 {form.formState.errors.overallFeedback && <p className="text-sm font-medium text-destructive mt-2">{form.formState.errors.overallFeedback.message}</p>}
              </CardContent>
            </Card>

            <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => router.push('/')}>Cancel</Button>
                <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Submit Evaluation
                </Button>
            </div>
          </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}

