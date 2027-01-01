import { test, expect, Page } from '@playwright/test';

async function waitForSwiper(page: Page) {
    await page.waitForFunction(() => {
        const el = document.querySelector('#main') as any;
        return el && el.swiper && el.swiper.initialized && !el.swiper.animating;
    });
}

async function activeIndex(page: Page): Promise<number> {
    return page.evaluate(() => (document.querySelector('#main') as any).swiper.activeIndex);
}

async function realIndex(page: Page): Promise<number> {
    return page.evaluate(() => (document.querySelector('#main') as any).swiper.realIndex);
}

test.describe('default slider', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/Tests/Visual/fixtures/slide-default.html');
        await waitForSwiper(page);
    });

    test('starts at slide 1, activeIndex=0', async ({ page }) => {
        expect(await activeIndex(page)).toBe(0);
        await expect(page.locator('.swiper-slide-active')).toHaveText('1');
    });

    test('next button advances one slide', async ({ page }) => {
        await page.locator('#main__swiper-button-next').click();
        await waitForSwiper(page);
        expect(await activeIndex(page)).toBe(1);
        await expect(page.locator('.swiper-slide-active')).toHaveText('2');
    });

    test('prev button toggles disabled state at boundaries', async ({ page }) => {
        await expect(page.locator('#main__swiper-button-prev'))
            .toHaveClass(/swiper-button-disabled/);
        await page.locator('#main__swiper-button-next').click();
        await waitForSwiper(page);
        await expect(page.locator('#main__swiper-button-prev'))
            .not.toHaveClass(/swiper-button-disabled/);
    });

    test('pagination bullet click jumps to slide', async ({ page }) => {
        const bullets = page.locator('.swiper-pagination-bullet');
        await bullets.nth(2).click();
        await waitForSwiper(page);
        expect(await activeIndex(page)).toBe(2);
        await expect(bullets.nth(2))
            .toHaveClass(/swiper-pagination-bullet-active/);
    });

    test('pointer drag advances slide', async ({ page }) => {
        const box = (await page.locator('#main').boundingBox())!;
        const startX = box.x + box.width / 2;
        const y = box.y + box.height / 2;
        await page.mouse.move(startX, y);
        await page.mouse.down();
        await page.mouse.move(startX - 400, y, { steps: 12 });
        await page.mouse.up();
        await waitForSwiper(page);
        expect(await activeIndex(page)).toBe(1);
    });
});

test.describe('a11y paginationSingleTabStop', () => {
    async function reinit(page: Page, singleTabStop: boolean) {
        await page.goto('/Tests/Visual/fixtures/slide-default.html');
        await waitForSwiper(page);
        await page.evaluate((singleTabStop) => {
            (document.querySelector('#main') as any).swiper.destroy(false, true);
            new (window as any).Swiper('#main', {
                // options_main is a top-level const of the fixture, not a window property
                ...(0, eval)('options_main'),
                a11y: { enabled: true, paginationSingleTabStop: singleTabStop },
            });
        }, singleTabStop);
        await waitForSwiper(page);
    }

    async function bulletTabIndexes(page: Page): Promise<(string | null)[]> {
        return page.locator('.swiper-pagination-bullet').evaluateAll(
            (els) => els.map((el) => el.getAttribute('tabindex')),
        );
    }

    test('off (default): every bullet is a tab stop', async ({ page }) => {
        await reinit(page, false);
        expect(await bulletTabIndexes(page)).toEqual(['0', '0', '0', '0', '0']);
    });

    test('on: only the active bullet is a tab stop, arrow keys move between bullets', async ({ page }) => {
        await reinit(page, true);
        expect(await bulletTabIndexes(page)).toEqual(['0', '-1', '-1', '-1', '-1']);

        const bullets = page.locator('.swiper-pagination-bullet');
        await bullets.nth(0).focus();
        await page.keyboard.press('ArrowRight');
        await expect(bullets.nth(1)).toBeFocused();

        await page.keyboard.press('Enter');
        await waitForSwiper(page);
        expect(await activeIndex(page)).toBe(1);
        expect(await bulletTabIndexes(page)).toEqual(['-1', '0', '-1', '-1', '-1']);
    });
});

test.describe('autoplay slider', () => {
    test('autoplay advances slide after delay (fake clock)', async ({ page }) => {
        await page.clock.install();
        await page.goto('/Tests/Visual/fixtures/slide-autoplay.html');
        await waitForSwiper(page);
        expect(await realIndex(page)).toBe(0);

        // Autoplay delay is 2000 ms; transition speed is 400 ms.
        await page.clock.runFor(2500);
        await waitForSwiper(page);
        expect(await realIndex(page)).toBe(1);

        await page.clock.runFor(2500);
        await waitForSwiper(page);
        expect(await realIndex(page)).toBe(2);
    });

    test('autoplay pauses on hover', async ({ page }) => {
        await page.goto('/Tests/Visual/fixtures/slide-autoplay.html');
        await waitForSwiper(page);
        await page.locator('#main').hover();
        // Give Swiper a tick to register the pointerenter handler.
        await page.waitForTimeout(50);
        // In Swiper 12 `running` reflects whether the autoplay module is
        // started overall; `paused` is the per-tick state we care about.
        const paused = await page.evaluate(
            () => (document.querySelector('#main') as any).swiper.autoplay.paused,
        );
        expect(paused).toBe(true);
    });
});

