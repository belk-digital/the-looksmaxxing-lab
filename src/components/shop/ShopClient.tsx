'use client'

import React, { useState, useEffect, useRef } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { ShopParamsProvider, ShopParamsSync, useShopParams } from '@/components/shop/ShopParams'
import { Container } from '@/components/ui/container'
import { FilterSidebar } from '@/components/shop/FilterSidebar'
import { ShopSearchBox } from '@/components/shop/ShopSearchBox'
import { PrimaryProductCard, Product } from '@/components/shop/PrimaryProductCard'
import { StaggerChildren, staggerItemVariants } from '@/components/motion/StaggerChildren'
import { motion, useInView, useScroll, useTransform } from 'framer-motion'
import { X, ChevronRight, Filter, Search } from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { EmptyState } from '@/components/shared/EmptyState'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent } from '@/components/ui/dropdown-menu'

import { Category } from '@/components/shop/FilterSidebar'
import { getShopProductsForViewer } from '@/app/(frontend)/(shop)/actions'
import { isRestrictionEnabled, MEMBERS_ONLY_SUMMARY } from '@/lib/access/restrictedProducts'

export interface ShopClientProps {
  initialProducts: Product[]
  totalPages: number
  categories: Category[]
}

function ShopClientInner({ initialProducts, totalPages, categories }: ShopClientProps) {
  const router = useRouter()
  const pathname = usePathname()
  // The filters in the address bar (see ShopParams.tsx for why this isn't Next's useSearchParams).
  const searchParams = useShopParams()
  const queryKey = searchParams.toString()
  // Who is looking. The cached page is built for everyone, so it never contains the members-only products (logged-in
  // customers only: nasal sprays, GLP-3RTA, Tirzepatide, Semaglutide); once we know the visitor is logged in, the grid
  // is loaded again with them included.
  const { status } = useSession()
  const viewer = status === 'authenticated' ? 'member' : 'guest'
  const wantedKey = `${viewer}|${queryKey}`
  // What the products on screen were loaded for (viewer + filters). 'guest|' = the default grid that came with the page.
  const gridKey = useRef('guest|')

  const [products, setProducts] = useState<Product[]>(initialProducts)
  const [currentPage, setCurrentPage] = useState(1)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(totalPages > 1)
  const [isScrollingDown, setIsScrollingDown] = useState(false)
  const [lastScrollY, setLastScrollY] = useState(0)

  useEffect(() => {
    const handleScroll = () => {
      if (typeof window !== 'undefined') {
        const currentScrollY = window.scrollY
        if (currentScrollY > lastScrollY && currentScrollY > 100) {
          setIsScrollingDown(true)
        } else if (currentScrollY < lastScrollY) {
          setIsScrollingDown(false)
        }
        setLastScrollY(currentScrollY)
      }
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [lastScrollY])
  
  const loadMoreRef = React.useRef<HTMLDivElement>(null)
  const isInView = useInView(loadMoreRef, { margin: "400px" })

  // Hero Parallax
  const { scrollYProgress: heroScroll } = useScroll({
    offset: ["start start", "end start"]
  });
  const heroImageY = useTransform(heroScroll, [0, 1], ["0%", "100%"]);

  // Filter update trigger
  useEffect(() => {
    // Wait until we know whether the visitor is logged in.
    if (status === 'loading') return
    // The page already arrives with the default grid, so there is nothing to load until the filters change
    // (or the visitor turns out to be logged in, and should also see the members-only products).
    if (wantedKey === gridKey.current) return
    let cancelled = false

    // When searchParams change, reset to page 1 and fetch new products
    const fetchFiltered = async () => {
      const categoriesParam = searchParams.getAll('category')
      const minP = searchParams.get('minPrice')
      const maxP = searchParams.get('maxPrice')
      
      const res = await getShopProductsForViewer({
        page: 1,
        categories: categoriesParam.length > 0 ? categoriesParam : undefined,
        inStock: searchParams.get('inStock') === 'true',
        onSale: searchParams.get('onSale') === 'true',
        minPrice: minP ? parseInt(minP) : undefined,
        maxPrice: maxP ? parseInt(maxP) : undefined,
        sort: searchParams.get('sort') || undefined,
        q: searchParams.get('q') || undefined,
      })

      // Ignore an answer for filters that have since changed, so a slow old request can't overwrite a newer one.
      if (cancelled) return
      if (res.success) {
        gridKey.current = wantedKey
        setProducts(res.products as Product[])
        setCurrentPage(1)
        setHasMore(res.hasNextPage || false)
      }
    }
    fetchFiltered()
    return () => {
      cancelled = true
    }
  }, [searchParams, queryKey, status, wantedKey])

  // Infinite scroll trigger
  useEffect(() => {
    // Wait until the grid on screen belongs to the current filters and visitor (these arrive just after load).
    if (wantedKey !== gridKey.current) return
    if (isInView && hasMore && !isLoadingMore) {
      setIsLoadingMore(true)
      const fetchMore = async () => {
        const nextPage = currentPage + 1
        const categoriesParam = searchParams.getAll('category')
        const minP = searchParams.get('minPrice')
        const maxP = searchParams.get('maxPrice')

        const res = await getShopProductsForViewer({
          page: nextPage,
          categories: categoriesParam.length > 0 ? categoriesParam : undefined,
          inStock: searchParams.get('inStock') === 'true',
          onSale: searchParams.get('onSale') === 'true',
          minPrice: minP ? parseInt(minP) : undefined,
          maxPrice: maxP ? parseInt(maxP) : undefined,
          sort: searchParams.get('sort') || undefined,
          q: searchParams.get('q') || undefined,
        })

        // The filters (or the visitor) changed while this page was loading: drop it, the new ones load their own page 1.
        if (wantedKey !== gridKey.current) {
          setIsLoadingMore(false)
          return
        }
        if (res.success && res.products) {
          setProducts(prev => [...prev, ...(res.products as Product[])])
          setCurrentPage(nextPage)
          setHasMore(res.hasNextPage || false)
        } else {
          setHasMore(false)
        }
        setIsLoadingMore(false)
      }
      fetchMore()
    }
  }, [isInView, hasMore, isLoadingMore, currentPage, searchParams, queryKey, wantedKey])

  // Active chips extraction
  const getActiveChips = () => {
    const chips: { key: string, label: string, value: string }[] = []
    searchParams.getAll('category').forEach(cat => {
      const displayName = cat
        .replace(/\bresearch\b/gi, '')
        .replace(/\bpeptides\b/gi, '')
        .replace(/\bstudies\b/gi, '')
        .replace(/\s{2,}/g, ' ')
        .trim()
        .replace(/\b\w/g, (c) => c.toUpperCase())
      chips.push({ key: `category-${cat}`, label: displayName, value: cat })
    })
    if (searchParams.get('inStock') === 'true') chips.push({ key: 'inStock', label: 'In Stock', value: 'true' })
    if (searchParams.get('onSale') === 'true') chips.push({ key: 'onSale', label: 'On Sale', value: 'true' })
    return chips
  }

  const removeFilter = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString())
    if (key.startsWith('category-')) {
      const currentCats = params.getAll('category').filter(c => c !== value)
      params.delete('category')
      currentCats.forEach(c => params.append('category', c))
    } else {
      params.delete(key)
    }
    router.push(`${pathname}?${params.toString()}`, { scroll: false })
  }

  const activeChips = getActiveChips()

  // Search: lives in the address bar (?q=) like the other filters. It replaces the current address instead of adding
  // a new one, so typing doesn't fill the back button's history with half-typed words.
  const searchQuery = searchParams.get('q') ?? ''
  const setSearch = (query: string) => {
    const params = new URLSearchParams(searchParams.toString())
    if (query) params.set('q', query)
    else params.delete('q')
    // "Relevance" only exists while searching.
    if (!query && params.get('sort') === 'relevance') params.delete('sort')
    const qs = params.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }

  // Search results come best-match-first until the visitor picks another sort.
  const sortParam = searchParams.get('sort')
  const defaultSort = searchQuery ? 'relevance' : 'newest'
  const sortValue = !sortParam || (sortParam === 'relevance' && !searchQuery) ? defaultSort : sortParam

  return (
    <div className="w-full bg-[#f3f4f6] min-h-screen">
      {/* 1. Interactive Window Hero Section */}
      <section className="relative min-h-[90vh] lg:min-h-[100dvh] flex flex-col items-center justify-center pt-24 lg:pt-32 pb-16 overflow-hidden bg-white mb-12">
        
        {/* Background Marquee */}
        <div className="absolute bottom-4 left-0 w-full overflow-hidden whitespace-nowrap flex z-0 pointer-events-none">
          <div className="animate-marquee flex items-center whitespace-nowrap w-max opacity-[0.04]">
              {Array(4).fill(0).map((_, i) => (
                <span key={i} className="text-[12vw] lg:text-[7vw] xl:text-[5vw] font-serif uppercase tracking-tighter mx-8 text-ink">
                  PEPTIDES &bull; COMPOUNDS &bull; PURITY &bull; 
                </span>
             ))}
          </div>
        </div>

        {/* Foreground Content */}
        <div className="relative z-10 w-full flex flex-col items-center justify-center px-4 h-full flex-1">
          
          <motion.h2 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.1 }}
            className="text-label-md uppercase tracking-widest text-[#5984c4] mb-4 sm:mb-8 font-bold"
          >
            Our Catalog
          </motion.h2>

          {/* The Interactive Window */}
          <motion.div 
            initial={{ width: '90%', height: '40vh', borderRadius: '3rem' }}
            whileHover={{ width: '98%', height: '60vh', borderRadius: '1.5rem' }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="relative overflow-hidden shadow-2xl cursor-pointer group my-8 md:my-12 max-w-[1600px] w-full transform-gpu"
            style={{ width: '85%' }}
          >
             <motion.div 
               className="w-full relative transform-gpu"
               style={{ height: '150%', top: '-25%', y: heroImageY, willChange: 'transform' }}
               animate={{ scale: [1, 1.05, 1] }}
               transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
             >
               <Image 
                 src="/new-images/glow-and-nad-bg-image.webp"
                 alt="TB-500 (Thymosin Beta-4) research peptide vial splashing through water on a marble surface, ≥99% purity, research use only"
                 fill 
                 className="object-cover object-center"
                 priority
               />
               <div className="absolute inset-0 bg-[#5984c4]/20 group-hover:bg-[#5984c4]/10 transition-colors duration-700" />
             </motion.div>
             
             {/* Center Overlay Text inside Window */}
             <div className="absolute inset-0 flex items-center justify-center pointer-events-none p-4">
                <motion.h1 
                  className="text-center text-[6vw] sm:text-[7vw] md:text-[8vw] lg:text-[6vw] font-serif text-white leading-none tracking-tight mix-blend-overlay opacity-90 whitespace-nowrap transform-gpu"
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 1, delay: 0.4 }}
                >
                  THE COMPLETE COLLECTION
                  <span className="sr-only"> — Research Peptides from Longevia Research</span>
                </motion.h1>
             </div>
          </motion.div>

          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.6 }}
            className="text-body-lg lg:text-xl text-ink/70 max-w-[720px] mx-auto text-center mt-6 sm:mt-12 leading-relaxed px-6"
          >
            Browse our complete catalog of research-grade compounds — from GLP-1 receptor agonists to growth-factor peptides, NAD⁺ precursors, and custom research peptide blends. Filter by category and availability to find the compound your protocol requires. All products are strictly for laboratory and research use only.
          </motion.p>

        </div>
      </section>

      <Container size="page" className="pb-12" id="products-grid">
        {/* Top Toolbar */}
        <div className={`flex flex-col gap-3 sm:gap-4 mb-6 sm:mb-8 bg-white/95 backdrop-blur-xl border border-ink/10 p-2.5 sm:p-4 rounded-2xl shadow-sm sticky z-30 transition-all duration-300 ${isScrollingDown ? 'top-3 sm:top-6' : 'top-[78px] sm:top-[120px]'}`}>
          {/* Top Row: Buttons. On phones the search box gets its own full-width row above Filters + Sort. */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 sm:gap-4 w-full">
            <div className="flex items-center gap-2 sm:gap-4 flex-1 sm:flex-initial">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="w-full sm:w-auto rounded-full px-3.5 sm:px-6 h-9 sm:h-10 gap-1.5 sm:gap-2 border-ink/10 hover:bg-ink/5 text-xs sm:text-sm font-semibold tracking-wider uppercase justify-center">
                    <Filter size={14} className="sm:w-4 sm:h-4" />
                    Filters {activeChips.length > 0 && `(${activeChips.length})`}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent 
                  align="start" 
                  sideOffset={8} 
                  className="w-[calc(100vw-2rem)] sm:w-[90vw] md:max-w-[900px] p-0 rounded-2xl border border-ink/10 ring-0 shadow-2xl bg-white/95 overflow-hidden z-[60]"
                  style={{ backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)' }}
                >
                  {/* Noise Texture Overlay */}
                  <div 
                    className="absolute inset-0 z-0 opacity-[0.06] pointer-events-none" 
                    style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")` }} 
                  />
                  <div className="relative z-10 max-h-[75vh] p-4 sm:p-6 md:p-10 lg:p-12 overflow-y-auto custom-scrollbar">
                     <FilterSidebar categories={categories} />
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
              
              <span className="text-body-sm text-ink/60 hidden md:inline-block whitespace-nowrap">
                {products.length} Products
              </span>
            </div>

            <ShopSearchBox
              value={searchQuery}
              onSearch={setSearch}
              className="order-first w-full sm:order-none sm:w-auto sm:flex-1 sm:max-w-md"
            />

            <Select
              value={sortValue}
              onValueChange={(val) => {
                const params = new URLSearchParams(searchParams.toString())
                params.set('sort', val)
                router.push(`${pathname}?${params.toString()}`, { scroll: false })
              }}
            >
              <SelectTrigger className="w-auto min-w-[110px] sm:min-w-[140px] sm:ml-auto bg-white/75 backdrop-blur-xl border border-ink/10 focus:ring-0 shadow-sm hover:bg-white/90 rounded-full px-3 sm:px-4 h-9 sm:h-10 text-xs sm:text-sm justify-between gap-1.5 sm:gap-2 transition-all">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent className="bg-white/95 backdrop-blur-xl border-ink/10 rounded-2xl shadow-2xl p-2 z-[60]">
                {/* Only offered while searching: it is the order the search results come in. */}
                {searchQuery && <SelectItem value="relevance" className="rounded-xl cursor-pointer text-xs sm:text-sm">Relevance</SelectItem>}
                <SelectItem value="newest" className="rounded-xl cursor-pointer text-xs sm:text-sm">Newest</SelectItem>
                <SelectItem value="price-asc" className="rounded-xl cursor-pointer text-xs sm:text-sm">Price: Low to High</SelectItem>
                <SelectItem value="price-desc" className="rounded-xl cursor-pointer text-xs sm:text-sm">Price: High to Low</SelectItem>
                <SelectItem value="name-asc" className="rounded-xl cursor-pointer text-xs sm:text-sm">Alphabetical A-Z</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Active Chips Row */}
          {activeChips.length > 0 && (
            <div className="flex flex-wrap gap-1.5 sm:gap-2 pt-2.5 sm:pt-3 border-t border-ink/5 w-full">
              {activeChips.map(chip => (
                <button
                  key={chip.key}
                  onClick={() => removeFilter(chip.key.startsWith('category') ? 'category' : chip.key, chip.value)}
                  className="flex items-center space-x-1.5 sm:space-x-2 px-2.5 sm:px-3 py-1 sm:py-1.5 bg-ink/5 hover:bg-ink/10 rounded-full transition-colors group text-[11px] sm:text-sm"
                >
                  <span className="text-ink uppercase tracking-wider">{chip.label}</span>
                  <X size={12} className="text-ink/60 group-hover:text-ink" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Results Area */}
        {products.length > 0 ? (
          <>
            {/* Product Grid - Full Width */}
            <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3 sm:gap-6">
              {products.map((product, index) => (
                <motion.div 
                  key={product.slug} 
                  className="flex h-full w-full"
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '0px 0px -50px 0px' }}
                  transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1], delay: (index % 12) * 0.05 }}
                >
                  <PrimaryProductCard product={product} />
                </motion.div>
              ))}
            </div>

            {/* Infinite Scroll Trigger & Loader */}
            {hasMore && (
              <div ref={loadMoreRef} className="w-full flex justify-center pt-24 pb-12">
                {isLoadingMore && (
                  <div className="flex flex-col items-center gap-4">
                    <Spinner className="w-8 h-8 text-ink" />
                    <span className="text-label-sm text-ink/60 uppercase tracking-wider">Loading more...</span>
                  </div>
                )}
              </div>
            )}
            {!hasMore && (
              <div className="w-full text-center pt-24 pb-12 text-label-md uppercase tracking-wider text-ink/60">
                You've reached the end of the catalog.
              </div>
            )}

            {/* Logged-out visitors don't see the members-only products: tell them where to find the rest of the catalogue. */}
            {!hasMore && status === 'unauthenticated' && isRestrictionEnabled() && (
              <div className="mx-auto mb-12 flex max-w-2xl flex-col items-center gap-5 rounded-3xl bg-ink px-6 py-10 text-center text-cream sm:px-12">
                <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-cream/60">Members catalogue</span>
                <h3 className="font-display text-2xl leading-snug sm:text-3xl">There's more to see.</h3>
                <p className="max-w-md text-sm leading-relaxed text-cream/70">
                  Log in or create a free account to see our full catalogue, including our {MEMBERS_ONLY_SUMMARY}.
                </p>
                <Link
                  href="/login?next=%2Fshop"
                  className="inline-flex items-center justify-center rounded-full bg-cream px-9 py-4 text-[10px] font-bold uppercase tracking-[0.25em] text-ink transition-colors hover:bg-white"
                >
                  Log in to see more
                </Link>
              </div>
            )}
          </>
        ) : (
          <EmptyState 
            icon={Search} 
            title="No products found" 
            description={searchQuery
              ? `Nothing matched “${searchQuery}”. Check the spelling, try a shorter word, or clear the search.`
              : "Try adjusting your filters to find what you're looking for."}
            action={
              <Button variant="outline" onClick={() => router.push('/shop')} className="rounded-full">
                Clear all filters
              </Button>
            }
          />
        )}
      </Container>
    </div>
  )
}

export function ShopClient(props: ShopClientProps) {
  // '' = the default, unfiltered shop. This is what the cached page is built with, so the full product grid is
  // in the saved HTML. <ShopParamsSync> then supplies the real address-bar filters as soon as the page loads.
  const [query, setQuery] = useState('')
  return (
    <ShopParamsProvider value={query}>
      <ShopParamsSync onChange={setQuery} />
      <ShopClientInner {...props} />
    </ShopParamsProvider>
  )
}
