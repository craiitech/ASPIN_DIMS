
'use client';

import React, { useRef, useEffect } from 'react';
import { DogProfile, UserProfile } from '@/lib/definitions';
import { PrintableRegistrationForm } from './printable-registration-form';
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from './ui/alert-dialog';
import { Button } from './ui/button';
import { Printer } from 'lucide-react';
import { ScrollArea } from './ui/scroll-area';

interface PrintDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dog: DogProfile;
  owner: UserProfile;
  admin: UserProfile | null;
}

export const PrintDialog: React.FC<PrintDialogProps> = ({ open, onOpenChange, dog, owner, admin }) => {
  const previewRef = useRef<HTMLDivElement>(null);
  const printContentRef = useRef<HTMLDivElement>(null);
  const [isPrinting, setIsPrinting] = React.useState(false);
  
  const handlePrint = () => {
    try {
      setIsPrinting(true);
      
      // Focus on the print content and trigger print
      if (printContentRef.current) {
        // Create a new window for printing
        const printWindow = window.open('', '', 'width=800,height=600');
        if (printWindow) {
          const content = printContentRef.current.innerHTML;
          printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
              <title>Print - ${dog.name} Registration</title>
              <style>
                @page {
                  size: A4;
                  margin: 15mm;
                }
                @media print {
                  body {
                    margin: 0;
                    padding: 20px;
                    background: white;
                    -webkit-print-color-adjust: exact;
                    print-color-adjust: exact;
                  }
                  * {
                    box-shadow: none !important;
                    text-shadow: none !important;
                  }
                }
                body {
                  font-family: Arial, sans-serif;
                  color: #000;
                  background: white;
                }
              </style>
            </head>
            <body>
              ${content}
            </body>
            </html>
          `);
          printWindow.document.close();
          
          // Wait for content to load before printing
          setTimeout(() => {
            printWindow.focus();
            printWindow.print();
            setIsPrinting(false);
          }, 250);
        }
      }
    } catch (error) {
      console.error('Print error:', error);
      alert('Error preparing print. Please try again.');
      setIsPrinting(false);
    }
  };
  
  const registrationDate = dog.createdAt?.toDate ? dog.createdAt.toDate().toISOString().split('T')[0] : new Date().toISOString().split('T')[0];

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-4xl max-h-[90vh] flex flex-col no-print">
        <AlertDialogHeader>
          <AlertDialogTitle>Print Preview: {dog.name}'s Registration</AlertDialogTitle>
          <AlertDialogDescription>
            This is a preview of the registration form. Click "Print to PDF" to open the print dialog where you can save as PDF or print to a physical printer.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex-grow overflow-hidden border bg-white rounded-md no-print">
            <ScrollArea className="h-full">
                <div ref={previewRef} className="p-8 w-full">
                     <PrintableRegistrationForm
                        dog={dog}
                        owner={owner}
                        admin={admin}
                        prn={dog.petRegistrationNumber!}
                        registrationDate={registrationDate}
                    />
                </div>
            </ScrollArea>
        </div>
        {/* Hidden reference for printing */}
        <div className="hidden" ref={printContentRef}>
          <PrintableRegistrationForm
            dog={dog}
            owner={owner}
            admin={admin}
            prn={dog.petRegistrationNumber!}
            registrationDate={registrationDate}
          />
        </div>
        <AlertDialogFooter className="no-print gap-3">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button onClick={handlePrint} disabled={isPrinting}>
            <Printer className="mr-2 h-4 w-4" />
            {isPrinting ? 'Preparing...' : 'Print to PDF'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
