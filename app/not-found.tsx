import Link from "next/link";
import { Logo } from "@/components/app/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center bg-cream px-6">
      <div className="text-center">
        <Logo className="justify-center" />
        <h1 className="mt-8 text-[28px] font-semibold">Page not found</h1>
        <p className="mt-2 text-muted">This page does not exist.</p>
        <div className="mt-6 flex justify-center gap-2">
          <Button asChild variant="outline"><Link href="/">Home</Link></Button>
          <Button asChild><Link href="/app">Open workspace</Link></Button>
        </div>
      </div>
    </div>
  );
}
