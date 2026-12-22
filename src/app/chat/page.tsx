import { Suspense } from "react";
import { getActiveUserContext } from "@/lib/auth/session";
import { ChatWorkspace } from "@/components/chat-workspace";

async function ChatPageLoader({
  searchParams,
}: {
  searchParams: Promise<{ session?: string }>;
}) {
  const params = await searchParams;
  const user = await getActiveUserContext();

  const sessionId =
    params.session || "22222222-2222-2222-2222-222222222222";
  const initialRole = user?.role === "PEER" ? "PEER" : "SEEKER";

  return (
    <ChatWorkspace initialSessionId={sessionId} initialRole={initialRole} />
  );
}

export default function ChatPage({
  searchParams,
}: {
  searchParams: Promise<{ session?: string }>;
}) {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8 sm:px-8">
      <Suspense
        fallback={
          <div className="rounded-3xl border border-[#e5ddd0] bg-[#fffdf9] p-12 text-center text-sm text-[#6f7771]">
            Menyiapkan ruang obrolan...
          </div>
        }
      >
        <ChatPageLoader searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
