import React from 'react'
import { ProductClient } from './ProductClient'
import { ProductJsonLd } from '@/components/ProductJsonLd'
import { ProductResearchSection } from '@/components/shop/ProductResearchSection'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { Metadata } from 'next'
import { buildTitle, sanitizeLocalizedText } from '@/lib/seo/buildMetadata'
import { resolveDescription } from '@/lib/seo/descriptionOverrides'
import { publicProductsClause } from '@/lib/access/restrictedQuery'
import { withoutRestricted } from '@/lib/access/restrictedProducts'

// Cached for 2 days. Saving this product in the Payload admin clears the cache for it straight away
// (see src/hooks/products.ts), so edits show up without waiting for the day to pass.
export const revalidate = 172800

export async function generateStaticParams() {
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'products',
    where: { status: { equals: 'active' } },
    limit: 1000,
    depth: 0,
  })
  return docs.filter((p) => p.slug).map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const payload = await getPayload({ config: configPromise })

  const { docs } = await payload.find({
    collection: 'products',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 1,
  })

  if (!docs || docs.length === 0) {
    return { title: 'Product Not Found' }
  }

  const product = docs[0]
  const rawSeoTitle: string =
    sanitizeLocalizedText(product.seoTitle) || sanitizeLocalizedText(product.name) || 'Product'
  const [firstSegment, ...restSegments] = rawSeoTitle.split('|').map((s) => s.trim())
  // Sibling vial/spray/kit listings can share an identical seoTitle head (e.g. both
  // Dihexa variants start "Dihexa 10mg | ..."). buildTitle only guarantees the first
  // segment survives truncation, so if this product's own slug/name marks it as a
  // non-default format and that word isn't already in the first segment, fold it in —
  // otherwise two sibling pages can truncate down to the exact same title.
  const FORMAT_HINTS: Array<[RegExp, string]> = [
    [/spray/i, 'Spray'],
    [/\bkits?\b/i, 'Kit'],
    [/\bbundle\b/i, 'Bundle'],
  ]
  const productIdentity = `${product.slug || ''} ${product.name || ''}`
  let titleFirstSegment = firstSegment
  for (const [re, label] of FORMAT_HINTS) {
    if (re.test(productIdentity) && !re.test(titleFirstSegment)) {
      titleFirstSegment = `${titleFirstSegment} ${label}`
    }
  }
  const title = buildTitle([titleFirstSegment, ...restSegments].join(' | '))
  const description = resolveDescription(
    `/products/${slug}`,
    sanitizeLocalizedText(product.seoDescription) || sanitizeLocalizedText(product.description) || '',
  )
  const siteUrl = (process.env.NEXT_PUBLIC_SERVER_URL || 'https://longeviaresearch.com').replace(
    /\/+$/,
    '',
  )
  const productUrl = `${siteUrl}/products/${slug}`

  let imageUrl: string | undefined
  if (
    product.images &&
    product.images.length > 0 &&
    typeof product.images[0].image === 'object' &&
    product.images[0].image?.url
  ) {
    imageUrl = product.images[0].image.url
    if (imageUrl.startsWith('/')) {
      imageUrl = `${siteUrl}${imageUrl}`
    }
  }

  const lowestPrice =
    product.hasVariants && product.variants?.length
      ? Math.min(...product.variants.map((v: any) => Number(v.price || 0)))
      : product.salePrice || product.price || 0

  return {
    title: { absolute: title },
    description,
    alternates: {
      canonical: productUrl,
    },
    openGraph: {
      title,
      description,
      images: imageUrl
        ? [{ url: imageUrl, width: 1200, height: 630, alt: `${product.name} — Longevia Research` }]
        : [
            {
              url: '/new-images/glow-and-nad-bg-image.webp',
              width: 1200,
              height: 630,
              alt: 'Longevia Research',
            },
          ],
      type: 'website',
      url: productUrl,
      siteName: 'Longevia Research',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: imageUrl ? [imageUrl] : ['/new-images/glow-and-nad-bg-image.webp'],
    },
    other: {
      'product:price:amount': String(lowestPrice),
      'product:price:currency': 'USD',
      'product:availability': 'in stock',
      'product:condition': 'new',
      'product:retailer_item_id': product.slug || '',
    },
  }
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  console.log('--- STARTING SERVER RENDER FOR PRODUCT PAGE ---')
  const { slug } = await params
  console.log(`Resolved slug: ${slug}, Initializing Payload...`)

  const payload = await getPayload({ config: configPromise })
  console.log('Payload initialized, querying product...')

  const { docs } = await payload.find({
    collection: 'products',
    where: {
      slug: {
        equals: slug,
      },
    },
    limit: 1,
    depth: 2, // To fetch categories and media
  })

  if (!docs || docs.length === 0) {
    notFound()
  }

  const rawProduct = docs[0]

  // Map images
  const mappedImages =
    rawProduct.images
      ?.map((img: any) => {
        if (typeof img.image === 'object' && img.image?.url) {
          return img.image.url
        }
        return ''
      })
      .filter(Boolean) || []

  // If no images are uploaded, provide a fallback
  if (mappedImages.length === 0) {
    mappedImages.push('/temp-products/product-image.png')
  }

  // Map categories
  const mappedCategories =
    rawProduct.categories
      ?.map((cat: any) => {
        return typeof cat === 'object' ? cat.name : 'Category'
      })
      .filter(Boolean) || []

  // Map variants
  let mappedVariants = []
  if (rawProduct.hasVariants && rawProduct.variants?.length) {
    mappedVariants = rawProduct.variants.map((v: any, index: number) => ({
      id: v.sku || `v-${index}`,
      sku: v.sku || '',
      title: v.options?.map((o: any) => o.value).join(' ') || `Variant ${index + 1}`,
      price: `$${Number(v.price || 0).toFixed(2)}`,
      salePrice: v.salePrice ? `$${Number(v.salePrice).toFixed(2)}` : undefined,
      inStock: (v.stock || 0) > 0,
      image: typeof v.image === 'object' && v.image?.url ? v.image.url : undefined,
    }))
  } else {
    mappedVariants = [
      {
        id: rawProduct.sku || String(rawProduct.id),
        sku: rawProduct.sku || '',
        title: 'Standard',
        price: `$${Number(rawProduct.price || 0).toFixed(2)}`,
        salePrice: rawProduct.salePrice ? `$${Number(rawProduct.salePrice).toFixed(2)}` : undefined,
        inStock: (rawProduct.stock || 0) > 0,
      },
    ]
  }

  // Map tabs (Pass as strings to avoid Turbopack RSC serialization panics)
  const mappedTabs = []
  if (rawProduct.productDetailsDescription) {
    mappedTabs.push({
      id: 'product-details',
      label: rawProduct.productDetailsTitle || 'Product Details',
      content: rawProduct.productDetailsDescription,
    })
  }
  if (rawProduct.researchFocusDescription) {
    mappedTabs.push({
      id: 'research-focus',
      label: rawProduct.researchFocusTitle || 'Research Focus & Mechanism Overview',
      content: rawProduct.researchFocusDescription,
    })
  }
  if (rawProduct.qualityPurityDescription) {
    mappedTabs.push({
      id: 'quality-purity',
      label: rawProduct.qualityPurityTitle || 'Quality & Purity Standards',
      content: rawProduct.qualityPurityDescription,
    })
  }
  if (rawProduct.complianceNoticeDescription) {
    mappedTabs.push({
      id: 'compliance-notice',
      label: rawProduct.complianceNoticeTitle || 'Compliance Notice',
      content: rawProduct.complianceNoticeDescription,
    })
  }

  if (mappedTabs.length === 0 && rawProduct.description) {
    mappedTabs.push({
      id: 'description',
      label: 'Description',
      content: rawProduct.description,
    })
  }

  // Map FAQs
  const mappedFaqs =
    rawProduct.faqs?.map((faq: any, i: number) => ({
      id: `faq-${i}`,
      question: faq.question,
      answer: faq.answer,
    })) || []

  // Extract COA URL
  let coaFileUrl = undefined
  if (typeof rawProduct.coaFile === 'object' && rawProduct.coaFile?.url) {
    coaFileUrl = rawProduct.coaFile.url
  }

  // Fetch real approved reviews for structured data — never fabricate ratings/reviews
  const { docs: approvedReviews } = await payload.find({
    collection: 'reviews',
    where: {
      and: [{ product: { equals: rawProduct.id } }, { status: { equals: 'approved' } }],
    },
    sort: '-createdAt',
    limit: 20,
    depth: 1,
  })

  const mappedReviews = approvedReviews
    .filter((r: any) => r.comment)
    .map((r: any) => {
      const user = typeof r.user === 'object' ? r.user : null
      const lastInitial = user?.lastName ? `${user.lastName.charAt(0)}.` : ''
      const author = user?.firstName
        ? `${user.firstName} ${lastInitial}`.trim()
        : 'Verified Researcher'
      return {
        author,
        datePublished: new Date(r.createdAt).toISOString().split('T')[0],
        reviewBody: r.comment as string,
        reviewRating: r.rating as number,
      }
    })

  // Map to ProductData interface
  const productData = {
    id: String(rawProduct.id),
    slug: rawProduct.slug,
    name: rawProduct.name,
    subtitle: rawProduct.seoDescription || '',
    category: mappedCategories[0] || 'Product',
    categories: mappedCategories,
    sku: rawProduct.sku,
    weight: rawProduct.weight,
    dimensions: rawProduct.dimensions,
    badges: rawProduct.status === 'active' ? [] : ['DRAFT'],
    description: rawProduct.description || '',
    shortDescription: rawProduct.seoDescription || rawProduct.description?.substring(0, 100) || '',
    averageRating: rawProduct.averageRating || 5.0,
    reviewCount: rawProduct.reviewCount || 0,
    subscriptionEnabled: !!(rawProduct as any).subscriptionEnabled,

    bulkBundles:
      rawProduct.bulkBundles?.map((b: any) => ({
        id: b.id,
        name: b.name,
        quantity: b.quantity,
        discountPercentage: b.discountPercentage,
        price: b.price,
        salePrice: b.salePrice,
        image: typeof b.image === 'object' && b.image?.url ? b.image.url : undefined,
        variantOverrides:
          b.variantOverrides?.map((vo: any) => ({
            variantSku: vo.variantSku,
            price: vo.price,
            salePrice: vo.salePrice,
          })) || [],
      })) || [],
    images: mappedImages,
    variants: mappedVariants,
    coaFile: coaFileUrl,
    tabs: mappedTabs,
    faqs: mappedFaqs,
    reviews: [] as any[],
    relatedProducts: [] as any[],
  }

  // This page is cached and shared by everyone, so its "related products" are always the PUBLIC list:
  // members-only products are never suggested here (they are for logged-in customers only).
  const publicOnly = await publicProductsClause(payload)

  // Fetch related products (same category)
  if (rawProduct.categories && rawProduct.categories.length > 0) {
    const categoryIds = rawProduct.categories
      .map((c: any) => (typeof c === 'object' ? c.id : c))
      .filter(Boolean)

    if (categoryIds.length > 0) {
      const { docs: relatedDocs } = await payload.find({
        collection: 'products',
        where: {
          and: [
            {
              id: {
                not_equals: rawProduct.id,
              },
            },
            {
              categories: {
                in: categoryIds,
              },
            },
            {
              status: {
                equals: 'active',
              },
            },
            ...(publicOnly ? [publicOnly] : []),
          ],
        },
        limit: 4,
        depth: 1, // Only need basic info and main image
      })

      productData.relatedProducts = withoutRestricted(relatedDocs).map((p: any) => {
        let imageUrl = '/temp-products/product-image.png'
        let hoverImageUrl = undefined
        if (
          p.images &&
          p.images.length > 0 &&
          typeof p.images[0].image === 'object' &&
          p.images[0].image?.url
        ) {
          imageUrl = p.images[0].image.url
        }
        if (
          p.images &&
          p.images.length > 1 &&
          typeof p.images[1].image === 'object' &&
          p.images[1].image?.url
        ) {
          hoverImageUrl = p.images[1].image.url
        }

        return {
          id: p.id,
          name: p.name,
          slug: p.slug,
          image: imageUrl,
          hoverImage: hoverImageUrl,
          shortDescription: p.seoDescription || 'High-purity research peptide for laboratory use.',
          category: typeof p.categories?.[0] === 'object' ? p.categories[0].title : '',
          priceRange: `$${p.price?.toFixed(2) || '0.00'}`,
          originalPrice: p.salePrice ? `$${p.salePrice.toFixed(2)}` : undefined,
          isFrom: p.bulkBundles && p.bulkBundles.length > 0,
        }
      })
    }
  }

  // If we couldn't find related products by category, just get the newest ones
  if (productData.relatedProducts.length === 0) {
    const { docs: recentDocs } = await payload.find({
      collection: 'products',
      where: {
        and: [
          { id: { not_equals: rawProduct.id } },
          { status: { equals: 'active' } },
          ...(publicOnly ? [publicOnly] : []),
        ],
      },
      sort: '-createdAt',
      limit: 4,
      depth: 1,
    })

    productData.relatedProducts = withoutRestricted(recentDocs).map((p: any) => {
      let imageUrl = '/temp-products/product-image.png'
      let hoverImageUrl = undefined
      if (
        p.images &&
        p.images.length > 0 &&
        typeof p.images[0].image === 'object' &&
        p.images[0].image?.url
      ) {
        imageUrl = p.images[0].image.url
      }
      if (
        p.images &&
        p.images.length > 1 &&
        typeof p.images[1].image === 'object' &&
        p.images[1].image?.url
      ) {
        hoverImageUrl = p.images[1].image.url
      }

      return {
        id: p.id,
        name: p.name,
        slug: p.slug,
        image: imageUrl,
        hoverImage: hoverImageUrl,
        shortDescription: p.seoDescription || 'High-purity research peptide for laboratory use.',
        category: typeof p.categories?.[0] === 'object' ? p.categories[0].title : '',
        priceRange: `$${p.price?.toFixed(2) || '0.00'}`,
        originalPrice: p.salePrice ? `$${p.salePrice.toFixed(2)}` : undefined,
        isFrom: p.bulkBundles && p.bulkBundles.length > 0,
      }
    })
  }

  console.log('--- FINISHED SERVER RENDER FOR PRODUCT PAGE ---')

  return (
    <div className="flex min-h-screen flex-col">
      <meta property="og:type" content="product" />
      <ProductJsonLd
        name={rawProduct.name}
        slug={rawProduct.slug || slug}
        description={rawProduct.description || ''}
        price={rawProduct.price || 0}
        salePrice={rawProduct.salePrice ?? undefined}
        sku={rawProduct.sku ?? undefined}
        images={mappedImages}
        categories={mappedCategories}
        hasVariants={rawProduct.hasVariants || false}
        variants={mappedVariants}
        averageRating={rawProduct.averageRating || 0}
        reviewCount={rawProduct.reviewCount || 0}
        reviews={mappedReviews}
        faqs={mappedFaqs}
      />
      <main className="mt-20 flex-1">
        <ProductClient
          product={productData as any}
          researchSection={<ProductResearchSection slug={rawProduct.slug} />}
        />
      </main>
    </div>
  )
}
