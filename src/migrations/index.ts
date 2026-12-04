import * as migration_20260523_124715_add_media_collection from './20260523_124715_add_media_collection';
import * as migration_20260523_193000_add_products_collection from './20260523_193000_add_products_collection';
import * as migration_20260523_200000_add_carts_collection from './20260523_200000_add_carts_collection';
import * as migration_20260523_210000_add_wishlists_collection from './20260523_210000_add_wishlists_collection';
import * as migration_20260524_000000_add_coupons_collection from './20260524_000000_add_coupons_collection';
import * as migration_20260524_010000_add_orders_collection from './20260524_010000_add_orders_collection';
import * as migration_20260524_020000_add_reviews_collection from './20260524_020000_add_reviews_collection';
import * as migration_20260524_030000_add_shippingzones_collection from './20260524_030000_add_shippingzones_collection';
import * as migration_20260524_040000_add_blogposts_collection from './20260524_040000_add_blogposts_collection';
import * as migration_20260524_050000_add_pages_collection from './20260524_050000_add_pages_collection';
import * as migration_20260524_060000_add_contactmessages_collection from './20260524_060000_add_contactmessages_collection';
import * as migration_20260524_070000_add_emaillogs_collection from './20260524_070000_add_emaillogs_collection';
import * as migration_20260524_203510_seed_updates from './20260524_203510_seed_updates';
import * as migration_20260603_202126_add_product_fields from './20260603_202126_add_product_fields';
import * as migration_20260628_000000_add_is_finalized_to_orders from './20260628_000000_add_is_finalized_to_orders';
import * as migration_20260628_010000_add_order_counters_table from './20260628_010000_add_order_counters_table';
import * as migration_20260913_000000_add_authnet_bridge_payment_method from './20260913_000000_add_authnet_bridge_payment_method';
import * as migration_20260913_010000_add_payment_methods_settings from './20260913_010000_add_payment_methods_settings';
import * as migration_20261020_000000_add_subscriptions from './20261020_000000_add_subscriptions';
import * as migration_20261021_000000_add_subscription_coupons from './20261021_000000_add_subscription_coupons';
import * as migration_20261120_000000_add_member_discount_to_orders from './20261120_000000_add_member_discount_to_orders';
import * as migration_20261123_120000_add_order_shipstation_fields from './20261123_120000_add_order_shipstation_fields';
import * as migration_20261205_000000_add_product_members_only from './20261205_000000_add_product_members_only';
import * as migration_20261205_120000_add_order_tracking_email_fields from './20261205_120000_add_order_tracking_email_fields';

export const migrations = [
  {
    up: migration_20260523_124715_add_media_collection.up,
    down: migration_20260523_124715_add_media_collection.down,
    name: '20260523_124715_add_media_collection',
  },
  {
    up: migration_20260523_193000_add_products_collection.up,
    down: migration_20260523_193000_add_products_collection.down,
    name: '20260523_193000_add_products_collection',
  },
  {
    up: migration_20260523_200000_add_carts_collection.up,
    down: migration_20260523_200000_add_carts_collection.down,
    name: '20260523_200000_add_carts_collection',
  },
  {
    up: migration_20260523_210000_add_wishlists_collection.up,
    down: migration_20260523_210000_add_wishlists_collection.down,
    name: '20260523_210000_add_wishlists_collection',
  },
  {
    up: migration_20260524_000000_add_coupons_collection.up,
    down: migration_20260524_000000_add_coupons_collection.down,
    name: '20260524_000000_add_coupons_collection',
  },
  {
    up: migration_20260524_010000_add_orders_collection.up,
    down: migration_20260524_010000_add_orders_collection.down,
    name: '20260524_010000_add_orders_collection',
  },
  {
    up: migration_20260524_020000_add_reviews_collection.up,
    down: migration_20260524_020000_add_reviews_collection.down,
    name: '20260524_020000_add_reviews_collection',
  },
  {
    up: migration_20260524_030000_add_shippingzones_collection.up,
    down: migration_20260524_030000_add_shippingzones_collection.down,
    name: '20260524_030000_add_shippingzones_collection',
  },
  {
    up: migration_20260524_040000_add_blogposts_collection.up,
    down: migration_20260524_040000_add_blogposts_collection.down,
    name: '20260524_040000_add_blogposts_collection',
  },
  {
    up: migration_20260524_050000_add_pages_collection.up,
    down: migration_20260524_050000_add_pages_collection.down,
    name: '20260524_050000_add_pages_collection',
  },
  {
    up: migration_20260524_060000_add_contactmessages_collection.up,
    down: migration_20260524_060000_add_contactmessages_collection.down,
    name: '20260524_060000_add_contactmessages_collection',
  },
  {
    up: migration_20260524_070000_add_emaillogs_collection.up,
    down: migration_20260524_070000_add_emaillogs_collection.down,
    name: '20260524_070000_add_emaillogs_collection',
  },
  {
    up: migration_20260524_203510_seed_updates.up,
    down: migration_20260524_203510_seed_updates.down,
    name: '20260524_203510_seed_updates',
  },
  {
    up: migration_20260603_202126_add_product_fields.up,
    down: migration_20260603_202126_add_product_fields.down,
    name: '20260603_202126_add_product_fields'
  },
  {
    up: migration_20260628_000000_add_is_finalized_to_orders.up,
    down: migration_20260628_000000_add_is_finalized_to_orders.down,
    name: '20260628_000000_add_is_finalized_to_orders'
  },
  {
    up: migration_20260628_010000_add_order_counters_table.up,
    down: migration_20260628_010000_add_order_counters_table.down,
    name: '20260628_010000_add_order_counters_table'
  },
  {
    up: migration_20260913_000000_add_authnet_bridge_payment_method.up,
    down: migration_20260913_000000_add_authnet_bridge_payment_method.down,
    name: '20260913_000000_add_authnet_bridge_payment_method'
  },
  {
    up: migration_20260913_010000_add_payment_methods_settings.up,
    down: migration_20260913_010000_add_payment_methods_settings.down,
    name: '20260913_010000_add_payment_methods_settings'
  },
  {
    up: migration_20261020_000000_add_subscriptions.up,
    down: migration_20261020_000000_add_subscriptions.down,
    name: '20261020_000000_add_subscriptions',
  },
  {
    up: migration_20261021_000000_add_subscription_coupons.up,
    down: migration_20261021_000000_add_subscription_coupons.down,
    name: '20261021_000000_add_subscription_coupons',
  },
  {
    up: migration_20261120_000000_add_member_discount_to_orders.up,
    down: migration_20261120_000000_add_member_discount_to_orders.down,
    name: '20261120_000000_add_member_discount_to_orders',
  },
  {
    up: migration_20261123_120000_add_order_shipstation_fields.up,
    down: migration_20261123_120000_add_order_shipstation_fields.down,
    name: '20261123_120000_add_order_shipstation_fields',
  },
  {
    up: migration_20261205_000000_add_product_members_only.up,
    down: migration_20261205_000000_add_product_members_only.down,
    name: '20261205_000000_add_product_members_only',
  },
  {
    up: migration_20261205_120000_add_order_tracking_email_fields.up,
    down: migration_20261205_120000_add_order_tracking_email_fields.down,
    name: '20261205_120000_add_order_tracking_email_fields',
  },
];
