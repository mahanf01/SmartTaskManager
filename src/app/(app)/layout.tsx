import { AiSuggestionsProvider } from "@/components/AiSuggestionsProvider";
import { AppHeader } from "@/components/AppHeader";

// Gemeinsames Layout für alle Seiten nach dem Login
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AiSuggestionsProvider>
      <AppHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">{children}</main>
    </AiSuggestionsProvider>
  );
}
