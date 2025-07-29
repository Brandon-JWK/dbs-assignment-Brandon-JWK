const { query } = require('../database');
const { EMPTY_RESULT_ERROR, SQL_ERROR_CODE, UNIQUE_VIOLATION_ERROR } = require('../errors');
const prisma = require('./prismaClient');

// Retrieve all cart items by cart_id
module.exports.retrieveAll = function retrieveAll(cartId) {
    return prisma.cart_item.findMany({
        where: { cart_id: cartId },
        include: { product: true }
    }).then(function (result) {
        if (result.length === 0) {
            throw new EMPTY_RESULT_ERROR(`Cart ${cartId} is empty!`);
        }
        return result;
    });
};

// Retrieve single cart item by ID
module.exports.retrieveById = function retrieveById(id) {
    return prisma.cart_item.findUnique({
        where: { id: id },
        include: { product: true }
    }).then(function (result) {
        if (!result) {
            throw new EMPTY_RESULT_ERROR(`Cart item ${id} not found!`);
        }
        return result;
    });
};

// Add new item to cart
module.exports.create = function create(cartId, productId, quantity) {
    return prisma.cart_item.create({
        data: {
            cart_id: cartId,
            product_id: productId,
            quantity: quantity
        }
    });
};

// Update cart item quantity
module.exports.update = function update(id, quantity) {
    return prisma.cart_item.update({
        where: { id: id },
        data: { quantity: quantity }
    });
};

// Delete cart item
module.exports.delete = function deleteItem(id) {
    return prisma.cart_item.delete({
        where: { id: id }
    });
};

// Get cart summary
module.exports.getSummary = function getSummary(cartId) {
    return prisma.cart_item.findMany({
        where: { cart_id: cartId },
        include: { product: true }
    }).then(function (items) {
        if (items.length === 0) {
            throw new EMPTY_RESULT_ERROR(`Cart ${cartId} has no items to summarize!`);
        }

        let totalQuantity = 0;
        let totalPrice = 0;

        items.forEach(item => {
            totalQuantity += item.quantity;
            totalPrice += item.quantity * parseFloat(item.product.unit_price);
        });

        return {
            totalItems: items.length,
            totalQuantity,
            totalPrice
        };
    });
};