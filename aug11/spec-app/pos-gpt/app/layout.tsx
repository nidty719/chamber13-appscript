import React from 'react';

export const metadata = {
  title: 'Chamber 13 POS',
  description: 'Modern POS built with Next.js + Supabase'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: 16 }}>
          {children}
        </div>
      </body>
    </html>
  );
}
