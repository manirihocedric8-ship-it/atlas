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
import { WholesaleStoreModal } from './components/WholesaleStoreModal.tsx';
import { AddProductModal } from './components/AddProductModal.tsx';
import {
  Star,
  ShieldCheck,
  Truck,
  ArrowUpDown,
  Flame,
  ChefHat,
  Gauge,
  Sofa,
  Lightbulb,
  ArrowRight,
  ShoppingBag,
  Sparkles,
  CheckCircle2,
  Clock,
  Store,
  Plus
} from 'lucide-react';
import { formatRWF } from './utils/formatters.ts';

const MainAppContent: React.FC = () => {
  const {
    t,
    products,
    categories,
    viewingProduct,
    setViewingProduct,
    completedOrder,
    setCompletedOrder,
    addToCart,
    settings,
    isWholesaleModalOpen,
    setIsWholesaleModalOpen,
    isAddProductModalOpen,
    setIsAddProductModalOpen
  } = useApp();

  const [currentView, setCurrentView] = useState<'store' | 'admin'>('store');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('featured');

  // Filter and sort products
  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => {
        const query = searchQuery.toLowerCase().trim();
        const matchesSearch =
          !query ||
          p.name.toLowerCase().includes(query) ||
          p.brand.toLowerCase().includes(query) ||
          p.description.toLowerCase().includes(query) ||
          p.sku.toLowerCase().includes(query);

        const matchesCategory =
          selectedCategory === 'all' || p.category_id === selectedCategory;

        return matchesSearch && matchesCategory;
      })
      .sort((a, b) => {
        if (sortBy === 'price_asc') return a.selling_price - b.selling_price;
        if (sortBy === 'price_desc') return b.selling_price - a.selling_price;
        if (sortBy === 'newest') {
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        }
        return (b.is_featured || 0) - (a.is_featured || 0);
      });
  }, [products, searchQuery, selectedCategory, sortBy]);

  // Featured selection for Deals of the Week
  const dealProducts = useMemo(() => {
    return products.filter((p) => p.is_featured === 1).slice(0, 4);
  }, [products]);

  // Category card definitions with icons and descriptions
  const departmentCards = [
    {
      id: 'cat-kitchen',
      name: 'Kitchen & Cooking',
      icon: ChefHat,
      color: 'bg-orange-50 text-orange-600 border-orange-200',
      badge: 'Bestselling',
      description: 'Electric induction cookers, espresso machines, heavy blenders & double-door fridges'
    },
    {
      id: 'cat-commercial',
      name: 'Gas & Commercial Scales',
      icon: Gauge,
      color: 'bg-emerald-50 text-emerald-600 border-emerald-200',
      badge: 'Certified',
      description: 'Refillable 12kg cooking gas cylinders, 40kg digital balances & precision scales'
    },
    {
      id: 'cat-home',
      name: 'Home Living & Utility',
      icon: Sofa,
      color: 'bg-blue-50 text-blue-600 border-blue-200',
      badge: 'Popular',
      description: 'Folding ironing tables, steam irons, TV stands, armchairs & car wash spray guns'
    },
    {
      id: 'cat-electronics',
      name: 'Electronics & Lighting',
      icon: Lightbulb,
      color: 'bg-purple-50 text-purple-600 border-purple-200',
      badge: 'In Stock',
      description: 'Surge extensions, 360° WiFi CCTV cameras, LED bulbs & Bluetooth party speakers'
    }
  ];

  const testimonials = [
    {
      name: 'Aimable Habineza',
      role: 'Head of Operations, Nyarutarama Bistro & Catering',
      comment:
        'We equipped our catering kitchen with SafeGas 12kg cylinders and dual induction cookers from Atlas Store. Fast delivery to our branch in Nyarutarama with official RRA-compliant receipts.',
      rating: 5,
      location: 'Nyarutarama, Kigali'
    },
    {
      name: 'Grace Mukagasana',
      role: 'Owner, KGL Specialty Cafe',
      comment:
        'The Aura Milano barista espresso machine and 2-in-1 heavy duty glass blender work flawlessly every day. Delivered in under 3 hours and paid smoothly upon delivery via MTN MoMo.',
      rating: 5,
      location: 'Nyarugenge, Kigali'
    },
    {
      name: 'Emmanuel Rwigema',
      role: 'Procurement Specialist, Gikondo Commercial Depot',
      comment:
        'Their showroom in the CHIC building is professional and well stocked. We purchased commercial 40kg digital scales and folding ironing tables. Sturdy, reliable, and backed by a genuine 12-month warranty.',
      rating: 5,
      location: 'Gikondo, Kigali'
    }
  ];

  const handleSelectDepartment = (catId: string) => {
    setSelectedCategory(catId);
    setSearchQuery('');
    const catalogElem = document.getElementById('catalog');
    if (catalogElem) {
      catalogElem.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800 flex flex-col font-sans selection:bg-orange-500 selection:text-white">
      {/* 1. Header with integrated search & cart */}
      <Header
        currentView={currentView}
        setCurrentView={setCurrentView}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
      />

      {/* View Switcher: Storefront vs Admin Management System */}
      {currentView === 'admin' ? (
        <AdminDashboard onBackToStore={() => setCurrentView('store')} />
      ) : (
        <main className="flex-1">
          {/* 2. Hero Billboard Banner */}
          <Hero
            onExplore={() => {
              const catalogElem = document.getElementById('catalog');
              if (catalogElem) catalogElem.scrollIntoView({ behavior: 'smooth' });
            }}
            onSelectCategory={handleSelectDepartment}
          />

          {/* 3. PROMINENT PRODUCT CATALOG DIRECTLY ON HOMEPAGE */}
          <section id="catalog" className="py-10 lg:py-14 bg-white border-b border-slate-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
              {/* Section Title & Sort Controls */}
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100 text-orange-900 text-xs font-extrabold uppercase tracking-wider mb-2">
                    <Sparkles className="w-3.5 h-3.5 text-orange-600" />
                    <span>Store Catalog & Products</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                    {selectedCategory === 'all'
                      ? 'All Appliances & Equipment'
                      : categories.find((c) => c.id === selectedCategory)?.name || 'Filtered Products'}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    Showing {filteredProducts.length} verified item{filteredProducts.length === 1 ? '' : 's'} with 12-month warranty & same-day Kigali delivery
                  </p>
                </div>

                {/* Actions: Sort dropdown + Add Product & Wholesale buttons */}
                <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
                  <button
                    onClick={() => setIsAddProductModalOpen(true)}
                    className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                    title="Add new product to store catalog"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Product</span>
                  </button>

                  <button
                    onClick={() => setIsWholesaleModalOpen(true)}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                    title="Wholesalers and distributors can add their store"
                  >
                    <Store className="w-3.5 h-3.5 text-amber-400" />
                    <span>Wholesale Store</span>
                  </button>

                  {/* Sort dropdown */}
                  <div className="flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 shadow-2xs">
                    <ArrowUpDown className="w-4 h-4 text-slate-500" />
                    <span className="text-xs text-slate-500 font-medium">Sort:</span>
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className="text-xs font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
                    >
                      <option value="featured">Featured First</option>
                      <option value="price_asc">Price: Low to High</option>
                      <option value="price_desc">Price: High to Low</option>
                      <option value="newest">Newest Arrivals</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Category Segmented Quick Filter Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
                <button
                  onClick={() => {
                    setSelectedCategory('all');
                    setSearchQuery('');
                  }}
                  className={`px-4 py-2.5 text-xs font-bold rounded-xl whitespace-nowrap transition-all cursor-pointer ${
                    selectedCategory === 'all'
                      ? 'bg-slate-900 text-white shadow-md'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
                  }`}
                >
                  All Products ({products.length})
                </button>
                {categories.map((c) => {
                  const count = products.filter((p) => p.category_id === c.id).length;
                  return (
                    <button
                      key={c.id}
                      onClick={() => {
                        setSelectedCategory(c.id);
                        setSearchQuery('');
                      }}
                      className={`px-4 py-2.5 text-xs font-bold rounded-xl whitespace-nowrap transition-all cursor-pointer ${
                        selectedCategory === c.id
                          ? 'bg-orange-600 text-white shadow-md ring-2 ring-orange-200'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
                      }`}
                    >
                      {c.name} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Active Search Filter Badge */}
              {searchQuery && (
                <div className="flex items-center gap-2 bg-orange-50 border border-orange-200 text-orange-900 px-3.5 py-1.5 rounded-lg text-xs w-fit">
                  <span>Searching for: <strong>"{searchQuery}"</strong></span>
                  <button
                    onClick={() => setSearchQuery('')}
                    className="ml-2 font-bold text-orange-700 hover:text-orange-900 underline cursor-pointer"
                  >
                    Clear Search
                  </button>
                </div>
              )}

              {/* Product Grid */}
              {filteredProducts.length === 0 ? (
                <div className="py-20 text-center space-y-3 bg-slate-50 rounded-2xl border border-slate-200 shadow-2xs">
                  <p className="text-slate-600 text-sm font-medium">No products match your current search or category filter.</p>
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('all');
                    }}
                    className="px-4 py-2 text-xs font-bold rounded-lg bg-orange-600 text-white hover:bg-orange-700 transition-colors cursor-pointer"
                  >
                    Reset Store Catalog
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

          {/* 4. Deals of the Week / Flash Deals Banner */}
          {dealProducts.length > 0 && (
            <section id="deals" className="py-12 lg:py-16 bg-[#FFF7ED] border-b border-orange-200">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-200/80 text-orange-900 text-xs font-extrabold uppercase tracking-wider">
                      <Flame className="w-3.5 h-3.5 text-orange-600" />
                      <span>Special Offers & Deals of the Week</span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1.5">
                      Top Rated Appliances on Special Promotion
                    </h2>
                  </div>

                  <div className="flex items-center gap-2 bg-white px-3.5 py-2 rounded-xl border border-orange-200 text-xs font-semibold text-slate-700 shadow-2xs">
                    <Clock className="w-4 h-4 text-orange-600" />
                    <span>Same-day dispatch available in Kigali</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {dealProducts.map((product) => (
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

          {/* 5. Shop by Department / Category Grid */}
          <section className="py-12 bg-white border-b border-slate-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-3">
                <div>
                  <div className="text-xs uppercase tracking-wider text-orange-600 font-extrabold">
                    Categories & Departments
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
                    Shop by Department
                  </h2>
                </div>
                <button
                  onClick={() => handleSelectDepartment('all')}
                  className="text-xs font-bold text-orange-600 hover:text-orange-700 flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <span>View All {products.length} Products</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {departmentCards.map((dept) => {
                  const Icon = dept.icon;
                  const isSelected = selectedCategory === dept.id;
                  const count = products.filter((p) => p.category_id === dept.id).length;

                  return (
                    <button
                      key={dept.id}
                      onClick={() => handleSelectDepartment(dept.id)}
                      className={`text-left p-5 rounded-2xl border transition-all cursor-pointer group flex flex-col justify-between ${
                        isSelected
                          ? 'bg-orange-50/50 border-orange-500 shadow-md ring-2 ring-orange-200'
                          : 'bg-white border-slate-200 hover:border-orange-300 hover:shadow-md'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <div className={`p-3 rounded-xl border ${dept.color}`}>
                            <Icon className="w-6 h-6" />
                          </div>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                            {count} Items
                          </span>
                        </div>
                        <div>
                          <h3 className="font-extrabold text-slate-900 text-base group-hover:text-orange-600 transition-colors">
                            {dept.name}
                          </h3>
                          <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                            {dept.description}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-orange-600">
                        <span>Browse Department ({count} items)</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 6. Why Shop With Atlas Store Section */}
          <section className="py-14 bg-white border-b border-slate-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="max-w-2xl mx-auto text-center mb-10 space-y-2">
                <div className="text-xs uppercase tracking-wider text-orange-600 font-extrabold">
                  The Atlas Store Guarantee
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  Why Customers in Rwanda Choose Us
                </h2>
                <p className="text-sm text-slate-600">
                  Reliable retail service, authentic brand warranties, and flexible payment options across Kigali.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="w-12 h-12 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center font-bold">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <h3 className="font-extrabold text-slate-900 text-sm">100% Genuine Brands</h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Zero counterfeit or substandard goods. Every appliance comes factory-sealed with official serial numbers and warranty.
                  </p>
                </div>

                <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold">
                    <Truck className="w-6 h-6" />
                  </div>
                  <h3 className="font-extrabold text-slate-900 text-sm">Fast Kigali Delivery</h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Same-day express doorstep dispatch across Gasabo, Kicukiro, and Nyarugenge. Free delivery on orders over 100,000 RWF.
                  </p>
                </div>

                <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h3 className="font-extrabold text-slate-900 text-sm">Pay on Delivery</h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Inspect your products before paying. We accept MTN Mobile Money, Airtel Money, BK bank cards, or cash upon delivery.
                  </p>
                </div>

                <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="w-12 h-12 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center font-bold">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <h3 className="font-extrabold text-slate-900 text-sm">CHIC Kigali Showroom</h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Visit our physical store on the Ground Floor Suite G-12 of the CHIC Building to test equipment in person before purchasing.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 7. Verified Reviews & Testimonials */}
          <section className="py-14 bg-slate-50 border-b border-slate-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="max-w-2xl mx-auto text-center mb-10 space-y-2">
                <div className="text-xs uppercase tracking-wider text-orange-600 font-extrabold">
                  Customer Feedback
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  Trusted by Homes, Cafes & Commercial Businesses
                </h2>
                <p className="text-sm text-slate-600">
                  Read genuine reviews from customers across Kigali who rely on Atlas Store equipment every day.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {testimonials.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4 flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center gap-1">
                        {[...Array(item.rating)].map((_, i) => (
                          <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                        ))}
                      </div>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed italic">
                        "{item.comment}"
                      </p>
                    </div>

                    <div className="pt-4 border-t border-slate-100">
                      <div className="font-bold text-slate-900 text-xs sm:text-sm">{item.name}</div>
                      <div className="text-[11px] text-slate-500 font-medium">{item.role}</div>
                      <div className="text-[10px] text-orange-600 font-semibold mt-0.5">
                        📍 {item.location}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 8. About Us Section */}
          <AboutSection />

          {/* 9. Contact & Showroom Section */}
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

      {/* Wholesaler Add Store Modal */}
      <WholesaleStoreModal
        isOpen={isWholesaleModalOpen}
        onClose={() => setIsWholesaleModalOpen(false)}
      />

      {/* Admin / Wholesaler Add Product Modal */}
      <AddProductModal
        isOpen={isAddProductModalOpen}
        onClose={() => setIsAddProductModalOpen(false)}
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
