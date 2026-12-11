<?php
/**
 * Plugin Name: HVYT Category Default Sort
 * Description: Recommended category order: each page of 12 is 60% products sold in the last 100 days and 40% newest products. Out of stock goes last. Cached for 30 days.
 */

if (!defined('ABSPATH')) {
    exit;
}

const HVYT_CAT_SORT_CACHE_TTL = MONTH_IN_SECONDS;
const HVYT_CAT_SORT_PAGE_SIZE = 12;
const HVYT_CAT_SORT_SALES_DAYS = 100;

add_action('rest_api_init', function () {
    register_rest_route('custom/v1', '/category-default-products', [
        'methods' => 'GET',
        'callback' => 'hvyt_cat_sort_rest',
        'permission_callback' => '__return_true',
        'args' => [
            'category' => [
                'required' => true,
                'type' => 'integer',
                'sanitize_callback' => 'absint',
            ],
            'page' => [
                'required' => false,
                'type' => 'integer',
                'default' => 1,
                'sanitize_callback' => 'absint',
            ],
            'per_page' => [
                'required' => false,
                'type' => 'integer',
                'default' => HVYT_CAT_SORT_PAGE_SIZE,
                'sanitize_callback' => 'absint',
            ],
            'lang' => [
                'required' => false,
                'type' => 'string',
                'sanitize_callback' => 'sanitize_key',
            ],
        ],
    ]);
});

function hvyt_cat_sort_rest(WP_REST_Request $request) {
    $category_id = (int) $request->get_param('category');
    if ($category_id <= 0) {
        return new WP_REST_Response(['error' => 'Valid category parameter is required'], 400);
    }

    $page = max(1, (int) $request->get_param('page'));
    $per_page = (int) $request->get_param('per_page');
    if ($per_page <= 0) {
        $per_page = HVYT_CAT_SORT_PAGE_SIZE;
    }
    $per_page = min(100, $per_page);

    $lang = (string) $request->get_param('lang');
    if ($lang !== 'pl' && $lang !== 'en') {
        $lang = '';
    }

    $order = hvyt_cat_sort_cached_order($category_id, $lang);
    $ids = $order['ids'];
    $total = count($ids);
    $offset = ($page - 1) * $per_page;
    $page_ids = $offset >= $total ? [] : array_slice($ids, $offset, $per_page);

    return new WP_REST_Response([
        'product_ids' => array_values($page_ids),
        'total' => $total,
        'total_pages' => $per_page > 0 ? (int) ceil($total / $per_page) : 0,
        'sales_basis' => $order['sales_basis'],
    ], 200);
}

/**
 * Cached full order for one category and language.
 * The stored sequence is already interleaved and lightly shuffled.
 *
 * @return array{ids: int[], sales_basis: string}
 */
function hvyt_cat_sort_cached_order(int $category_id, string $lang): array {
    $cache_key = 'hvyt_cat_default_v5_' . ($lang !== '' ? $lang : 'default') . '_' . $category_id;
    $cached = get_transient($cache_key);
    if (is_array($cached) && isset($cached['ids']) && is_array($cached['ids'])) {
        return [
            'ids' => array_map('intval', $cached['ids']),
            'sales_basis' => (string) ($cached['sales_basis'] ?? 'date'),
        ];
    }

    $built = hvyt_cat_sort_build_order($category_id, $lang);
    set_transient($cache_key, [
        'ids' => $built['ids'],
        'sales_basis' => $built['sales_basis'],
        'built_at' => time(),
    ], HVYT_CAT_SORT_CACHE_TTL);

    return $built;
}

/**
 * @return array{ids: int[], sales_basis: string}
 */
