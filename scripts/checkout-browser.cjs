const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdir } = require('node:fs/promises');
const path = require('node:path');
const jwt = require('jsonwebtoken');
const { chromium } = require(process.env.P04_PLAYWRIGHT || 'playwright');

const source = process.env.P04_APP_SOURCE;
const capture = process.env.P04_CAPTURE_DIRECTORY;
if (source) process.chdir(source);
const app = source ? require(path.join(source, 'app.js')) : require('../app');
const prisma = source ? null : require('../prisma/prismaClient');

async function main() {
    const server = app.listen(0, '127.0.0.1');
    let browser;
    try {
        await once(server, 'listening');
        browser = await chromium.launch({ channel: 'msedge' });
        const page = await browser.newPage({ viewport: { width: 1440, height: 720 }, deviceScaleFactor: 2 });
        await page.addInitScript(token => {
            localStorage.setItem('token', token);
            localStorage.setItem('memberId', '1');
        }, jwt.sign({ memberId: 1, role: 1 }, process.env.JWT_SECRET_KEY));
        await page.goto(`http://127.0.0.1:${server.address().port}/checkout/index.html`);
        const button = page.locator('#place-order-button');
        await page.waitForFunction(() => !document.getElementById('place-order-button').disabled);

        async function screenshot(name) {
            if (!capture) return;
            await mkdir(capture, { recursive: true });
            await page.screenshot({ path: path.join(capture, name), animations: 'disabled' });
        }

        if (source) {
            assert.match(await page.locator('#checkout-summary').innerText(), /74\.00/);
            await screenshot('checkout-original-1440.png');
            await page.setViewportSize({ width: 390, height: 844 });
            await screenshot('checkout-original-390.png');
            console.log('PASS Edge: original checkout renders the fictional cart total');
            return;
        }

        assert.equal(await page.locator('#estimate').innerText(), '$74.00');
        for (const width of [320, 390, 768, 1024, 1440]) {
            await page.setViewportSize({ width, height: 720 });
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        }
        await screenshot('checkout-summary-1440.png');
        await button.hover();
        await page.mouse.down();
        await page.waitForFunction(() => getComputedStyle(document.getElementById('place-order-button')).transform
            === 'matrix(1, 0, 0, 1, 0, 1)');
        await page.mouse.move(2, 2);
        await page.mouse.up();

        await page.emulateMedia({ reducedMotion: 'reduce' });
        assert.equal(await button.evaluate(node => getComputedStyle(node).transitionDuration), '0s');
        await page.setViewportSize({ width: 390, height: 844 });
        await button.focus();
        await button.press('Enter');
        const result = page.locator('#order-result');
        await result.waitFor();
        assert.match(await result.innerText(), /Order #\d+ placed.*still in your cart/);
        assert.ok(await result.evaluate(node => node === document.activeElement));
        assert.ok(await page.getByRole('link', { name: 'View my orders' }).isVisible());
        assert.ok(await page.getByRole('heading', { name: 'Remaining cart' }).isVisible());
        await page.waitForFunction(() => document.getElementById('estimate').textContent === '$34.00');
        await screenshot('checkout-partial-390.png');

        await button.click();
        await page.waitForFunction(() => document.getElementById('order-result').textContent.startsWith('No items were ordered'));
        assert.equal(await prisma.sale_order.count(), 1);
        await screenshot('checkout-unavailable-390.png');
        console.log('PASS Edge: five widths, press feedback, reduced motion, partial order, focus and a no-fill retry');
    } finally {
        if (browser) await browser.close();
        await new Promise(resolve => server.close(resolve));
        if (prisma) await prisma.$disconnect();
    }
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
