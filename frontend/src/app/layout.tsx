import type { Metadata } from "next";
import { IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import Nav from "@/components/Nav";

const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Saham IDX Prediction",
  description: "Mesin prediksi saham IDX multi-agent — paper trading, bukan nasihat keuangan.",
};

// Terapkan tema tersimpan SEBELUM paint (cegah kedip putih saat muat di tema gelap).
const themeInit = `try{document.documentElement.dataset.theme=localStorage.getItem('theme')||'dark'}catch(e){document.documentElement.dataset.theme='dark'}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" data-theme="dark" className={`${plexSans.variable} ${plexMono.variable} antialiased`}>
      <head><script dangerouslySetInnerHTML={{ __html: themeInit }} /></head>
      <body className="min-h-screen flex flex-col font-sans">
        <Nav />
        <main className="flex-1 w-full max-w-[1500px] mx-auto px-4 py-4">{children}</main>
        <footer className="text-center text-[11px] text-muted font-mono py-6 border-t border-line">
          Bukan nasihat keuangan. Prediksi bersifat probabilistik. Paper money only.
        </footer>
      </body>
    </html>
  );
}
