'use client';

import { Sidebar } from './Sidebar';
import { Header } from './Header';

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="min-h-screen bg-slate-950">
      <Sidebar />
      <Header />
      <main className="md:ml-64 pt-16 pb-8 px-4 md:px-8">
        <div className="max-w-full mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}

export default AppShell;
