
'use client';

import { ScrollArea } from "./ui/scroll-area";

export default function PrivacyPolicyContent() {
    return (
        <ScrollArea className="h-[60vh] pr-6">
            <div className="space-y-6 text-sm text-muted-foreground">
              <p>
                ASPIN DIMS ("we," "our," or "us") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our application. We comply with the Republic Act No. 10173, also known as the Data Privacy Act of 2012 of the Philippines.
              </p>
              
              <div className="space-y-2">
                <h3 className="font-semibold text-foreground">1. Information We Collect</h3>
                <p>We may collect personal information that you provide directly to us when you register for an account, register a dog, or report an incident. This includes:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Personal Identification Information:</strong> Name, email address, phone number, and physical address.</li>
                  <li><strong>Dog Information:</strong> Your dog's name, breed, age, photo, and vaccination records.</li>
                  <li><strong>Incident Report Information:</strong> Location, description of the incident, and your contact number.</li>
                </ul>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-foreground">2. How We Use Your Information</h3>
                <p>We use the information we collect for the following purposes:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>To create and manage your account.</li>
                  <li>To create and display your dog's public profile, accessible via its QR code, for identification purposes if they are lost.</li>
                  <li>To facilitate communication between you and individuals who may find your lost pet.</li>
                  <li>To allow administrators to manage and verify incident reports.</li>
                  <li>To send you important notifications regarding your account or reported incidents.</li>
                </ul>
              </div>

               <div className="space-y-2">
                <h3 className="font-semibold text-foreground">3. Sharing Your Information</h3>
                <p>Your privacy is paramount. We do not sell or rent your personal data to third parties. We may share your information only in the following limited circumstances:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Public Dog Profile:</strong> When someone scans your dog's QR code, they will be able to view your dog's profile which includes your name, phone number, and address to facilitate the safe return of your pet. By registering, you consent to this public display of information for this specific purpose.</li>
                  <li><strong>With Administrators:</strong> Our authorized administrators will have access to your information to manage the platform and assist with incident reports.</li>
                  <li><strong>For Legal Reasons:</strong> We may disclose information if required by law or in the good faith belief that such action is necessary to comply with a legal obligation.</li>
                </ul>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-foreground">4. Data Security</h3>
                <p>We implement appropriate technical and organizational security measures to protect your personal information against accidental or unlawful destruction, loss, alteration, and unauthorized disclosure or access. Our data is stored and protected by Google Firebase, which uses industry-standard security protocols.</p>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-foreground">5. Your Rights as a Data Subject</h3>
                <p>In accordance with the Data Privacy Act of 2012, you have the right to:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Be Informed:</strong> You have the right to be informed that your personal data will be, is being, or was, collected and processed.</li>
                  <li><strong>Access:</strong> You have the right to access your personal information in our possession. You can view and update your details on the 'Settings' page.</li>
                  <li><strong>Rectification:</strong> You have the right to correct any inaccuracies in your data. This can be done via your account settings.</li>
                  <li><strong>Erasure or Blocking:</strong> You have the right to suspend, withdraw, or order the blocking, removal, or destruction of your personal data.</li>
                  <li><strong>Data Portability:</strong> You have the right to obtain a copy of your data in an electronic or structured format.</li>
                </ul>
                <p>To exercise these rights, please contact us through the Support page.</p>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-foreground">6. Changes to This Privacy Policy</h3>
                <p>We may update this Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page. You are advised to review this Privacy Policy periodically for any changes.</p>
              </div>
            </div>
          </ScrollArea>
    );
}
