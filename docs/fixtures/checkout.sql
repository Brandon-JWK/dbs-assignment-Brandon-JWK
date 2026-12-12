INSERT INTO member_role (id, name) VALUES (1, 'Fixture shopper');

INSERT INTO member (id, username, email, dob, password, role, gender) VALUES
    (1, 'Shopper A', 'shopper-a@example.invalid', '2000-01-01', 'Fixture only', 1, 'X'),
    (2, 'Shopper B', 'shopper-b@example.invalid', '2000-01-01', 'Fixture only', 1, 'X'),
    (3, 'Shopper C', 'shopper-c@example.invalid', '2000-01-01', 'Fixture only', 1, 'X');

INSERT INTO product (id, name, unit_price, stock_quantity) VALUES
    (1, 'Demo lamp', 20.00, 5),
    (2, 'Demo tray', 12.00, 1),
    (3, 'Demo vase', 15.00, 1);

INSERT INTO cart (id, member_id, updated_at) VALUES
    (1, 1, NOW()), (2, 2, NOW()), (3, 3, NOW());

INSERT INTO cart_item (id, cart_id, product_id, quantity) VALUES
    (1, 1, 1, 2), (2, 1, 2, 2), (3, 2, 3, 1), (4, 3, 3, 1);
