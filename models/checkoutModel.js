const prisma = require('../prisma/prismaClient');
const { EMPTY_RESULT_ERROR } = require('../errors');

// Get checkout summary with discounts and shipping
module.exports.getCheckoutSummary = async function (memberId) {
    if (!Number.isInteger(memberId) || memberId <= 0) {
        throw new Error("Invalid memberId");
    }

    try {
        // 1. Fetch cart items for member
        const cart = await prisma.cart.findUnique({
            where: { memberId },
            include: {
                cartItems: {
                    include: { product: true }
                }
            }
        });

        if (!cart || cart.cartItems.length === 0) {
            throw new EMPTY_RESULT_ERROR(`Cart is empty for member ${memberId}`);
        }

        const cartItems = cart.cartItems;

        // 2. Calculate subtotal
        const subtotal = cartItems.reduce(
            (sum, item) => sum + item.quantity * parseFloat(item.product.unitPrice),
            0
        );

        // 3. Fetch active discounts
        const now = new Date();
        const discounts = await prisma.discount.findMany({
            where: {
                startDate: { lte: now },
                endDate: { gte: now },
            },
            include: { 
                product_discounts: {
                    include: { product: true }
                }, 
            }
        });

        let productDiscountTotal = 0;
        const appliedDiscounts = [];

        // 4. Apply quantity-based discounts per product
        for (const item of cartItems) {
            const itemTotal = item.quantity * parseFloat(item.product.unitPrice);

            // Gather all product-level discounts that map to this product
            const applicableDiscounts = discounts.filter(d =>
                d.type === 'PRODUCT' &&
                d.minQuantity &&
                item.quantity >= d.minQuantity &&
                d.product_discounts.some(pd => {
                    // prefer the scalar from the join; fallback to included product.id
                    const pdProductId = pd.product_id ?? pd.product?.id;
                    return pdProductId === item.product.id;
                })

            );

            if (applicableDiscounts.length > 0) {
                const bestDiscount = applicableDiscounts.reduce((a, b) =>
                    a.discountValue > b.discountValue ? a : b
                );
                const dv = Number(bestDiscount.discountValue);
                productDiscountTotal += itemTotal * dv;
                appliedDiscounts.push(
                    `Buy ${bestDiscount.minQuantity} Get ${(dv * 100).toFixed(0)}% Off on ${item.product.name}`
                );
            }
        }

        // 5. Apply cart value-based discounts
        const cartValueDiscounts = discounts.filter(d =>
            d.type === 'PRODUCT' &&
            d.minAmount &&
            subtotal >= d.minAmount &&
            !d.minQuantity
        );

        if (cartValueDiscounts.length > 0) {
            const bestCartDiscount = cartValueDiscounts.reduce((a, b) =>
                a.discountValue > b.discountValue ? a : b
            );
            const dv = Number(bestCartDiscount.discountValue);
            productDiscountTotal += subtotal * dv;
            appliedDiscounts.push(
                `Spend $${bestCartDiscount.minAmount} Get ${(dv * 100).toFixed(0)}% Off Entire Cart`
            );
        }

        // 6. Shipping cost & discount
        let shippingCost = 10; // Default shipping cost
        const shippingDiscounts = discounts.filter(d =>
            d.type === 'SHIPPING' &&
            d.minAmount &&
            subtotal >= d.minAmount
        );

        if (shippingDiscounts.length > 0) {
            const bestShippingDiscount = shippingDiscounts.reduce((a, b) =>
                a.discountValue > b.discountValue ? a : b
            );
            const dv = Number(bestShippingDiscount.discountValue);
            if (dv >= 1) {
                shippingCost = 0;
                appliedDiscounts.push(`Free Shipping Over $${bestShippingDiscount.minAmount}`);
            } else if (dv > 0) {
                shippingCost = shippingCost * (1 - dv);
                appliedDiscounts.push(`${(dv * 100).toFixed(0)}% Off Shipping Over $${bestShippingDiscount.minAmount}`);
            }
        }

        // 7. Final total
        const finalTotal = subtotal - productDiscountTotal + shippingCost;

        return {
            subtotal: subtotal.toFixed(2),
            productDiscountTotal: productDiscountTotal.toFixed(2),
            shippingCost: shippingCost.toFixed(2),
            finalTotal: finalTotal.toFixed(2),
            appliedDiscounts: [...new Set(appliedDiscounts)]
        };

    } catch (err) {
        if (err instanceof EMPTY_RESULT_ERROR) throw err;
        throw new Error(`Checkout calculation failed: ${err.message}`);
    }
};

// Place order using stored procedure
module.exports.placeOrder = async function (memberId) {
    if (!Number.isInteger(memberId) || memberId <= 0) {
        throw new Error("Invalid memberId");
    }

    return prisma.$transaction(async transaction => {
        // Serialize checkout requests for this cart before reading its current contents.
        const [cart] = await transaction.$queryRaw`
            SELECT id FROM public.cart WHERE member_id = ${memberId}::integer FOR UPDATE
        `;
        if (!cart || !(await transaction.cartItem.count({ where: { cartId: cart.id } }))) {
            throw new EMPTY_RESULT_ERROR('Your cart is empty.');
        }

        const [result] = await transaction.$queryRaw`CALL public.place_orders(${memberId}::integer)`;
        return {
            orderId: result.processed_count > 0 ? result.order_id : null,
            orderedLines: result.processed_count,
            skippedLines: result.skipped_count
        };
    });
};
