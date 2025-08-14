const { EMPTY_RESULT_ERROR, SQL_ERROR_CODE, UNIQUE_VIOLATION_ERROR } = require('../errors');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// helper
async function assertStock(productId, requestedQty) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { stockQuantity: true } // camelCase client field
  });
  if (!product) throw new Error("Product not found");
  if (requestedQty > product.stockQuantity) {
    throw new Error(`Insufficient stock. Available: ${product.stockQuantity}`);
  }
}

// Add item to cart
module.exports.createCartItem = async function createCartItem(memberId, productId, quantity) {
  if (!Number.isInteger(memberId) || memberId <= 0 ||
      !Number.isInteger(productId) || productId <= 0 ||
      !Number.isInteger(quantity) || quantity <= 0) {
    return Promise.reject(new Error("Invalid input values"));
  }

  try {
    // Check if the cart exists; create if it doesn't
    let cart = await prisma.cart.findUnique({ where: { memberId } });
    if (!cart) {
      cart = await prisma.cart.create({ data: { memberId } });
    }

    // Check if this product is already in the cart
    const existing = await prisma.cartItem.findFirst({
      where: { cartId: cart.id, productId }
    });

    if (existing) {
      // Merge quantities, but guard with stock check
      const newQty = existing.quantity + quantity;
      await assertStock(productId, newQty);
      return await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: newQty }
      });
    }

    // New line item; guard with stock check
    await assertStock(productId, quantity);
    return await prisma.cartItem.create({
      data: {
        quantity,
        cartId: cart.id,
        productId
      }
    });
  } catch (err) {
    // Handle unique violation (e.g., if DB has @@unique([cart_id, product_id]))
    if (err.code === SQL_ERROR_CODE.UNIQUE_CONSTRAINT) {
      return Promise.reject(new UNIQUE_VIOLATION_ERROR("Item already exists in cart."));
    }
    return Promise.reject(err);
  }
};

// Get all cart items for a member
module.exports.getCartItems = async function getCartItems(memberId) {
    if (!Number.isInteger(memberId) || memberId <= 0) {
        throw new Error("Invalid memberId");
    }

    const items = await prisma.cartItem.findMany({
        where: { cart: { memberId } },
        include: { product: true }
    });

    if (items.length === 0) {
        throw new EMPTY_RESULT_ERROR(`No items found in the cart for member ${memberId}.`);
    }

    return items;
};

// Update cart item quantity
module.exports.updateCartItem = async function updateCartItem(cartItemId, quantity) {
  if (!Number.isInteger(cartItemId) || cartItemId <= 0 ||
      !Number.isInteger(quantity) || quantity <= 0) {
    throw new Error("Invalid input values");
  }

  try {
    // Load item to know which product's stock to check
    const item = await prisma.cartItem.findUnique({
      where: { id: cartItemId },
      include: { product: { select: { id: true } } }
    });
    if (!item) {
      throw new EMPTY_RESULT_ERROR(`Cart item ${cartItemId} not found.`);
    }

    // Guard with stock check for the new quantity
    await assertStock(item.product.id, quantity);

    return await prisma.cartItem.update({
      where: { id: cartItemId },
      data: { quantity }
    });
  } catch (err) {
    if (err.code === SQL_ERROR_CODE.RECORD_NOT_FOUND) {
      throw new EMPTY_RESULT_ERROR(`Cart item ${cartItemId} not found.`);
    }
    throw err;
  }
};

// Delete cart item
module.exports.deleteCartItem = async function deleteCartItem(cartItemId) {
  if (!Number.isInteger(cartItemId) || cartItemId <= 0) {
    throw new Error("Invalid cartItemId");
  }

  try {
    return await prisma.cartItem.delete({ where: { id: cartItemId } });
  } catch (err) {
    if (err.code === SQL_ERROR_CODE.RECORD_NOT_FOUND) {
      throw new EMPTY_RESULT_ERROR(`Cart item ${cartItemId} not found.`);
    }
    throw err;
  }
};

// Get cart summary (total items & total price)
module.exports.getCartSummary = async function getCartSummary(memberId) {
  if (!Number.isInteger(memberId) || memberId <= 0) {
    throw new Error("Invalid memberId");
  }

  const items = await prisma.cartItem.findMany({
    where: { cart: { memberId } },
    include: { product: true }
  });

  if (items.length === 0) {
    throw new EMPTY_RESULT_ERROR(`Cart is empty for member ${memberId}.`);
  }

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = items.reduce(
    (sum, item) => sum + (item.quantity * parseFloat(item.product.unitPrice)),
    0
  );

  return { totalItems, totalPrice };
};