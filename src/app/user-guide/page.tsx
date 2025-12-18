
'use client';

import { AppLayout } from '@/components/app-layout';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';

const ownerGuideItems = [
    {
        title: "1. Registering Your Account",
        content: "On the home page, click 'Register'. You must agree to the Privacy Policy to proceed. Fill out your details, including name, email, city, and barangay, and set a password. After registering, you'll be directed to your personal dashboard."
    },
    {
        title: "2. Understanding Your Dashboard",
        content: "Your dashboard provides an at-a-glance summary of your pets. It features an AI-powered 'Pet Hub' with insights and recommendations, such as reminders for unvaccinated dogs. It also has quick action buttons to 'Register' a new dog or 'Report' an incident."
    },
    {
        title: "3. Registering a New Dog",
        content: "From your dashboard or the sidebar, click 'Add Dog'. You will be guided through a comprehensive form to enter your dog's details, including name, breed, date of birth, and up to three photos. You can also add an initial vaccination record. Once submitted, the profile is sent to an administrator for review and will appear in your 'Awaiting Validation' tab."
    },
    {
        title: "4. Viewing and Managing Dog Profiles",
        content: "The 'My Dog Profiles' page lists all your dogs, sorted into 'Verified' and 'Awaiting Validation' tabs. Clicking on any dog's card opens a detailed profile view. For verified dogs, you can download their unique QR code from their profile page. You can also edit your dog's information or, if necessary, mark them as deceased."
    },
    {
        title: "5. Downloading and Using the QR Code",
        content: "A unique QR code is generated *after* an administrator validates your dog's profile. On your dog's profile page, click 'Download QR Code'. We highly recommend printing this and attaching it securely to your dog's collar. If your dog gets lost, a scan of this code will show their public profile and your contact details, facilitating a quick and safe return."
    },
    {
        title: "6. Requesting Vaccination Services",
        content: "If you have dogs that are marked as 'Not Vaccinated', a special 'Vaccination Service' card will appear on your dashboard. Simply click the 'Request Free Vaccination' button to send a request to the administrators, who will then coordinate a schedule with you."
    },
    {
        title: "7. Reporting an Incident",
        content: "From the sidebar or your dashboard, click 'Report Incident'. You can report various situations like a lost or found dog, an accident, or abuse. The form allows you to provide a detailed description, location (automatically detected via GPS), and even link a specific dog from your profile if applicable."
    }
];

const barangayRepGuideItems = [
    {
        title: "1. Understanding Your Barangay Dashboard",
        content: "Your dashboard is a powerful, multi-tabbed interface focused exclusively on your assigned barangay:\n- **Informational:** A high-level overview of key statistics (total dogs, owners, open incidents) and growth trends in your area.\n- **Tactical:** Your operational command center showing actionable queues like dog profiles awaiting validation and open incidents that need review.\n- **Analytical:** In-depth data visualizations, including charts for dog age, breed distribution, and incident types to help you understand your community's needs.\n- **Strategic:** Long-term growth charts and community health metrics like vaccination coverage and QR code adoption rates specific to your barangay."
    },
    {
        title: "2. Verifying a New Dog Registration",
        content: "Navigate to 'Reports' -> 'Dogs' tab -> 'For Validation' sub-tab. This queue shows all new dog profiles from owners in your barangay. Click 'Verify' on a profile to review the details. If everything is correct, click 'Generate PRN'. A unique Pet Registration Number (PRN) will be proposed. Confirm to finalize the validation, which officially registers the dog and generates their QR code."
    },
    {
        title: "3. Managing Incident Reports",
        content: "Go to 'Reports' -> 'Incidents' tab. Here you can view all incidents that have occurred within your barangay. Click on an incident to open a detailed verification card, where you can log your verification attempts (e.g., 'Called reporter'), add notes, and update the incident's status. This helps resolve cases efficiently."
    },
    {
        title: "4. Using Data for Community Management",
        content: "Leverage your Analytical and Strategic dashboards to make informed decisions. A high number of unvaccinated dogs (viewable on the Tactical dashboard) might prompt a local vaccination drive. A spike in 'Lost Dog' reports could lead to an educational campaign about securing QR tags. Use the data to proactively serve your community."
    }
];


