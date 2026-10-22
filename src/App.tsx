import React, { useState, useMemo } from 'react';
import { AppProvider, useApp } from './context/AppContext.tsx';
import { Header } from './components/Header.tsx';
import { Hero } from './components/Hero.tsx';
import { ProductCard } from './components/ProductCard.tsx';
import { ProductDetailModal } from './components/ProductDetailModal.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { ReceiptModal } from './components/ReceiptModal.tsx';
import { AboutSection } from './components/AboutSection.tsx';
import { ContactSection } from './components/ContactSection.tsx';
import { Footer } from './components/Footer.tsx';
import { StaffLoginModal } from './components/StaffLoginModal.tsx';
import { AdminDashboard } from './components/admin/AdminDashboard.tsx';
import { Star, ShieldCheck, ThumbsUp, ArrowUpDown } from 'lucide-react';
import { Product } from './types/index.ts';

const MainAppContent: React.FC = () => {
  const {
    t,
    products,
    categories,
    viewingProduct,
    setViewingProduct,
    completedOrder,
    setCompletedOrder
  } = useApp();

  const [currentView, setCurrentView] = useState<'store' | 'admin'>('store');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('featured');

  // Filter and sort products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesSearch =
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.sku.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesCategory =
        selectedCategory === 'all' || p.category_id === selectedCategory;

      return matchesSearch && matchesCategory;
    }).sort((a, b) => {
      if (sortBy === 'price_asc') return a.selling_price - b.selling_price;
      if (sortBy === 'price_desc') return b.selling_price - a.selling_price;
      if (sortBy === 'newest') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      return (b.is_featured || 0) - (a.is_featured || 0);
    });
  }, [products, searchQuery, selectedCategory, sortBy]);

  // Featured selection
  const featuredProducts = useMemo(() => {
    return products.filter((p) => p.is_featured === 1);
  }, [products]);

  const testimonials = [
    {
      name: 'Aimable Habineza',
      role: 'Chief Technology Officer, Kigali Tech Hub',
      comment: 'We outfitted our engineering floor with 15 Aurora laptops through Atlas Store. Every machine came with local warranty and same-day delivery to our Nyarutarama offices. Seamless corporate invoicing.',
      rating: 5
    },
    {
      name: 'Grace Mukagasana',
      role: 'Creative Director, KGL Studio',
      comment: 'Finding authentic studio headphones with local replacement guarantee in Rwanda used to be difficult. Atlas Store delivered the ANC Studio Pro within 2 hours, paid via MTN MoMo.',
      rating: 5
    },
    {
      name: 'Emmanuel Rwigema',
      role: 'Independent Architect, Gacuriro',
      comment: 'Their showroom in the CHIC building is professional and welcoming. You can test devices before paying. The Titan X has exceptional build quality and battery life.',
      rating: 5
    }
  ];

  return (
    <div className="min-h-screen bg-[#070D18] text-slate-100 flex flex-col font-sans selection:bg-[#E5890A] selection:text-slate-950">
      {/* Top Bar Header */}
      <Header currentView={currentView} setCurrentView={setCurrentView} />

      {/* View Switcher: Storefront vs Admin Management System */}
      {currentView === 'admin' ? (
        <AdminDashboard onBackToStore={() => setCurrentView('store')} />
      ) : (
        <main className="flex-1">
          {/* Hero Section */}
          <Hero
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            onExplore={() => {
              document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
            }}
          />

          {/* Featured Showcase Section */}
          {featuredProducts.length > 0 && (
            <section id="featured" className="py-16 lg:py-20 bg-[#0A1220] border-b border-[#1E2E48]">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
                  <div>
                    <div className="text-xs uppercase tracking-wider text-[#E5890A] font-semibold">
                      Curated Selection
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                      Flagship Electronics & Creator Workstations
                    </h2>
                  </div>
                  <a
                    href="#catalog"
                    className="text-xs font-semibold text-[#E5890A] hover:text-[#F59E0B] transition-colors"
                  >
                    View All Products ({products.length}) →
                  </a>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {featuredProducts.slice(0, 4).map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onViewDetails={setViewingProduct}
                    />
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Catalog & Filter Section */}
          <section id="catalog" className="py-16 lg:py-20 bg-[#070D18] border-b border-[#1E2E48]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
              {/* Section Header */}
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <div className="text-xs uppercase tracking-wider text-[#E5890A] font-semibold">
                    Complete Inventory
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                    Explore Atlas Store Collection
                  </h2>
                </div>

                {/* Sort dropdown */}
                <div className="flex items-center gap-2 self-start md:self-auto">
                  <ArrowUpDown className="w-4 h-4 text-slate-400" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="px-3 py-1.5 bg-[#0F1A2C] border border-[#233554] rounded-lg text-xs text-white focus:outline-none focus:border-[#E5890A]"
                  >
                    <option value="featured">Featured First</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                    <option value="newest">Newest Arrivals</option>
                  </select>
                </div>
              </div>

              {/* Category Segmented Filter Buttons */}
              <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
                <button
                  onClick={() => setSelectedCategory('all')}
                  className={`px-4 py-2 text-xs font-semibold rounded-xl whitespace-nowrap transition-colors ${
                    selectedCategory === 'all'
                      ? 'bg-[#E5890A] text-slate-950 shadow-sm'
                      : 'bg-[#0E182A] text-slate-300 hover:text-white border border-[#1E2E48]'
                  }`}
                >
                  All Categories ({products.length})
                </button>
                {categories.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setSelectedCategory(c.id)}
                    className={`px-4 py-2 text-xs font-semibold rounded-xl whitespace-nowrap transition-colors ${
                      selectedCategory === c.id
                        ? 'bg-[#E5890A] text-slate-950 shadow-sm'
                        : 'bg-[#0E182A] text-slate-300 hover:text-white border border-[#1E2E48]'
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>

              {/* Product Grid */}
              {filteredProducts.length === 0 ? (
                <div className="py-20 text-center space-y-3 bg-[#0D1524] rounded-2xl border border-[#1E2E48]">
                  <p className="text-slate-400 text-sm">No products found matching your current filter.</p>
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('all');
                    }}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#16233B] text-slate-200 hover:text-white transition-colors"
                  >
                    Clear Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onViewDetails={setViewingProduct}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Testimonials & Reviews */}
          <section className="py-16 lg:py-20 bg-[#091120] border-b border-[#1E2E48]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="max-w-2xl mx-auto text-center mb-12 space-y-2">
                <div className="text-xs uppercase tracking-wider text-[#E5890A] font-semibold">
                  Verified Experiences
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                  Trusted by Professionals & Businesses in Kigali
                </h2>
                <p className="text-sm text-slate-300">
                  Read authentic feedback from corporate clients, creators, and technology enthusiasts across Rwanda.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {testimonials.map((t, idx) => (
                  <div
                    key={idx}
                    className="p-6 rounded-2xl bg-[#0D1524] border border-[#1E2E48] space-y-4 flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center gap-1">
                        {[...Array(t.rating)].map((_, i) => (
                          <Star key={i} className="w-4 h-4 fill-[#E5890A] text-[#E5890A]" />
                        ))}
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed italic">
                        "{t.comment}"
                      </p>
                    </div>

                    <div className="pt-4 border-t border-[#1C2C45]">
                      <div className="font-semibold text-white text-xs">{t.name}</div>
                      <div className="text-[11px] text-slate-400">{t.role}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* About Us Section */}
          <AboutSection />

          {/* Contact & Showroom Section */}
          <ContactSection />
        </main>
      )}

      {/* Slide-over Cart & Checkout Drawer */}
      <CartDrawer />

      {/* Product Detail Modal (PDP) */}
      <ProductDetailModal
        product={viewingProduct}
        onClose={() => setViewingProduct(null)}
      />

      {/* Printable Receipt Modal */}
      <ReceiptModal
        order={completedOrder}
        onClose={() => setCompletedOrder(null)}
      />

      {/* Staff Login & RBAC Modal */}
      <StaffLoginModal
        onOpenDashboard={() => setCurrentView('admin')}
      />

      {/* Clean Footer */}
      <Footer />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainAppContent />
    </AppProvider>
  );
}