function hvyt_cat_sort_build_order(int $category_id, string $lang): array {
    $product_ids = hvyt_cat_sort_category_product_ids($category_id, $lang);
    if (!$product_ids) {
        return ['ids' => [], 'sales_basis' => 'date'];
    }

    $default_lang = apply_filters('wpml_default_language', null);
    if (!is_string($default_lang) || $default_lang === '') {
        $default_lang = 'pl';
    }

    $original_of = [];
    $score_ids = [];
    foreach ($product_ids as $product_id) {
        $original = (int) apply_filters('wpml_object_id', $product_id, 'product', true, $default_lang);
        if ($original <= 0) {
            $original = $product_id;
        }
        $original_of[$product_id] = $original;
        $score_ids[] = $product_id;
        $score_ids[] = $original;
    }

    $meta = hvyt_cat_sort_product_meta(array_values(array_unique($score_ids)));
    $recent_sales = hvyt_cat_sort_recent_sales(array_values(array_unique($score_ids)));
    $sales_basis = is_array($recent_sales) ? 'last_100_days' : 'date';

    $in_stock = [];
    $out_of_stock = [];
    foreach ($product_ids as $product_id) {
        $original = $original_of[$product_id];
        $row = $meta[$product_id] ?? ['date' => '0000-00-00 00:00:00', 'stock' => 'instock'];
        $recent = 0.0;
        if ($sales_basis === 'last_100_days') {
            $recent = max(
                (float) ($recent_sales[$product_id] ?? 0),
                (float) ($recent_sales[$original] ?? 0)
            );
        }

        $item = [
            'id' => $product_id,
            'recent' => $recent,
            'date' => (string) $row['date'],
        ];
        if (($row['stock'] ?? 'instock') === 'outofstock') {
            $out_of_stock[] = $item;
        } else {
            $in_stock[] = $item;
        }
    }

    $seed = random_int(1, 2147483646);
    $ordered = array_merge(
        hvyt_cat_sort_shuffle_pages(hvyt_cat_sort_compose($in_stock, $sales_basis === 'last_100_days'), $seed),
        hvyt_cat_sort_shuffle_pages(hvyt_cat_sort_ids_by_date($out_of_stock), $seed + 7919)
    );

    return [
        'ids' => $ordered,
        'sales_basis' => $sales_basis,
    ];
}

function hvyt_cat_sort_category_product_ids(int $category_id, string $lang): array {
    $switched = false;
    if ($lang === 'pl' || $lang === 'en') {
        do_action('wpml_switch_language', $lang);
        $switched = true;
    }

    $tax_query = [
        [
            'taxonomy' => 'product_cat',
            'field' => 'term_id',
            'terms' => [$category_id],
            'include_children' => true,
        ],
    ];
    if (function_exists('wc_get_product_visibility_term_ids')) {
        $visibility = wc_get_product_visibility_term_ids();
        if (!empty($visibility['exclude-from-catalog'])) {
            $tax_query[] = [
                'taxonomy' => 'product_visibility',
                'field' => 'term_taxonomy_id',
                'terms' => [(int) $visibility['exclude-from-catalog']],
                'operator' => 'NOT IN',
            ];
        }
    }

    $query_args = [
        'post_type' => 'product',
        'post_status' => 'publish',
        'posts_per_page' => -1,
        'fields' => 'ids',
        'no_found_rows' => true,
        'suppress_filters' => false,
        'tax_query' => $tax_query,
    ];
    if ($lang === 'pl' || $lang === 'en') {
        $query_args['lang'] = $lang;
    }

    $query = new WP_Query($query_args);

    if ($switched) {
        do_action('wpml_switch_language', null);
    }

    return array_values(array_unique(array_map('intval', $query->posts)));
}

/**
 * @param int[] $product_ids
 * @return array<int, array{date: string, stock: string}>
 */
