import { Lexend } from "next/font/google";
import "./globals.css";
import { emailService } from "@/services/email-pipeline.service";

const lexend = Lexend({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
});

export const metadata = {
  title: "POWERGRID TickIT: Next Generation IT Support",
  description: "IT Support Platform for POWERGRID",
  icons: {
    icon: "/image.png", // Use existing profile.png as favicon temporarily
  },
};

// if (typeof window === 'undefined') {
//   emailService.startEmailWatcher()
// }

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${lexend.className} bg-white text-black w-full overflow-x-hidden antialiased pt-4 pb-4 md:pt-0`}
      >
        <main>{children}</main>
      </body>
    </html>
  );
}
