import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from '@/components/providers';
import { Navbar } from '@/components/layout/Navbar';

export const metadata: Metadata = {
  title: 'Blood Donor Network — Emergency Donor Matching',
  description:
    'Connect verified blood donors, patients, hospitals, and blood banks in emergencies with location-based matching.',
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  themeColor: '#dc2626',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col font-sans antialiased">
        <Providers>
          <Navbar />
          <main className="flex-1">{children}</main>
          <footer className="border-t border-slate-200 bg-white py-6 text-center text-sm text-slate-500">
            Blood Donor Network &middot; Built for fast, privacy-first emergency blood matching
          </footer>
        </Providers>
      </body>
    </html>
  );
}
