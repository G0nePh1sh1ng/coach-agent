import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Coach Agent | AI and agents",
    template: "%s | Coach Agent",
  },
  description: "Read-only SQL for training data, visible queries and results, and routine diffs that require approval before Hevy writes.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

