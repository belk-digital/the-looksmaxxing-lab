import { CollectionConfig } from 'payload'
import { productsAccess } from '../access/products'
import { productsBeforeChange, productsAfterChange, productsAfterDelete } from '../hooks/products'

export const Products: CollectionConfig = {
  slug: 'products',
  admin: {
    defaultColumns: ['name', 'price', 'hasVariants', 'status', 'membersOnly'],
    useAsTitle: 'name',
  },
  access: productsAccess,
  hooks: {
    beforeChange: [productsBeforeChange],
    afterChange: [productsAfterChange],
    afterDelete: [productsAfterDelete],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      localized: true,
      required: true,
    },
    {
      name: 'description',
      type: 'textarea',
      localized: true,
    },
    {
      name: 'images',
      type: 'array',
      label: 'Product Images',
      fields: [
        {
          name: 'image',
          type: 'upload',
          relationTo: 'media',
          required: true,
        }
      ],
      admin: {
        description: 'Upload images for the product. The first image is the primary thumbnail.',
      }
    },
    {
      name: 'seoTitle',
      type: 'text',
      localized: true,
    },
    {
      name: 'seoDescription',
      type: 'textarea',
      localized: true,
    },
    {
      name: 'slug',
      type: 'text',
      unique: true,
    },
    {
      name: 'membersOnly',
      type: 'checkbox',
      label: 'Members only',
      defaultValue: false,
      index: false,
      admin: {
        position: 'sidebar',
        description:
          'Only logged-in customers can see, find and buy this product. New products start unticked. Changes apply within about 30 seconds of saving.',
      },
    },
    {
      name: 'sku',
      type: 'text',
      admin: {
        condition: (data) => !data.hasVariants,
      },
    },
    {
      name: 'price',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
    },
    {
      name: 'salePrice',
      type: 'number',
      min: 0,
      admin: {
        description: 'If set, this price will override the regular price.',
      },
    },
    {
      name: 'stock',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
    },
    {
      name: 'weight',
      type: 'number',
      min: 0,
      admin: { description: 'Weight in kg or lbs (depending on global settings)' },
    },
    {
      name: 'dimensions',
      type: 'group',
      fields: [
        { name: 'length', type: 'number', min: 0 },
        { name: 'width', type: 'number', min: 0 },
        { name: 'height', type: 'number', min: 0 },
      ],
      admin: { description: 'Dimensions in cm or inches (depending on global settings)' },
    },
    {
      name: 'categories',
      type: 'relationship',
      relationTo: 'categories',
      hasMany: true,
      admin: { position: 'sidebar' },
    },
    {
      name: 'hasVariants',
      type: 'checkbox',
      defaultValue: false,
    },
    {
      name: 'subscriptionEnabled',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        description: 'Offer "Subscribe & save" (3 / 6 / 12 month plans) on this product. Plans must also be enabled in Subscription Settings.',
      },
    },
    {
      name: 'variants',
      type: 'array',
      fields: [
        {
          name: 'sku',
          type: 'text',
          required: true,
        },
        {
          name: 'image',
          type: 'upload',
          relationTo: 'media',
          admin: {
            description: 'Optional specific image for this variant (e.g., 5mg vial vs 10mg kit)',
          }
        },
        {
          name: 'price',
          type: 'number',
          required: true,
          min: 0,
        },
        {
          name: 'salePrice',
          type: 'number',
          min: 0,
        },
        {
          name: 'stock',
          type: 'number',
          required: true,
          min: 0,
        },
        {
          name: 'options',
          type: 'array',
          fields: [
            { name: 'key', type: 'text' },
            { name: 'value', type: 'text' },
          ],
        },
      ],
      // hide when hasVariants is false – handled in admin UI via custom component if needed
    },

    {
      name: 'bulkBundles',
      type: 'array',
      admin: {
        description: 'Offer multi-kit bulk bundles of THIS product (e.g., 5 Kits, 10 Kits) directly on the product page.',
      },
      fields: [
        { name: 'name', type: 'text', required: true, admin: { description: 'e.g. 5 Kits' } },
        { name: 'quantity', type: 'number', required: true, min: 2, admin: { description: 'Number of items in this bundle' } },
        { name: 'discountPercentage', type: 'number', min: 0, max: 100, admin: { description: 'Percentage discount off the total (e.g. 15 for 15% off). If set, the bundle dynamically multiplies the selected variant price!' } },
        { name: 'price', type: 'number', min: 0, admin: { description: 'Legacy hardcoded price (leave empty if using dynamic discount or overrides)' } },
        { name: 'salePrice', type: 'number', min: 0, admin: { description: 'Legacy hardcoded sale price' } },
        { name: 'image', type: 'upload', relationTo: 'media', admin: { description: 'Optional image for this specific bundle.' } },
        {
          name: 'variantOverrides',
          type: 'array',
          admin: { description: 'Optional: Manually hardcode an exact dollar amount for a specific variant. This bypasses the percentage discount.' },
          fields: [
            { 
              name: 'variantSku', 
              type: 'text', 
              required: true, 
              admin: { 
                description: 'Select the variant this applies to.',
                components: {
                  Field: '@/components/admin/VariantSelect#VariantSelect'
                }
              } 
            },
            { name: 'price', type: 'number', required: true, min: 0 },
            { name: 'salePrice', type: 'number', min: 0 },
          ]
        }
      ],
    },
    {
      name: 'averageRating',
      type: 'number',
      defaultValue: 0,
      admin: { readOnly: true },
    },
    {
      name: 'reviewCount',
      type: 'number',
      defaultValue: 0,
      admin: { readOnly: true },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Product Details',
          fields: [
            { name: 'productDetailsTitle', type: 'text', defaultValue: 'Product Details' },
            { name: 'productDetailsDescription', type: 'textarea' },
          ],
        },
        {
          label: 'Research Focus & Mechanism Overview',
          fields: [
            { name: 'researchFocusTitle', type: 'text', defaultValue: 'Research Focus & Mechanism Overview' },
            { name: 'researchFocusDescription', type: 'textarea' },
          ],
        },
        {
          label: 'Quality & Purity Standards',
          fields: [
            { name: 'qualityPurityTitle', type: 'text', defaultValue: 'Quality & Purity Standards' },
            { name: 'qualityPurityDescription', type: 'textarea' },
          ],
        },
        {
          label: 'Compliance Notice',
          fields: [
            { name: 'complianceNoticeTitle', type: 'text', defaultValue: 'Compliance Notice' },
            { name: 'complianceNoticeDescription', type: 'textarea' },
          ],
        },
      ],
    },
    {
      name: 'coaFile',
      type: 'upload',
      relationTo: 'documents',
      admin: {
        description: 'Upload the Certificate of Analysis (COA) document (PDF/Image)',
      },
    },
    {
      name: 'faqs',
      type: 'array',
      labels: {
        singular: 'FAQ',
        plural: 'FAQs',
      },
      fields: [
        {
          name: 'question',
          type: 'text',
          required: true,
        },
        {
          name: 'answer',
          type: 'textarea',
          required: true,
        },
      ],
      admin: {
        description: 'Add frequently asked questions specifically for this product.',
      },
    },
    {
      name: 'status',
      type: 'select',
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Active', value: 'active' },
        { label: 'Archived', value: 'archived' },
      ],
      defaultValue: 'draft',
    },
    {
      name: 'isVisible',
      type: 'checkbox',
      defaultValue: true,
    },
    {
      name: 'isBestSeller',
      type: 'checkbox',
      label: 'Show in Best Sellers Section (Homepage)',
      defaultValue: false,
      admin: {
        position: 'sidebar',
      },
    },
  ],
}
