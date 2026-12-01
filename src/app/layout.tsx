import type { Metadata } from "next";
import { Nunito } from "next/font/google";
import type { ReactNode } from "react";
import { AppProviders } from "@/components/providers/AppProviders";
import { APP_NAME } from "@/lib/constants";
import "./globals.css";

const nunito = Nunito({
  subsets: ["latin"],
  weight: ["600", "700", "800", "900"],
  display: "swap",
  variable: "--font-nunito",
});

export const metadata: Metadata = {
  title: APP_NAME,
  description: "Personal recipe dictionary, meal schedule generator, and gross grocery planner.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={nunito.variable}>
      <body className="bg-snow text-eel font-sans text-body antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
