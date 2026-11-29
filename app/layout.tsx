import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "CoverWise | Vehicle Buyer's Guide",
  description: "A smarter, clearer way to assess your next used car.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en-GB"><body>{children}</body></html>;
}