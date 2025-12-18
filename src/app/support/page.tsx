
'use client';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import Link from 'next/link';
import { BookUser, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AspinDimsLogo } from '@/components/icons';


const faqItems = [
    {
      question: "How do I register my dog?",
      answer: "From your dashboard, click 'Add Dog' or 'Register'. Fill out the form with your dog's details and upload at least one photo. Once submitted, the profile is sent to an administrator for validation and will appear in the 'Awaiting Validation' tab on your 'My Dog Profiles' page."
    },
    {
      question: "How is the QR code generated and what do I do with it?",
      answer: "A unique QR code is automatically generated for your dog after an administrator validates their profile. You can then download this code from your dog's profile page. We highly recommend printing it and attaching it securely to your dog's collar. If your dog gets lost, anyone who scans the code can see your public contact details."
    },
    {
      question: "What should I do if I find a lost dog?",
      answer: "First, check for a QR code on the dog's collar. Use the 'Scan / Identify' feature on our app to view the owner's details. If there's no code, go to 'Report Incident', select 'Found Dog', provide details, and upload a photo. This will alert the administrators."
    },
    {
      question: "How does the AI Photo Identification work?",
      answer: "When you use the 'Scan or Identify' feature and upload a photo, our AI analyzes the dog's visual characteristics (like breed, color, and size) and provides a detailed description. This description is very helpful when filing a 'Found Dog' report, as it gives administrators specific details to work with."
    },
    {
      question: "How do I request vaccination for my unvaccinated dog?",
      answer: "If you have dogs that are marked as 'Not Vaccinated' on your dashboard, a 'Vaccination Service' card will appear. Click the 'Request Free Vaccination' button to send a request to the administrators, who will then coordinate a schedule with you."
    },
    {
      question: "As an Admin/Barangay Rep, how do I verify a new dog registration?",
      answer: "Go to 'Reports' -> 'Dogs' tab -> 'For Validation' sub-tab. Click 'Verify' on a profile to review it. If correct, click 'Generate PRN'. A unique Pet Registration Number (PRN) will be proposed based on the owner's barangay. Confirm to finalize the validation and generate the QR code."
    },
    {
      question: "As an Admin, how do I manage Vaccination Requests?",
      answer: "Navigate to 'Reports' -> 'Vax Requests'. This tab lists all requests from owners. You can update the status to 'Scheduled' (and set a date), 'Completed' (which automatically adds a vaccination record to the dogs' profiles), or 'Cancelled'."
    },
    {
        title: "As an Admin, how do I manage user roles?",
        content: "In 'Reports' -> 'Owners' or 'Barangay Representatives', you can click 'Edit' on any user's profile to change their role. Use this to promote trusted users to 'Barangay Representative' or 'Admin' roles. Be cautious when assigning administrative privileges."
    }
]


export default function SupportPage() {
  return (
    <div className="flex flex-col min-h-screen bg-muted">
       <header className="sticky top-0 z-10 flex h-16 items-center gap-4 border-b bg-background px-4 md:px-6">
            <Link href="/" className="flex items-center gap-2 font-semibold">
              <AspinDimsLogo className="h-8 w-auto" />
              <span className="text-xl">ASPIN</span>
            </Link>
            <nav className="flex-1 flex justify-end">
                <Button asChild>
                    <Link href="/">
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        Back to Home
                    </Link>
                </Button>
            </nav>
        </header>
      <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
        <div className="max-w-3xl mx-auto w-full space-y-8">
            <div className="text-center">
                <h1 className="text-3xl font-bold tracking-tight">Support Center</h1>
                <p className="mt-2 text-lg text-muted-foreground">
                  Find answers, view guides, and learn more about the project.
                </p>
            </div>

             <Card className="bg-primary/10 border-primary/20">
              <CardHeader className="flex flex-row items-center gap-4">
                  <div className="bg-primary/20 p-3 rounded-full">
                    <BookUser className="h-6 w-6 text-primary" />
                  </div>
                  <div className="flex-1">
                    <CardTitle>New to ASPIN?</CardTitle>
                    <CardDescription>
                      Check out our comprehensive user guide for step-by-step instructions on how to get the most out of the platform.
                    </CardDescription>
                  </div>
                </CardHeader>
                <CardContent>
                  <Button asChild className="w-full">
                    <Link href="/user-guide">Go to the Full User Guide &rarr;</Link>
                  </Button>
                </CardContent>
              </Card>

          <Card>
            <CardHeader>
              <CardTitle>Frequently Asked Questions</CardTitle>
            </CardHeader>
            <CardContent>
              <Accordion type="single" collapsible className="w-full">
                  {faqItems.map((item, index) => (
                      <AccordionItem value={`item-${index}`} key={index}>
                        <AccordionTrigger className="text-left">{item.question}</AccordionTrigger>
                        <AccordionContent className="text-base text-muted-foreground">
                            {item.answer}
                        </AccordionContent>
                      </AccordionItem>
                  ))}
                </Accordion>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>About the Project</CardTitle>
              <CardDescription>This platform is a product of dedicated research and development.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                <div>
                  <h3 className="font-semibold text-foreground">Research Collaboration</h3>
                    <p className="text-muted-foreground">
                      The Research is Under the College of Computing, Multimedia Arts and Digital Innovation (CCMADI), Colleges of Arts and Sciences (CAS) and the Center for Research in AI and Information Technologies (CRAIITech) approved by the Research, Extension, Development and Innovation (REDi) of Romblon State University in 2025.
                    </p>
                </div>
                <div>
                  <h3 className="font-semibold text-foreground">Project Team</h3>
                  <ul className="list-disc pl-5 text-muted-foreground">
                        <li><span className="font-medium text-foreground/90">Project Leader:</span> Dr. Marvin Rick G. Forcado</li>
                        <li><span className="font-medium text-foreground/90">Project Members:</span> Dr. Henley Galiga & Ms. Sarah Jane F. Fallaria</li>
                  </ul>
                </div>
                 <div>
                    <h3 className="font-semibold text-foreground">Development</h3>
                    <p className="text-muted-foreground">
                      Powered by Google Cloud and Firebase.
                    </p>
                  </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
