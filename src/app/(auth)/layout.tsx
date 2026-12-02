import type { ReactNode } from "react";

export default function AuthGroupLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <main
      id="main-content"
      className="flex min-h-dvh w-full flex-col items-center justify-center bg-polar px-4 py-8 text-eel"
    >
      {children}
    </main>
  );
}
