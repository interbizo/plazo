import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Cari Jasa Vendor",
  description:
    "Cari jasa vendor dan mitra bisnis terpercaya di Plazo Marketplace untuk kebutuhan proyek dan freelance Anda.",
};

export default function JobsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
