import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Coach Agent", template: "%s | Coach Agent" },
  description:
    "A coach that queries your Hevy log in front of you, and changes a routine only after you approve it.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