function hvyt_cat_sort_product_meta(array $product_ids): array {
    global $wpdb;

    $rows = [];
    foreach (array_chunk($product_ids, 200) as $chunk) {
        if (!$chunk) {
            continue;
        }
        $placeholders = implode(',', array_fill(0, count($chunk), '%d'));
        $posts = $wpdb->get_results($wpdb->prepare(
            "SELECT ID, post_date FROM {$wpdb->posts} WHERE ID IN ($placeholders)",
            $chunk
        ));
        foreach ($posts as $post) {
            $rows[(int) $post->ID] = [
                'date' => (string) $post->post_date,
                'stock' => 'instock',
            ];
        }

        $meta_rows = $wpdb->get_results($wpdb->prepare(
            "SELECT post_id, meta_value
             FROM {$wpdb->postmeta}
             WHERE post_id IN ($placeholders)
               AND meta_key = '_stock_status'",
            $chunk
        ));
        foreach ($meta_rows as $meta) {
            $id = (int) $meta->post_id;
            if (!isset($rows[$id]) || $meta->meta_value === '') {
                continue;
            }
            $rows[$id]['stock'] = (string) $meta->meta_value;
        }
    }

    return $rows;
}

/**
 * Units sold in the last 100 days, keyed by product id.
 * Null means the sales history could not be read and the caller orders by date added.
 *
 * @param int[] $product_ids
 * @return array<int, float>|null
 */
function hvyt_cat_sort_recent_sales(array $product_ids): ?array {
    $product_ids = array_values(array_unique(array_filter(array_map('intval', $product_ids))));
    if (!$product_ids) {
        return [];
    }

    global $wpdb;
    $since = gmdate('Y-m-d H:i:s', time() - (HVYT_CAT_SORT_SALES_DAYS * DAY_IN_SECONDS));
    $lookup = $wpdb->prefix . 'wc_order_product_lookup';
    $stats = $wpdb->prefix . 'wc_order_stats';

    if (hvyt_cat_sort_table_exists($lookup) && hvyt_cat_sort_table_exists($stats)) {
        $has_rows = $wpdb->get_var("SELECT order_id FROM {$lookup} LIMIT 1");
        if ($has_rows) {
            $map = hvyt_cat_sort_sales_from_lookup($lookup, $stats, $product_ids, $since);
            if (is_array($map)) {
                return $map;
            }
        }
    }

    $items = $wpdb->prefix . 'woocommerce_order_items';
    $itemmeta = $wpdb->prefix . 'woocommerce_order_itemmeta';
    $orders = $wpdb->prefix . 'wc_orders';
    $use_hpos = class_exists('\Automattic\WooCommerce\Utilities\OrderUtil')
        && \Automattic\WooCommerce\Utilities\OrderUtil::custom_orders_table_usage_is_enabled()
        && hvyt_cat_sort_table_exists($orders);

    if ($use_hpos && hvyt_cat_sort_table_exists($items) && hvyt_cat_sort_table_exists($itemmeta)) {
        $map = hvyt_cat_sort_sales_from_hpos($orders, $items, $itemmeta, $product_ids, $since);
        if (is_array($map)) {
            return $map;
        }
    }

    if (hvyt_cat_sort_table_exists($items) && hvyt_cat_sort_table_exists($itemmeta)) {
        $map = hvyt_cat_sort_sales_from_shop_orders($items, $itemmeta, $product_ids, $since);
        if (is_array($map)) {
            return $map;
        }
    }

    return null;
}

function hvyt_cat_sort_table_exists(string $table): bool {
    global $wpdb;
    $found = $wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s', $wpdb->esc_like($table)));
    return $found === $table;
}

/**
 * @param int[] $product_ids
 * @return array<int, float>|null
 */
