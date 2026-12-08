import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LinguaStream AI — Real-Time Multilingual Speech-to-Text",
  description:
    "Real-time Hindi, English & multilingual Speech-to-Text studio powered by Gemini Live 3.8 API with PostgreSQL/SQLite CRUD dashboard.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased selection:bg-indigo-500/30 selection:text-indigo-200">
        {children}
      </body>
    </html>
  );
}