const adminGuideItems = [
    {
        title: "1. Understanding the Admin Dashboards",
        content: "The admin dashboard is the most comprehensive view of the platform, with multiple tabs:\n- **Informational:** A high-level overview of key platform-wide statistics (total dogs, owners, etc.) and an AI-powered weekly performance analysis.\n- **Tactical:** Your operational command center showing all actionable queues, including dog profiles awaiting validation, open incidents, and pending vaccination requests from all areas.\n- **Analytical:** Platform-wide data visualizations for deep analysis of trends and demographics.\n- **Strategic:** Long-term growth charts and community health metrics to guide platform strategy."
    },
    {
        title: "2. Verifying a New Dog Registration",
        content: "Navigate to 'Reports' -> 'Dogs' -> 'For Validation' sub-tab. This queue shows all new dog profiles. Click 'Verify' on a profile to review owner and dog details. If correct, click 'Generate PRN'. A unique Pet Registration Number (PRN), based on the owner's barangay, will be proposed. Confirm to finalize the validation and generate the QR code."
    },
    {
        title: "3. Managing Incident Reports",
        content: "Go to 'Reports' -> 'Incidents' tab. Here you can filter incidents by their status ('For Verification', 'Closed', etc.). Click on an incident to open a detailed verification card. Here you can log your verification attempts, add notes, and update the incident's status. Once verification notes are saved, an AI summary of the report is automatically generated."
    },
    {
        title: "4. Managing Vaccination Requests",
        content: "Navigate to 'Reports' -> 'Vax Requests'. This tab lists all requests from owners for their unvaccinated dogs. You can view owner and dog details and use the 'Update Status' button to manage the request workflow from 'Pending' to 'Scheduled', 'Completed', or 'Cancelled'. Marking a request as 'Completed' will automatically add a vaccination record to all associated dogs' profiles."
    },
    {
        title: "5. Using AI and Reporting Tools",
        content: "In the 'Reports' section, you can click 'Generate Summary' on any of the main tabs (Owners, Dogs, Incidents, etc.). The AI will create a detailed analytical report of the entire dataset in that category, providing valuable insights. You can also print any of these reports as a formatted document using the 'Print Report' button."
    },
     {
        title: "6. Printing Official Documents",
        content: "From the 'Reports' -> 'Dogs' -> 'All Registered Dogs' tab, you can print official documents. Click the 'Print' button on any dog's row to generate a formatted Registration Form. You can also click the 'QR Printed' badge to open a dialog for printing that specific dog's QR code tag."
    },
    {
        title: "7. Managing User Roles",
        content: "In 'Reports' -> 'Owners' or 'Barangay Representatives', you can click 'Edit' on any user's profile to change their role. Use this to promote trusted users to 'Barangay Representative' or 'Admin' roles. Be cautious when assigning administrative privileges."
    }
];

const keyFeaturesGuideItems = [
    {
        title: "1. Identifying a Dog",
        content: "The 'Scan / Identify' page provides three ways to find a dog:\n- **Scan QR:** Point your device's camera at a dog's QR tag. The app will automatically detect the code and take you to the dog's public profile.\n- **Use Photo:** Capture a photo of the dog. The AI will analyze the image and provide a detailed description, which is useful when filing a 'Found Dog' report.\n- **By PRN:** Manually enter a dog's Pet Registration Number (e.g., 'A-001') to look up their profile directly."
    },
    {
        title: "2. Offline Functionality (PWA)",
        content: "This application is a Progressive Web App (PWA), meaning it can work without an internet connection. Once you have visited a page, its content is cached. Any data you submit while offline (like a new dog registration or incident report) is saved locally and will automatically sync with the database as soon as your connection is restored."
    },
    {
        title: "3. Submitting Feedback and Evaluations",
        content: "Your input is valuable. Logged-in users can click their profile icon in the top-right and select 'Send Feedback'. Guests can find a 'Feedback' link in the landing page footer. Additionally, an 'Evaluation' page is available for providing detailed ratings based on software quality standards (ISO 25010)."
    }
];