test.describe('fade effect', () => {
    test('next button switches active slide', async ({ page }) => {
        await page.goto('/Tests/Visual/fixtures/fade.html');
        await waitForSwiper(page);
        await page.locator('#main__swiper-button-next').click();
        await waitForSwiper(page);
        expect(await activeIndex(page)).toBe(1);
        await expect(page.locator('.swiper-slide-active')).toHaveText('2');
    });

    test('out-in mode fades the old slide out before the new one fades in', async ({ page }) => {
        await page.goto('/Tests/Visual/fixtures/fade-out-in.html');
        await waitForSwiper(page);
        // sample both opacities on every frame of the transition
        const samples = await page.evaluate(() => new Promise<number[][]>((resolve) => {
            const swiper = (document.querySelector('#main') as any).swiper;
            const from = swiper.slides[swiper.activeIndex] as HTMLElement;
            swiper.slideNext();
            const to = swiper.slides[swiper.activeIndex] as HTMLElement;
            const rows: number[][] = [];
            const start = performance.now();
            const frame = () => {
                rows.push([+getComputedStyle(from).opacity, +getComputedStyle(to).opacity]);
                if (performance.now() - start < 1000) {
                    requestAnimationFrame(frame);
                } else {
                    resolve(rows);
                }
            };
            requestAnimationFrame(frame);
        }));
        // the transition was actually sampled, not only its end state
        expect(samples.some(([out]) => out > 0.05 && out < 0.95)).toBe(true);
        expect(samples.some(([, incoming]) => incoming > 0.05 && incoming < 0.95)).toBe(true);
        // never visible at the same time: the incoming slide waits for the old one
        expect(samples.filter(([out, incoming]) => out > 0.05 && incoming > 0.05)).toEqual([]);
        const [lastOut, lastIn] = samples[samples.length - 1];
        expect(lastOut).toBe(0);
        expect(lastIn).toBe(1);
    });
});

test.describe('coverflow effect', () => {
    test('coverflow params are wired and slides advance', async ({ page }) => {
        await page.goto('/Tests/Visual/fixtures/coverflow.html');
        await waitForSwiper(page);

        const params = await page.evaluate(() => {
            const s = (document.querySelector('#main') as any).swiper;
            return { effect: s.params.effect, depth: s.params.coverflowEffect.depth };
        });
        expect(params.effect).toBe('coverflow');
        expect(params.depth).toBe(100);

        await page.locator('#main__swiper-button-next').click();
        await waitForSwiper(page);
        expect(await activeIndex(page)).toBe(1);
    });
});

test.describe('responsive breakpoints', () => {
    test('slidesPerView reacts to viewport width', async ({ page }) => {
        await page.goto('/Tests/Visual/fixtures/responsive.html');
        await waitForSwiper(page);

        // 1280x720 → 1280 breakpoint applies
        expect(
            await page.evaluate(
                () => (document.querySelector('#main') as any).swiper.params.slidesPerView,
            ),
        ).toBe(4);

        await page.setViewportSize({ width: 800, height: 720 });
        await page.evaluate(() => (document.querySelector('#main') as any).swiper.update());
        expect(
            await page.evaluate(
                () => (document.querySelector('#main') as any).swiper.params.slidesPerView,
            ),
        ).toBe(2);

        await page.setViewportSize({ width: 400, height: 720 });
        await page.evaluate(() => (document.querySelector('#main') as any).swiper.update());
        expect(
            await page.evaluate(
                () => (document.querySelector('#main') as any).swiper.params.slidesPerView,
            ),
        ).toBe(1);
    });
});

test.describe('slick', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/Tests/Visual/fixtures/slick.html');
        await page.waitForSelector('#main.slick-initialized');
    });

    test('next arrow advances one slide', async ({ page }) => {
        await expect(page.locator('#main .slick-current')).toHaveText('1');
        await page.locator('#main .slick-next').click();
        await expect(page.locator('#main .slick-current')).toHaveText('2');
    });

    test('dot jumps to slide and labels count from one', async ({ page }) => {
        const dots = page.locator('#main .slick-dots button');
        await expect(dots).toHaveCount(5);
        await expect(dots.nth(2)).toHaveAttribute('aria-label', '3 / 5');
        await dots.nth(2).click();
        await expect(page.locator('#main .slick-current')).toHaveText('3');
    });

    test('arrows stay inside the slider', async ({ page }) => {
        const slider = (await page.locator('#main').boundingBox())!;
        const prev = (await page.locator('#main .slick-prev').boundingBox())!;
        const next = (await page.locator('#main .slick-next').boundingBox())!;
        expect(prev.x).toBeGreaterThanOrEqual(slider.x);
        expect(next.x + next.width).toBeLessThanOrEqual(slider.x + slider.width);
    });
});
