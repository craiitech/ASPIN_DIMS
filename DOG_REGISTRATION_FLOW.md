
# Dog Registration Flow - Complete Logic Explanation

## Overview
The dog registration system manages both **image uploads** and **dog profile data** in a coordinated manner. Images are stored in Firebase Storage while dog profile information is stored in Firestore.

---

## Part 1: Image Selection & Processing

### Step 1a: User Selects Images
```
User clicks "Upload Photos" or "Take Photo"
    ↓
File Selection Dialog Opens
    ↓
User selects 1-3 image files
    ↓
handleFileSelect() is triggered
```

**Code Location:** `handleFileSelect()` function (line 325-340)

**Validation:**
- Maximum 3 photos allowed per dog
- If total photos > 3, show error toast and reject

### Step 1b: Image Resizing & Compression (CLIENT-SIDE)
```
Image File Selected
    ↓
resizeImage() function processes each file:
  1. Read file as DataURL using FileReader
  2. Create new Image object from DataURL
  3. Calculate dimensions:
     - Max Width: 1024px
     - Max Height: 768px
     - Maintain aspect ratio
  4. Draw resized image to Canvas
  5. Convert to WebP format with 85% quality
  6. Return as base64 data URL
    ↓
Resized Images stored in Form State (photoUrls)
```

**Benefits:**
- ✅ Reduces image size by 60-80% before upload
- ✅ Consistent WebP format for all browsers
- ✅ Prevents timeout on large files
- ✅ No server-side processing needed

**Code Location:** `resizeImage()` function (line 180-225)

### Step 1c: Preview & Management
```
Resized Images displayed in UI
    ↓
User can:
  - See preview thumbnail
  - Remove individual photos
  - Add more photos (up to 3 total)
  - Reorder if needed
```

---

## Part 2: Form Data Collection

### Step 2: Dog Profile Information
User fills out form with:

| Category | Fields |
|----------|--------|
| **Basic Info** | Name, Breed, Date of Birth, Color, Weight |
| **Physical Traits** | Gender, Neutered, Pregnant, Lactating |
| **Location** | Habitat (Confined/Roaming) |
| **Origin** | Local / Other (with description) |
| **Ownership** | Household / Community / Others (with description) |
| **Identification** | Tag Type, Tag Number |
| **Health** | Contact with other animals |
| **Vaccination** | Optional vaccine record (vaccine name, date, vet info) |

**Form Validation:** Zod schema ensures all required fields are filled before submission.

---

## Part 3: Form Submission - Complete Workflow

### PHASE 1: Image Upload to Firebase Storage (Parallel with PRN generation)

```
User clicks "Create Profile"
    ↓
Validation check:
  ✓ Owner selected or created
  ✓ At least 1 photo uploaded
  ✓ All form fields valid
    ↓
setIsSubmitting(true) - disable form
setUploadProgress("Uploading images...")
```

**Key Code (lines 470-510):**

```javascript
// Generate base timestamp for unique file naming
const baseTimestamp = Date.now();

// Create upload promises for ALL images
const uploadPromises = data.photoUrls.map((photoDataUrl, index) => {
    const imageRef = storageRef(
        storage, 
        `dog-photos/${ownerIdToUse}/${baseTimestamp}-${index}.webp`
    );
    return uploadString(imageRef, photoDataUrl, 'data_url')
        .then(uploadResult => getDownloadURL(uploadResult.ref));
});

// Run PARALLEL: Image uploads + PRN generation (both happen simultaneously)
const [downloadedURLs, newPRN] = await Promise.all([
    Promise.all(uploadPromises),    // All 3 images upload at same time
    generatePRN()                   // PRN generated while uploading
]);
```

**Firebase Storage Structure:**
```
📦 Firebase Storage
└── dog-photos/
    └── {ownerIdToUse}/
        ├── 1702000000000-0.webp  (Image 1)
        ├── 1702000000000-1.webp  (Image 2)
        └── 1702000000000-2.webp  (Image 3)
```

**Upload Performance:**
- Before optimization: Image 1 → Image 2 → Image 3 (3x wait time)
- After optimization: All 3 upload in parallel (~1x wait time)
- **Result:** ~3x faster uploads

**PRN Generation:**
```javascript
// Smart caching to avoid redundant DB queries
const generatePRN = async () => {
    // Check cache first (valid for 60 seconds)
    if (lastPRNCacheRef.current && cache is fresh) {
        // Use cached PRN and increment
        return nextPRN;
    }
    
    // Query only if cache expired
    const lastPRN = await queryDatabase();
    // Increment: A-001 → A-002 → ... → A-999 → B-001
    return newPRN;
};
```

**What happens if upload fails?**
```
Upload Error Caught
    ↓
Log to console with specific image error
    ↓
Activity log recorded: "Image upload to Storage failed"
    ↓
User sees error: "Image upload failed: [specific error]. Please check internet..."
    ↓
Form resets to allow retry
```

---

### PHASE 2: Save Dog Profile to Firestore

```
Images successfully uploaded ✓
setUploadProgress("Creating dog profile...")
    ↓
Create dog profile document with:
```

