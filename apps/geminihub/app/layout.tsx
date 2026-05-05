import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '@/src/components/providers';

export const metadata: Metadata = {
  title: 'GeminiHub',
  description:
    'A Firebase-backed AI workspace for Gemini chat, research, code, creativity, and translation.',
  applicationName: 'GeminiHub',
  manifest: '/manifest.webmanifest',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