function hvyt_cat_sort_sales_from_lookup(string $lookup, string $stats, array $product_ids, string $since): ?array {
    global $wpdb;

    return hvyt_cat_sort_chunked_map($product_ids, function (array $chunk) use ($wpdb, $lookup, $stats, $since) {
        $placeholders = implode(',', array_fill(0, count($chunk), '%d'));
        $sql = $wpdb->prepare(
            "SELECT l.product_id AS product_id, SUM(l.product_qty) AS qty
             FROM {$lookup} l
             INNER JOIN {$stats} s ON s.order_id = l.order_id
             WHERE l.date_created >= %s
               AND s.status IN ('wc-completed', 'wc-processing')
               AND l.product_id IN ($placeholders)
             GROUP BY l.product_id",
            array_merge([$since], $chunk)
        );
        return hvyt_cat_sort_qty_rows($sql);
    });
}

/**
 * @param int[] $product_ids
 * @return array<int, float>|null
 */
function hvyt_cat_sort_sales_from_hpos(string $orders, string $items, string $itemmeta, array $product_ids, string $since): ?array {
    global $wpdb;

    return hvyt_cat_sort_chunked_map($product_ids, function (array $chunk) use ($wpdb, $orders, $items, $itemmeta, $since) {
        $placeholders = implode(',', array_fill(0, count($chunk), '%d'));
        $sql = $wpdb->prepare(
            "SELECT CAST(pid.meta_value AS UNSIGNED) AS product_id, SUM(CAST(qty.meta_value AS DECIMAL(12,2))) AS qty
             FROM {$items} oi
             INNER JOIN {$itemmeta} pid
                ON pid.order_item_id = oi.order_item_id AND pid.meta_key = '_product_id'
             INNER JOIN {$itemmeta} qty
                ON qty.order_item_id = oi.order_item_id AND qty.meta_key = '_qty'
             INNER JOIN {$orders} o ON o.id = oi.order_id
             WHERE oi.order_item_type = 'line_item'
               AND o.status IN ('wc-completed', 'wc-processing')
               AND o.date_created_gmt >= %s
               AND CAST(pid.meta_value AS UNSIGNED) IN ($placeholders)
             GROUP BY CAST(pid.meta_value AS UNSIGNED)",
            array_merge([$since], $chunk)
        );
        return hvyt_cat_sort_qty_rows($sql);
    });
}

/**
 * @param int[] $product_ids
 * @return array<int, float>|null
 */
function hvyt_cat_sort_sales_from_shop_orders(string $items, string $itemmeta, array $product_ids, string $since): ?array {
    global $wpdb;

    return hvyt_cat_sort_chunked_map($product_ids, function (array $chunk) use ($wpdb, $items, $itemmeta, $since) {
        $placeholders = implode(',', array_fill(0, count($chunk), '%d'));
        $sql = $wpdb->prepare(
            "SELECT CAST(pid.meta_value AS UNSIGNED) AS product_id, SUM(CAST(qty.meta_value AS DECIMAL(12,2))) AS qty
             FROM {$items} oi
             INNER JOIN {$itemmeta} pid
                ON pid.order_item_id = oi.order_item_id AND pid.meta_key = '_product_id'
             INNER JOIN {$itemmeta} qty
                ON qty.order_item_id = oi.order_item_id AND qty.meta_key = '_qty'
             INNER JOIN {$wpdb->posts} p ON p.ID = oi.order_id
             WHERE oi.order_item_type = 'line_item'
               AND p.post_type = 'shop_order'
               AND p.post_status IN ('wc-completed', 'wc-processing')
               AND p.post_date_gmt >= %s
               AND CAST(pid.meta_value AS UNSIGNED) IN ($placeholders)
             GROUP BY CAST(pid.meta_value AS UNSIGNED)",
            array_merge([$since], $chunk)
        );
        return hvyt_cat_sort_qty_rows($sql);
    });
}

/**
 * @return array<int, float>|null
 */
function hvyt_cat_sort_qty_rows(string $sql): ?array {
    global $wpdb;

    $wpdb->last_error = '';
    $suppressed = $wpdb->suppress_errors(true);
    $rows = $wpdb->get_results($sql);
    $error = $wpdb->last_error;
    $wpdb->suppress_errors($suppressed);

    if ($error) {
        return null;
    }

    $map = [];
    foreach ($rows as $row) {
        $map[(int) $row->product_id] = (float) $row->qty;
    }
    return $map;
}