**Firestore Collection: `dogProfiles`**

```javascript
{
  // Identification
  id: "auto-generated-by-firestore",
  petRegistrationNumber: "A-042",  // Generated PRN
  
  // Owner Reference
  ownerId: "owner-uid",
  
  // Photo URLs (from Firebase Storage)
  mainPhotoUrl: "https://storage.googleapis.com/...-0.webp",
  photoUrls: [
    "https://storage.googleapis.com/...-0.webp",
    "https://storage.googleapis.com/...-1.webp",
    "https://storage.googleapis.com/...-2.webp"
  ],
  
  // Dog Information
  name: "Max",
  breed: "Labrador Retriever",
  dateOfBirth: "2020-05-15",
  animalColor: "Golden",
  weight: 35,
  gender: "Male",
  
  // Health Status
  isNeutered: true,
  isPregnant: false,
  isLactating: false,
  isVaccinated: true,
  vaccinationRecords: [{
    vaccine: "Rabies",
    date: "2024-12-01",
    veterinarian: "Dr. Smith",
    vaccineStockNumber: "RV-12345",
    vaccinationRemarks: "Annual checkup"
  }],
  
  // Location & Ownership
  habitat: "Confined",
  petOrigin: "Local",
  ownershipType: "Household",
  contactWithOtherAnimals: "With other pets",
  
  // Identification
  tagType: "Collar",
  tagNumber: "TAG-12345",
  
  // Metadata
  validatedBy: "Admin Name",
  qrCodePrinted: false,
  createdAt: "2024-12-06T10:30:00Z"
}
```

**Data Flow Diagram:**

```
┌─────────────────────────────────────────────────────────┐
│           FIRESTORE dogProfiles Collection              │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  📄 Document ID: "abc123xyz"                           │
│  ├─ petRegistrationNumber: "A-042"                    │
│  ├─ name: "Max"                                       │
│  ├─ breed: "Labrador"                                 │
│  ├─ mainPhotoUrl: "storage.googleapis.com/...0.webp" │
│  ├─ photoUrls: [3 URLs]                               │
│  ├─ ownerId: "owner-uid" ──────────────┐              │
│  ├─ vaccinationRecords: [...]           │              │
│  ├─ createdAt: timestamp                │              │
│  └─ qrCode: "https://api.qrserver.com"  │              │
│                                         │              │
└─────────────────────────────────────────┼──────────────┘
                                          │
                ┌─────────────────────────┘
                │
        ┌───────▼────────┐
        │  FIRESTORE     │
        │  users coll.   │
        ├────────────────┤
        │ Document ID:   │
        │ "owner-uid"    │
        │ ├─ name        │
        │ ├─ email       │
        │ └─ role        │
        └────────────────┘
```

---

### PHASE 3: QR Code Generation

```
Dog profile saved to Firestore ✓
setUploadProgress("Generating QR code...")
    ↓
Generate QR code URL pointing to dog profile:
  URL: https://api.qrserver.com/v1/create-qr-code/?size=200x200&data={appUrl}/dogs/{docRef.id}
    ↓
Update Firestore document with QR code URL
    ↓
```

**QR Code Usage:**
- Printed on registration certificate
- Links to: `/dogs/{dogId}` page
- Allows public to scan and view dog profile
- Contains: Photo, name, owner contact, vaccination status

---

### PHASE 4: Success & Notifications

```
Profile + QR code saved successfully ✓
    ↓
Log activity: "Admin created dog profile..."
    ↓
Display success dialog with:
  ✓ Dog PRN
  ✓ Dog photo
  ✓ Confirmation message
    ↓
Reset form for next registration
    ↓
Send admin notification (if new owner created)
    ↓
setUploadProgress("")
setIsSubmitting(false) - re-enable form
```

---

## Part 3: Error Handling & Recovery

### Possible Failure Points

#### 1. Image Upload Failure
```
Cause: Network error, image too large, quota exceeded

Detection:
  - uploadString() throws error
  - getDownloadURL() fails

Recovery:
  ✓ Show specific error message
  ✓ Log to console with image index
  ✓ Suggest checking internet connection
  ✓ Allow user to retry
```

#### 2. Owner Creation Failure
```
Cause: Invalid owner data, permission denied

Detection:
  - addDoc() for new owner throws error

Recovery:
  ✓ Show "Could not create owner" error
  ✓ Don't proceed with dog profile creation
  ✓ Allow user to select existing owner
```

#### 3. Profile Creation Failure
```
Cause: Permission denied, server error

Detection:
  - addDoc() for dog profile throws error

Recovery:
  ✓ Images already uploaded to Storage
  ✓ Show error with reason
  ✓ User can retry (images stay uploaded)
  ✓ Consider clean-up of orphaned images
```

#### 4. Firestore Write Timeout
```
Cause: Large profile document, network latency

Detection:
  - Document write takes > 30 seconds

Recovery:
  ✓ Firebase SDK auto-retries
  ✓ User sees progress feedback
  ✓ Provides transparency into process
```

