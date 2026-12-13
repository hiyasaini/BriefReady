import "@fontsource-variable/inter";
import { CardFX } from "@/components/ui/card-fx";
import "@fontsource-variable/space-grotesk";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

export const metadata: Metadata = {
  title: { default: "BriefReady: Clarity before commitment", template: "%s · BriefReady" },
  description:
    "BriefReady turns vague client requests into evidence-backed project briefs. Every point is Confirmed, Unclear or Missing, with the client's exact words as proof.",
  applicationName: "BriefReady",
};

export const viewport: Viewport = { themeColor: "#321D27" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <TooltipProvider>{children}</TooltipProvider>
        <CardFX />
        <Toaster
          position="bottom-right"
          toastOptions={{ classNames: { toast: "!rounded-lg !border-line !font-sans !text-[13.5px] !shadow-pop", title: "!font-semibold" } }}
        />
      </body>
    </html>
  );
}
