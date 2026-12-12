\set ON_ERROR_STOP on
BEGIN;

CREATE TEMP TABLE stock_fixture (
    scenario text NOT NULL,
    sku text NOT NULL,
    opening_stock integer NOT NULL CHECK (opening_stock >= 0),
    expected_ordered integer NOT NULL CHECK (expected_ordered >= 0),
    expected_stock integer NOT NULL CHECK (expected_stock >= 0),
    expected_in_cart integer NOT NULL CHECK (expected_in_cart >= 0),
    PRIMARY KEY (scenario, sku),
    CHECK (opening_stock = expected_ordered + expected_stock)
);

CREATE TEMP TABLE cart_fixture (
    scenario text NOT NULL,
    shopper text NOT NULL,
    sku text NOT NULL,
    requested integer NOT NULL CHECK (requested > 0),
    PRIMARY KEY (scenario, shopper, sku),
    FOREIGN KEY (scenario, sku) REFERENCES stock_fixture(scenario, sku)
);

INSERT INTO stock_fixture (
    scenario, sku, opening_stock, expected_ordered, expected_stock, expected_in_cart
) VALUES
    ('mixed availability', 'DEMO-LAMP', 5, 2, 3, 0),
    ('mixed availability', 'DEMO-TRAY', 1, 0, 1, 2),
    ('last unit', 'DEMO-VASE', 1, 1, 0, 1);

INSERT INTO cart_fixture (scenario, shopper, sku, requested) VALUES
    ('mixed availability', 'Shopper A', 'DEMO-LAMP', 2),
    ('mixed availability', 'Shopper A', 'DEMO-TRAY', 2),
    ('last unit', 'Shopper B', 'DEMO-VASE', 1),
    ('last unit', 'Shopper C', 'DEMO-VASE', 1);

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM stock_fixture AS stock
        LEFT JOIN cart_fixture AS cart USING (scenario, sku)
        GROUP BY stock.scenario, stock.sku, stock.expected_ordered, stock.expected_in_cart
        HAVING COALESCE(SUM(cart.requested), 0) <> stock.expected_ordered + stock.expected_in_cart
    ) THEN
        RAISE EXCEPTION 'Fixture order and cart expectations must account for every requested unit';
    END IF;
END
$$;

SELECT
    stock.scenario,
    stock.sku,
    stock.opening_stock,
    SUM(cart.requested) AS requested,
    stock.expected_ordered,
    stock.expected_stock,
    stock.expected_in_cart
FROM stock_fixture AS stock
JOIN cart_fixture AS cart USING (scenario, sku)
GROUP BY stock.scenario, stock.sku
ORDER BY stock.scenario, stock.sku;

ROLLBACK;
