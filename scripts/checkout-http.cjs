const assert = require('node:assert/strict');
const { once } = require('node:events');
const jwt = require('jsonwebtoken');
const app = require('../app');
const prisma = require('../prisma/prismaClient');

async function main() {
    const server = app.listen(0, '127.0.0.1');
    try {
        await once(server, 'listening');
        const base = `http://127.0.0.1:${server.address().port}`;
        const token = memberId => jwt.sign({ memberId, role: 1 }, process.env.JWT_SECRET_KEY);
        async function checkout(memberId) {
            const response = await fetch(`${base}/checkout/place-order/${memberId}`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token(memberId)}` }
            });
            return { status: response.status, body: await response.json() };
        }

        const mixed = await checkout(1);
        assert.equal(mixed.status, 200);
        assert.equal(mixed.body.orderedLines, 1);
        assert.equal(mixed.body.skippedLines, 1);
        assert.match(mixed.body.message, /still in your cart/);
        const placed = await prisma.sale_order.findUnique({
            where: { id: mixed.body.orderId },
            include: { saleOrderItems: true }
        });
        assert.equal(placed.saleOrderItems.length, 1);
        assert.equal(placed.saleOrderItems[0].productId, 1);
        assert.equal(Number(placed.saleOrderItems[0].quantity), 2);
        const tray = await prisma.cartItem.findUnique({ where: { id: 2 } });
        assert.equal(tray.quantity, 2);
        const retained = await checkout(1);
        assert.equal(retained.status, 409);
        assert.equal(retained.body.code, 'NO_ITEMS_ORDERED');
        assert.equal(retained.body.orderId, null);
        assert.equal(await prisma.sale_order.count({ where: { memberId: 1 } }), 1);
        console.log('PASS HTTP mixed cart and no-fill retry match the stored order and cart');

        const lastUnit = await Promise.all([checkout(2), checkout(3)]);
        assert.deepEqual(lastUnit.map(result => result.status).sort(), [200, 409]);
        assert.equal(Number((await prisma.product.findUnique({ where: { id: 3 } })).stockQuantity), 0);
        assert.equal(await prisma.sale_order_item.count({ where: { productId: 3 } }), 1);
        assert.equal(await prisma.cartItem.count({ where: { productId: 3 } }), 1);
        const winner = lastUnit[0].status === 200 ? 2 : 3;
        const empty = await checkout(winner);
        assert.equal(empty.status, 400);
        assert.equal(empty.body.code, 'EMPTY_CART');
        console.log('PASS HTTP buyers competing for the last unit and repeat checkout');

        await prisma.cartItem.create({ data: { id: 5, cartId: winner, productId: 1, quantity: 1 } });
        const repeated = await Promise.all([checkout(winner), checkout(winner)]);
        assert.deepEqual(repeated.map(result => result.status).sort(), [200, 400]);
        assert.equal(Number((await prisma.product.findUnique({ where: { id: 1 } })).stockQuantity), 2);
        console.log('PASS HTTP simultaneous repeat submissions deduct stock once');
    } finally {
        await new Promise(resolve => server.close(resolve));
        await prisma.$disconnect();
    }
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