---

## Part 4: Data Validation

### Client-Side Validation (Zod Schema)

```javascript
const dogFormSchema = z.object({
  // Basic validation
  name: z.string().min(2),
  breed: z.string().min(1),
  dateOfBirth: z.date(),
  
  // Enum validation
  gender: z.enum(["Male", "Female"]),
  habitat: z.enum(["Confined", "Roaming"]),
  
  // Photo validation
  photoUrls: z.array(z.string())
    .min(1, "At least 1 photo required")
    .max(3, "Max 3 photos"),
  
  // Conditional validation
  .refine(data => !data.vaccine || data.vaccineDate, {
    message: "Date required if vaccine selected"
  })
});
```

### Server-Side Validation

**Firestore Security Rules** (`storage.rules`):
```
match /dog-photos/{userId}/{imageName} {
  allow read: if true;  // Public can view photos
  allow write: if request.auth.uid == userId;  // Only owner can upload
}
```

---

## Part 5: Data Flow Timeline

### For Admin Registration (All Steps)

```
Time    Action                          Status              Image URLs      Firestore
────────────────────────────────────────────────────────────────────────────────────
0ms     User selects 3 images
        └─ Validation: max 3? ✓

100ms   Image resizing (parallel)
        ├─ Image 1: resize + compress  In Progress
        ├─ Image 2: resize + compress  In Progress
        └─ Image 3: resize + compress  In Progress

200ms   Resized images shown in UI      Ready for upload
        User fills remaining form fields
        User clicks "Create Profile"

300ms   Validation check                All required fields ✓
        
310ms   START upload phase
        ├─ Upload to Storage (parallel) In Progress        [generating URLs]
        ├─ PRN generation (parallel)                                        [querying]
        └─ Progress: "Uploading images..."

2000ms  All 3 images uploaded ✓         Complete            [3 URLs ready]   
        PRN generated: A-042 ✓          Complete                             [generated]

2010ms  START profile save phase
        Progress: "Creating dog profile..."
        Create Firestore document       In Progress                          [writing]

2100ms  Profile saved ✓                 Complete                             [doc: abc123]

2110ms  QR code generation              In Progress         [still 3 URLs]
        Generate QR URL
        Update Firestore with QR code   In Progress                          [updating]

2200ms  QR code updated ✓               Complete            [3 URLs +        [complete]
        Activity logged                                     QR code]

2210ms  Show success dialog
        Enable form for next registration

TOTAL TIME: ~2.2 seconds (with optimizations)
```

---

## Part 6: Comparison: Admin vs Dog Owner

| Aspect | Admin Registration | Dog Owner Registration |
|--------|-------------------|----------------------|
| **Owner** | Select/Create | Auto (current user) |
| **PRN Generation** | Yes (auto-generated) | No (pending validation) |
| **QR Code** | Generated immediately | Generated by admin |
| **Validation** | Immediate | Pending admin approval |
| **View Status** | Automatic | Check dashboard |

---

## Part 7: Storage Efficiency

### Image Optimization

**Original vs Optimized:**
```
Large JPEG:     5MB  →  WebP compressed:  800KB  (84% reduction)
Medium JPEG:    2MB  →  WebP compressed:  300KB  (85% reduction)
Small JPEG:     1MB  →  WebP compressed:  150KB  (85% reduction)
```

**Per Dog Average:**
- 3 photos × 300KB = 900KB per dog
- 1000 dogs = 900MB (vs 6GB with original images)

---

## Part 8: Troubleshooting Guide

### ❌ Problem: "Images uploaded but profile not created"

**Cause:** Firestore write failed

**Check:**
1. Browser console for errors
2. Firestore Security Rules
3. Document size (>1MB limit?)
4. Network connectivity

**Solution:**
```
Delete orphaned images from Storage:
  dog-photos/{userId}/{timestamp}-{index}.webp
```

### ❌ Problem: "Upload keeps failing"

**Likely Causes:**
1. Image file too large (>5MB even after compression)
2. Network timeout
3. Storage quota exceeded

**Solution:**
1. Reduce image quality (lower megapixels)
2. Check internet connection
3. Contact admin for Storage quota increase

### ❌ Problem: "Form is slow/hanging"

**Likely Causes:**
1. Slow network connection
2. Large image files (being resized)
3. Firebase initialization delay

**Visual Feedback:**
- Button shows progress message
- Console logs each step
- Activity log records timeline

---

## Summary

The dog registration system uses a **two-phase approach**:

1. **Phase 1: Image Processing**
   - Client-side resize/compress (WebP, 85% quality)
   - Max 3 images, ~300KB each
   - Parallel uploads to Firebase Storage

2. **Phase 2: Data Storage**
   - Dog profile saved to Firestore
   - Photo URLs embedded in document
   - QR code generated for registration certificate
   - PRN assigned (admin) or pending (owner)

**Key Benefits:**
✅ Fast uploads (parallel processing)
✅ Small file sizes (WebP compression)
✅ Reliable error handling with user feedback
✅ Clear progress tracking
✅ Detailed logging for debugging

    