/**
 * @param int[] $product_ids
 * @param callable(int[]): (?array) $query
 * @return array<int, float>|null
 */
function hvyt_cat_sort_chunked_map(array $product_ids, callable $query): ?array {
    $merged = [];
    foreach (array_chunk($product_ids, 150) as $chunk) {
        $part = $query($chunk);
        if (!is_array($part)) {
            return null;
        }
        foreach ($part as $product_id => $qty) {
            $merged[(int) $product_id] = (float) $qty;
        }
    }
    return $merged;
}

/**
 * In-stock order built page by page.
 * Each page of 12 takes 7 bestsellers (60%) and 5 newest products (40%).
 * Bestsellers are products sold in the last 100 days, most sold first.
 * Newest products are the most recently added products, including ones that also sold.
 * A product already placed on the page is not picked again.
 * When one pool runs out, the remaining seats on the page come from the other pool.
 *
 * Without a 100-day sales history the whole in-stock list is ordered by date added.
 *
 * @param array<int, array{id: int, recent: float, date: string}> $items
 * @return int[]
 */
function hvyt_cat_sort_compose(array $items, bool $use_recent_sales): array {
    if (!$items) {
        return [];
    }
    if (!$use_recent_sales) {
        return hvyt_cat_sort_ids_by_date($items);
    }

    $bestsellers = array_values(array_filter($items, function (array $item): bool {
        return $item['recent'] > 0;
    }));
    usort($bestsellers, function (array $a, array $b): int {
        if ($a['recent'] !== $b['recent']) {
            return $a['recent'] < $b['recent'] ? 1 : -1;
        }
        if ($a['date'] !== $b['date']) {
            return strcmp($b['date'], $a['date']);
        }
        return $a['id'] <=> $b['id'];
    });

    $newest = $items;
    usort($newest, function (array $a, array $b): int {
        if ($a['date'] !== $b['date']) {
            return strcmp($b['date'], $a['date']);
        }
        return $b['id'] <=> $a['id'];
    });

    $sales_per_page = (int) round(HVYT_CAT_SORT_PAGE_SIZE * 60 / 100);
    $newest_per_page = HVYT_CAT_SORT_PAGE_SIZE - $sales_per_page;
    $used = [];
    $ordered = [];

    while (count($used) < count($items)) {
        $page_newest = hvyt_cat_sort_take_unused($newest, $newest_per_page, $used);
        $page_sales = hvyt_cat_sort_take_unused($bestsellers, $sales_per_page, $used);
        $short = HVYT_CAT_SORT_PAGE_SIZE - count($page_sales) - count($page_newest);
        if ($short > 0) {
            $page_sales = array_merge($page_sales, hvyt_cat_sort_take_unused($bestsellers, $short, $used));
            $short = HVYT_CAT_SORT_PAGE_SIZE - count($page_sales) - count($page_newest);
        }
        if ($short > 0) {
            $page_newest = array_merge($page_newest, hvyt_cat_sort_take_unused($newest, $short, $used));
        }
        if (!$page_sales && !$page_newest) {
            break;
        }
        $ordered = array_merge($ordered, hvyt_cat_sort_interleave_ids($page_sales, $page_newest));
    }

    return $ordered;
}

/**
 * Next products from a ranked list that are not on the page yet.
 *
 * @param array<int, array{id: int}> $ranked
 * @param array<int, bool> $used
 * @return array<int, array{id: int}>
 */
function hvyt_cat_sort_take_unused(array $ranked, int $limit, array &$used): array {
    if ($limit <= 0) {
        return [];
    }

    $picked = [];
    foreach ($ranked as $item) {
        $id = (int) $item['id'];
        if (isset($used[$id])) {
            continue;
        }
        $used[$id] = true;
        $picked[] = $item;
        if (count($picked) >= $limit) {
            break;
        }
    }

    return $picked;
}

