# **App Name**: ASPIN ID

## Core Features:

- Dog Profile Creation: Create and manage detailed dog profiles. Each profile includes the dog’s photo, breed, age, vaccination record, and ownership information.
- QR Code Generation: Automatically generate a unique QR code for every registered dog. The QR code can be printed and attached to collars for easy scanning and identification.
- QR Code Scanning: Instantly access a dog’s information by scanning its QR code. Enables the public, rescuers, or LGU staff to verify details or file incident reports directly.
- Dog Recognition: Integrates a dog recognition API for image-based identification. Uses an LLM-powered tool to suggest possible matches from the Firestore database.
- Incident Reporting System: A unified module for handling different types of dog-related incidents, including lost dog reporting, found dog reporting, and dog-related accident reporting. The system forwards reports to the admin dashboard for review and response. Reports are stored and categorized in Firebase Firestore for tracking and analytics.
- Secure Data Storage: Uses Google Firebase Firestore for scalable and real-time data management. Ensures privacy and reliability of user, dog, and incident data.

## Style Guidelines:

- Light, calming blue that evokes trust and friendliness. #A0C4FF
- Soft, off-white for a clean and accessible layout. #F0F4F8
- Warm orange used for buttons, highlights, and QR visuals. #FFB347
- 'PT Sans' – a modern, readable sans-serif.
- 'Source Code Pro' – for developer documentation.
- Use simple and intuitive icons for navigation and action prompts.
- Apply subtle micro-animations for scanning, loading, and feedback states.
- Maintain mobile-first responsiveness for accessibility and ease of use.