const prisma = require('./prismaClient');

module.exports.calculateDiscount = function calculateDiscount(cartId) {
    return prisma.cart_item.findMany({
        where: { cart_id: cartId },
        include: { product: true }
    }).then(function (items) {
        if (items.length === 0) {
            return { discount: 0, totalPrice: 0, finalPrice: 0 };
        }

        let discount = 0;
        let totalPrice = 0;

        for (const item of items) {
            const price = parseFloat(item.product.unit_price);
            totalPrice += price * item.quantity;

            // Example discount: Buy 3+ of same product → 10% off
            if (item.quantity >= 3) {
                discount += (price * item.quantity) * 0.10;
            }
        }

        // Extra discount: Spend $100 → extra 5%
        if (totalPrice >= 100) {
            discount += totalPrice * 0.05;
        }

        return { discount, totalPrice, finalPrice: totalPrice - discount };
    });
};