/**
 * Mix the recommended queues as bestseller, newest, bestseller, newest, bestseller.
 *
 * @param array<int, array{id: int}> $bestsellers
 * @param array<int, array{id: int}> $newest
 * @return int[]
 */
function hvyt_cat_sort_interleave_ids(array $bestsellers, array $newest): array {
    $sales_ids = array_map(function (array $item): int {
        return (int) $item['id'];
    }, $bestsellers);
    $newest_ids = array_map(function (array $item): int {
        return (int) $item['id'];
    }, $newest);

    $pattern = ['sales', 'new', 'sales', 'new', 'sales'];
    $sales_index = 0;
    $newest_index = 0;
    $used = [];
    $result = [];
    $limit = count($sales_ids) + count($newest_ids);

    while (count($result) < $limit) {
        $prefer_sales = $pattern[count($result) % 5] === 'sales';
        $id = $prefer_sales
            ? hvyt_cat_sort_pull($sales_ids, $sales_index, $used)
            : hvyt_cat_sort_pull($newest_ids, $newest_index, $used);
        if ($id === null) {
            $id = $prefer_sales
                ? hvyt_cat_sort_pull($newest_ids, $newest_index, $used)
                : hvyt_cat_sort_pull($sales_ids, $sales_index, $used);
        }
        if ($id === null) {
            break;
        }
        $result[] = $id;
    }

    return $result;
}

/**
 * Newest date added first. Same date keeps the higher product id first.
 *
 * @param array<int, array{id: int, date: string}> $items
 * @return int[]
 */
function hvyt_cat_sort_ids_by_date(array $items): array {
    usort($items, function (array $a, array $b): int {
        if ($a['date'] !== $b['date']) {
            return strcmp($b['date'], $a['date']);
        }
        return $b['id'] <=> $a['id'];
    });

    return array_map(function (array $item): int {
        return (int) $item['id'];
    }, $items);
}

/**
 * @param int[] $queue
 * @param array<int, bool> $used
 */
function hvyt_cat_sort_pull(array $queue, int &$index, array &$used): ?int {
    $count = count($queue);
    while ($index < $count) {
        $id = (int) $queue[$index];
        $index++;
        if (!isset($used[$id])) {
            $used[$id] = true;
            return $id;
        }
    }
    return null;
}

/**
 * Shuffle inside each storefront page, in windows of three, so neighbouring positions trade places
 * without exposing the exact sales rank and without moving a product onto another page.
 *
 * @param int[] $ids
 * @return int[]
 */
function hvyt_cat_sort_shuffle_pages(array $ids, int $seed): array {
    if (count($ids) < 2) {
        return $ids;
    }

    $shuffled = [];
    $blocks = array_chunk($ids, HVYT_CAT_SORT_PAGE_SIZE);
    foreach ($blocks as $block_index => $block) {
        $windows = array_chunk($block, 3);
        foreach ($windows as $window_index => $window) {
            $shuffled = array_merge(
                $shuffled,
                hvyt_cat_sort_shuffle_window($window, $seed + ($block_index * 1009) + $window_index)
            );
        }
    }
    return $shuffled;
}

/**
 * @param int[] $window
 * @return int[]
 */
function hvyt_cat_sort_shuffle_window(array $window, int $seed): array {
    $count = count($window);
    if ($count < 2) {
        return $window;
    }

    $state = $seed & 0x7fffffff;
    if ($state === 0) {
        $state = 1;
    }
    for ($i = $count - 1; $i > 0; $i--) {
        $state = (1103515245 * $state + 12345) & 0x7fffffff;
        $j = $state % ($i + 1);
        $tmp = $window[$i];
        $window[$i] = $window[$j];
        $window[$j] = $tmp;
    }
    return $window;
}
