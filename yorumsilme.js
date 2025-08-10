class TwitterDeleteBot {
    constructor(options = {}) {
        this.delay = options.delay || 500;
        this.maxDeletes = options.maxDeletes || 2000;
        this.keywords = options.keywords || [];
        this.isRunning = false;
        this.deletedCount = 0;
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    getCurrentUsername() {
        const pathParts = window.location.pathname.split('/');
        if (pathParts[1] && !['home', 'explore', 'notifications', 'messages'].includes(pathParts[1])) {
            return pathParts[1];
        }
        return null;
    }

    isMyTweet(tweetElement) {
        const user = this.getCurrentUsername();
        if (!user) return false;
        return [...tweetElement.querySelectorAll('a[href*="/"]')]
            .some(a => a.href.includes(`/${user}`) && !a.href.includes('/status/'));
    }

    findTweetElements() {
        const selectors = [
            '[data-testid="tweet"]',
            'article[data-testid="tweet"]',
            '[role="article"]',
            'div[data-testid="tweet"]'
        ];
        for (let selector of selectors) {
            const found = [...document.querySelectorAll(selector)].filter(el => this.isMyTweet(el));
            if (found.length > 0) return found;
        }
        return [];
    }

    async deleteTweet(tweetElement) {
        try {
            const menuBtn = tweetElement.querySelector('[data-testid="caret"], [aria-label="More"], [role="button"][aria-haspopup="menu"]');
            if (!menuBtn) return false;

            menuBtn.click();
            await this.sleep(300);

            let deleteBtn = document.querySelector('[data-testid="menuDeleteTweet"]');
            if (!deleteBtn) {
                deleteBtn = [...document.querySelectorAll('[role="menuitem"]')]
                    .find(el => el.textContent.toLowerCase().includes('delete') || el.textContent.toLowerCase().includes('sil'));
            }
            if (!deleteBtn) return false;

            deleteBtn.click();
            await this.sleep(300);

            let confirmBtn = document.querySelector('[data-testid="confirmationSheetConfirm"]');
            if (!confirmBtn) {
                confirmBtn = [...document.querySelectorAll('button')]
                    .find(b => b.textContent.toLowerCase().includes('delete') || b.textContent.toLowerCase().includes('sil'));
            }
            if (!confirmBtn) return false;

            confirmBtn.click();
            await this.sleep(400);

            return true;
        } catch {
            return false;
        }
    }

    shouldDeleteTweet(tweetElement) {
        if (this.keywords.length === 0) return true;
        const text = tweetElement.innerText.toLowerCase();
        return this.keywords.some(k => text.includes(k.toLowerCase()));
    }

    async scrollPage() {
        window.scrollBy(0, window.innerHeight);
        await this.sleep(800); // Scroll sonrası bekleme
    }

    async startDeleting() {
        if (this.isRunning) return;

        this.isRunning = true;
        this.deletedCount = 0;

        const user = this.getCurrentUsername();
        if (!user) {
            console.log('⚠️ Kullanıcı adı tespit edilemedi.');
            this.isRunning = false;
            return;
        }

        let attempts = 0;

        while (this.deletedCount < this.maxDeletes && this.isRunning && attempts < 30) {
            const tweets = this.findTweetElements();

            if (tweets.length === 0) {
                console.log('🔁 Tweet bulunamadı, scroll ediliyor...');
                await this.scrollPage();
                attempts++;
                continue;
            }

            let deletedInThisBatch = 0;

            for (let tweet of tweets) {
                if (!this.isRunning || this.deletedCount >= this.maxDeletes) break;
                if (!this.shouldDeleteTweet(tweet)) continue;

                const deleted = await this.deleteTweet(tweet);
                if (deleted) {
                    this.deletedCount++;
                    deletedInThisBatch++;
                    console.log(`✅ Silindi ${this.deletedCount}`);
                    await this.sleep(this.delay);
                }
            }

            if (deletedInThisBatch === 0) {
                console.log('↘️ Yeni tweet yok, sayfa aşağı kaydırılıyor...');
                await this.scrollPage();
            }
        }

        this.isRunning = false;
        console.log(`🏁 Bitti. Toplam silinen: ${this.deletedCount}`);
    }

    stop() {
        this.isRunning = false;
        console.log('🛑 Durduruldu.');
    }
}

const bot = new TwitterDeleteBot({
    delay: 500,
    maxDeletes: 2000,
    keywords: []
});

console.log('🔥 Ultra Scrolllu Bot yüklendi.');
console.log('🟢 Başlatmak için: bot.startDeleting()');
console.log('🔴 Durdurmak için: bot.stop()');
