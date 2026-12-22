import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Coach Agent | Approved routine improvements",
    template: "%s | Coach Agent",
  },
  description:
    "A coaching assistant concept that proposes routine changes for review and approval.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
