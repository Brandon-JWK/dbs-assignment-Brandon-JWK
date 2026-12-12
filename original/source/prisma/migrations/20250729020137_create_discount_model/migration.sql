-- CreateTable
CREATE TABLE "discount" (
    "id" SERIAL NOT NULL,
    "type" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "discount_value" DOUBLE PRECISION NOT NULL,
    "min_quantity" INTEGER,
    "min_amount" DOUBLE PRECISION,
    "start_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "discount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipping" (
    "id" SERIAL NOT NULL,
    "sale_order_id" INTEGER NOT NULL,
    "address" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "cost" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "shipping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_product_discount" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL
);

-- CreateTable
CREATE TABLE "_order_discount" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "shipping_sale_order_id_key" ON "shipping"("sale_order_id");

-- CreateIndex
CREATE UNIQUE INDEX "_product_discount_AB_unique" ON "_product_discount"("A", "B");

-- CreateIndex
CREATE INDEX "_product_discount_B_index" ON "_product_discount"("B");

-- CreateIndex
CREATE UNIQUE INDEX "_order_discount_AB_unique" ON "_order_discount"("A", "B");

-- CreateIndex
CREATE INDEX "_order_discount_B_index" ON "_order_discount"("B");

-- AddForeignKey
ALTER TABLE "shipping" ADD CONSTRAINT "shipping_sale_order_id_fkey" FOREIGN KEY ("sale_order_id") REFERENCES "sale_order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_product_discount" ADD CONSTRAINT "_product_discount_A_fkey" FOREIGN KEY ("A") REFERENCES "discount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_product_discount" ADD CONSTRAINT "_product_discount_B_fkey" FOREIGN KEY ("B") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_order_discount" ADD CONSTRAINT "_order_discount_A_fkey" FOREIGN KEY ("A") REFERENCES "discount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_order_discount" ADD CONSTRAINT "_order_discount_B_fkey" FOREIGN KEY ("B") REFERENCES "sale_order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