export default function UserGuidePage() {
  return (
    <AppLayout>
      <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
        <div className="max-w-3xl mx-auto w-full space-y-8">
            <div className="space-y-2">
                <Button variant="outline" asChild>
                    <Link href="/support">
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        Back to Support Center
                    </Link>
                </Button>
                <h1 className="text-3xl font-bold tracking-tight">User Guide</h1>
                <p className="mt-2 text-lg text-muted-foreground">
                  Welcome to the ASPIN User Guide. Here you'll find step-by-step instructions on how to use the key features of the platform.
                </p>
            </div>

          <Card>
            <CardHeader>
              <CardTitle>For Dog Owners <Badge variant="secondary" className="ml-2">Dog Owner</Badge></CardTitle>
              <CardDescription>Learn how to manage your account and your pets' profiles.</CardDescription>
            </CardHeader>
            <CardContent>
              <Accordion type="single" collapsible className="w-full">
                  {ownerGuideItems.map((item, index) => (
                      <AccordionItem value={`item-owner-${index}`} key={index}>
                        <AccordionTrigger className="text-left">{item.title}</AccordionTrigger>
                        <AccordionContent className="text-base text-muted-foreground">
                            {item.content}
                        </AccordionContent>
                      </AccordionItem>
                  ))}
                </Accordion>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>For Barangay Representatives <Badge variant="outline" className="ml-2">Barangay Rep</Badge></CardTitle>
              <CardDescription>Guides for managing the dog population in your assigned barangay.</CardDescription>
            </CardHeader>
            <CardContent>
              <Accordion type="single" collapsible className="w-full">
                  {barangayRepGuideItems.map((item, index) => (
                      <AccordionItem value={`item-barangay-${index}`} key={index}>
                        <AccordionTrigger className="text-left">{item.title}</AccordionTrigger>
                        <AccordionContent className="text-base text-muted-foreground whitespace-pre-wrap">
                            {item.content}
                        </AccordionContent>
                      </AccordionItem>
                  ))}
                </Accordion>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>For Administrators <Badge variant="destructive" className="ml-2">Admin</Badge></CardTitle>
              <CardDescription>Guides for managing the platform, verifying reports, and reviewing data.</CardDescription>
            </CardHeader>
            <CardContent>
              <Accordion type="single" collapsible className="w-full">
                  {adminGuideItems.map((item, index) => (
                      <AccordionItem value={`item-admin-${index}`} key={index}>
                        <AccordionTrigger className="text-left">{item.title}</AccordionTrigger>
                        <AccordionContent className="text-base text-muted-foreground whitespace-pre-wrap">
                            {item.content}
                        </AccordionContent>
                      </AccordionItem>
                  ))}
                </Accordion>
            </CardContent>
          </Card>

           <Card>
            <CardHeader>
              <CardTitle>Key Platform Features <Badge variant="outline" className="ml-2">All Users</Badge></CardTitle>
              <CardDescription>Instructions for features available to all user types.</CardDescription>
            </CardHeader>
            <CardContent>
              <Accordion type="single" collapsible className="w-full">
                  {keyFeaturesGuideItems.map((item, index) => (
                      <AccordionItem value={`item-key-${index}`} key={index}>
                        <AccordionTrigger className="text-left">{item.title}</AccordionTrigger>
                        <AccordionContent className="text-base text-muted-foreground whitespace-pre-wrap">
                            {item.content}
                        </AccordionContent>
                      </AccordionItem>
                  ))}
                </Accordion>
            </CardContent>
          </Card>
        </div>
      </main>
    </AppLayout>
  );
}
