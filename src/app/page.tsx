"use client";

import { AuthGate } from "@/components/AuthGate";
import { DealAnalyzer } from "@/components/DealAnalyzer";

export default function Page() {
  return <AuthGate>{(user) => <DealAnalyzer user={user} />}</AuthGate>;
}
