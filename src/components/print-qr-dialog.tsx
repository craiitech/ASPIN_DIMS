
'use client';

import React, { useRef, useState, useEffect } from 'react';
import { DogProfile } from '@/lib/definitions';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './ui/alert-dialog';
import { Button } from './ui/button';
import { Printer, Loader2 } from 'lucide-react';
import Image from 'next/image';
import { useFirebase } from '@/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { logActivity } from '@/lib/activity-logger';
import { cn } from '@/lib/utils';
import { Label } from './ui/label';
import { RadioGroup, RadioGroupItem } from './ui/radio-group';

interface PrintQrDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dog: DogProfile;
}

const tagSizes = {
    small: {
        label: "Small (1.5 inch)",
        size: 144, // 1.5 inch at 96 DPI
    },
    medium: {
        label: "Medium (2 inch)",
        size: 192, // 2 inch at 96 DPI
    },
    large: {
        label: "Large (3 inch)",
        size: 288, // 3 inch at 96 DPI
    }
}

const PrintableTag = React.forwardRef<HTMLDivElement, { dog: DogProfile, size: number }>(({ dog, size }, ref) => {
    return (
        <div ref={ref} className="p-4 bg-white rounded-lg inline-block text-center text-black">
            {dog.qrCode && (
                <Image
                    src={dog.qrCode}
                    alt={`QR Code for ${dog.name}`}
                    width={size}
                    height={size}
                />
            )}
            <div className="mt-2">
                <p className="font-bold text-lg">{dog.name}</p>
                <p className="text-sm font-mono">{dog.petRegistrationNumber}</p>
            </div>
        </div>
    );
});
PrintableTag.displayName = 'PrintableTag';


export const PrintQrDialog: React.FC<PrintQrDialogProps> = ({ open, onOpenChange, dog }) => {
  const { firestore } = useFirebase();
  const { toast } = useToast();
  const printContentRef = useRef<HTMLDivElement>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [selectedSize, setSelectedSize] = useState<'small' | 'medium' | 'large'>('medium');
  const [isPrinting, setIsPrinting] = useState(false);

  const handlePrint = async () => {
    // 1. Mark as printed in the database (if not already)
    if (!dog.qrCodePrinted && !isUpdating) {
        setIsUpdating(true);
        logActivity(`Admin printing QR for ${dog.name}, marking as printed.`, 'info');
        if (firestore && dog.id) {
            const dogRef = doc(firestore, 'dogProfiles', dog.id);
            try {
                await updateDoc(dogRef, { qrCodePrinted: true });
                toast({
                    title: 'QR Code Status Updated',
                    description: `The QR code for ${dog.name} is now marked as printed.`,
                });
                logActivity(`Successfully marked QR as printed for ${dog.name}`, 'success');
            } catch (e) {
                console.error("Failed to update QR printed status:", e);
                logActivity(`Failed to mark QR as printed for ${dog.name}: ${e}`, 'failure');
                toast({
                    variant: 'destructive',
                    title: 'Update Failed',
                    description: 'Could not mark QR code as printed. Please try again.',
                });
                setIsUpdating(false);
                return; // Stop if the update fails
            }
        }
        setIsUpdating(false);
    }
    
    // 2. Trigger the browser's print dialog
    setIsPrinting(true);
    if (printContentRef.current) {
        const printWindow = window.open('', '', 'height=600,width=800');
        if (printWindow) {
            const contentToPrint = printContentRef.current.innerHTML;
            printWindow.document.write('<html><head><title>Print QR Tag</title>');
            printWindow.document.write('<style>body { font-family: sans-serif; text-align: center; margin: 20px; } @page { size: auto; margin: 10mm; }</style>');
            printWindow.document.write('</head><body>');
            printWindow.document.write(contentToPrint);
            printWindow.document.write('</body></html>');
            printWindow.document.close();
            
            setTimeout(() => {
                printWindow.focus();
                printWindow.print();
                printWindow.close();
                setIsPrinting(false);
            }, 250);
        } else {
             alert('Could not open print window. Please check your browser pop-up settings.');
             setIsPrinting(false);
        }
    } else {
        alert('Could not find content to print.');
        setIsPrinting(false);
    }
  };


  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-md no-print">
        <AlertDialogHeader>
          <AlertDialogTitle>Print QR Code for {dog.name}</AlertDialogTitle>
          <AlertDialogDescription>
            Select a size and click 'Print' to open the print dialog. This will mark the QR code as printed.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="py-4 space-y-6">
            <div className="flex flex-col items-center justify-center bg-gray-100 rounded-lg p-4">
                <PrintableTag dog={dog} size={tagSizes[selectedSize].size} />
            </div>

            <div>
                <Label className="font-semibold">Select Print Size</Label>
                <RadioGroup defaultValue="medium" value={selectedSize} onValueChange={(value: any) => setSelectedSize(value)} className="mt-2 grid grid-cols-3 gap-4">
                    <div>
                        <RadioGroupItem value="small" id="size-small" className="sr-only" />
                        <Label htmlFor="size-small" className={cn("flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground cursor-pointer", selectedSize === 'small' && "border-primary")}>
                            Small
                        </Label>
                    </div>
                     <div>
                        <RadioGroupItem value="medium" id="size-medium" className="sr-only" />
                        <Label htmlFor="size-medium" className={cn("flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground cursor-pointer", selectedSize === 'medium' && "border-primary")}>
                            Medium
                        </Label>
                    </div>
                     <div>
                        <RadioGroupItem value="large" id="size-large" className="sr-only" />
                        <Label htmlFor="size-large" className={cn("flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground cursor-pointer", selectedSize === 'large' && "border-primary")}>
                            Large
                        </Label>
                    </div>
                </RadioGroup>
            </div>
        </div>
        
        {/* Hidden div for the actual print content */}
        <div style={{ opacity: 0, position: 'absolute', zIndex: -1 }}>
            <div ref={printContentRef}>
                <PrintableTag dog={dog} size={tagSizes[selectedSize].size} />
            </div>
        </div>

        <AlertDialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handlePrint} disabled={!dog.qrCode || isUpdating || isPrinting}>
            {isPrinting ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Printer className="mr-2 h-4 w-4" />}
            {isPrinting ? 'Printing...' : 'Print'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
