import type { TourStep } from "@/components/shared/product-tour";

/**
 * Langkah panduan navigasi dasbor Pembeli (mode buyer).
 * Selector `[data-tour="..."]` disediakan oleh komponen sidebar/header.
 * Langkah yang elemennya tidak tersedia otomatis dilewati oleh ProductTour.
 */
export function getBuyerTourSteps(): TourStep[] {
  return [
    {
      target: '[data-tour="welcome"]',
      title: "Selamat datang di Plazo",
      description:
        "Ini dasbor akun Anda. Kelola aktivitas, pesan, dan notifikasi langsung dari sini.",
      placement: "bottom",
    },
    {
      target: '[data-tour="notifications"]',
      title: "Notifikasi",
      description:
        "Klik lonceng untuk melihat pemberitahuan terbaru tentang pesan dan aktivitas akun Anda.",
      placement: "right",
    },
    {
      target: '[data-tour="explore"]',
      title: "Jelajahi Marketplace",
      description:
        "Kembali ke halaman utama untuk mencari produk dan jasa dari penjual di seluruh Indonesia.",
      placement: "right",
    },
    {
      target: '[data-tour="/dashboard"]',
      title: "Dashboard",
      description: "Pantau ringkasan aktivitas akun Anda secara sekilas.",
      placement: "right",
    },
    {
      target: '[data-tour="/dashboard/chat"]',
      title: "Pesan",
      description:
        "Semua percakapan Anda dengan penjual atau pembeli terpusat di halaman ini.",
      placement: "right",
    },
    {
      target: '[data-tour="/dashboard/wishlist"]',
      title: "Wishlist",
      description:
        "Simpan produk dan jasa favorit agar mudah ditemukan kembali nanti.",
      placement: "right",
    },
    {
      target: '[data-tour="/dashboard/tutorials"]',
      title: "Tutorial",
      description:
        "Pelajari cara menggunakan Plazo melalui panduan yang tersedia untuk Anda.",
      placement: "right",
    },
  ];
}

/**
 * Langkah panduan navigasi dasbor Penjual (mode store).
 * Elemen bernilai `memberOnly` otomatis dilewati bila paket belum aktif.
 */
export function getSellerTourSteps(): TourStep[] {
  return [
    {
      target: '[data-tour="store-card"]',
      title: "Toko Anda",
      description: "Identitas toko yang sedang Anda kelola ditampilkan di sini.",
      placement: "right",
    },
    {
      target: '[data-tour="/seller/dashboard/products"]',
      title: "Produk",
      description: "Tambahkan dan kelola produk yang Anda jual di toko.",
      placement: "right",
    },
    {
      target: '[data-tour="/seller/dashboard/services"]',
      title: "Layanan",
      description: "Kelola jasa yang Anda tawarkan kepada calon pembeli.",
      placement: "right",
    },
    {
      target: '[data-tour="/seller/dashboard/boosts"]',
      title: "Boost / Top Ads",
      description:
        "Tingkatkan visibilitas listing agar lebih banyak dilihat pembeli.",
      placement: "right",
    },
    {
      target: '[data-tour="/seller/dashboard/affiliate"]',
      title: "Program Affiliate",
      description:
        "Ajak orang lain bergabung dan dapatkan bonus dari setiap penjualan.",
      placement: "right",
    },
    {
      target: '[data-tour="/seller/dashboard/subscription"]',
      title: "Langganan Toko",
      description:
        "Kelola paket langganan untuk membuka fitur tambahan bagi toko Anda.",
      placement: "right",
    },
    {
      target: '[data-tour="/seller/dashboard/store"]',
      title: "Kelola Toko",
      description:
        "Atur profil, tampilan, dan CMS toko agar siap menerima pembeli.",
      placement: "right",
    },
  ];
}
