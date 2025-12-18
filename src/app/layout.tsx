
import type {Metadata} from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster";
import { FirebaseClientProvider } from '@/firebase/client-provider';
import { Inter } from 'next/font/google';
import { cn } from '@/lib/utils';

const fontSans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
})

export const metadata: Metadata = {
  title: 'ASPIN',
  description: 'Alerting SmartDog Profiles and Instant Notification System',
  manifest: '/manifest.json',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.7.1/dist/leaflet.css"
          integrity="sha512-xodZBNTC5n17Xt2atTPuE1HxjVMSvLVJB9O4zRKNlsPGpGILnJ8oFeCv3Cb/KJQlLNfOu91ta32o/NMZxltwRo8Q=="
          crossOrigin=""/>
        <link rel="icon" href="/logo.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/logo.svg" />
      </head>
      <body className={cn("min-h-screen bg-background font-sans antialiased", fontSans.variable)}>
        <div className="futuristic-background">
          <div className="orb" style={{ width: '500px', height: '500px', top: '10%', left: '20%', animationDelay: '0s' }}></div>
          <div className="orb" style={{ width: '300px', height: '300px', top: '50%', left: '70%', animationDelay: '5s', animationDirection: 'reverse' }}></div>
          <div className="orb" style={{ width: '400px', height: '400px', top: '80%', left: '10%', animationDelay: '10s' }}></div>
        </div>
        <FirebaseClientProvider>
          <div className="no-print">{children}</div>
        </FirebaseClientProvider>
        <Toaster />
      </body>
    </html>
  );
}
