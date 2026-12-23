/** @jest-environment node */
import { cancelNewsletterSubscription, confirmNewsletterSubscription, createNewsletterSubscription } from '../newsletter';
import { subscribeNewsletter, unsubscribeNewsletter } from '../../_db/newsletter-db';
import { sendEmail } from '../../_utils/email';
import { createNewsletterToken } from '../../_utils/newsletter-token';
import { isRateLimited } from '../../_utils/rate-limit';

jest.mock('server-only', () => ({}));
jest.mock('../../_components/email/NewsletterConfirmEmail', () => jest.fn());
jest.mock('../../_db/newsletter-db', () => ({ subscribeNewsletter: jest.fn(), unsubscribeNewsletter: jest.fn() }));
jest.mock('../../_utils/email', () => ({ sendEmail: jest.fn() }));
jest.mock('../../_utils/rate-limit', () => ({
    emailKey: (email: string) => `email:${email}`,
    getClientIp: jest.fn(async () => '1.2.3.4'),
    isRateLimited: jest.fn(),
}));

const state = { message: '', success: false };
const limited = isRateLimited as unknown as jest.Mock;

function form(name: string, value: string): FormData {
    const data = new FormData();
    data.set(name, value);
    return data;
}

beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'log').mockImplementation(() => {});
    process.env.BETTER_AUTH_SECRET = 'test-secret';
    process.env.BETTER_AUTH_URL = 'http://localhost:3000';
    limited.mockResolvedValue(false);
});

describe('newsletter', () => {
    it('sends a confirmation email and saves nothing yet', async () => {
        const result = await createNewsletterSubscription(state, form('email', ' A@B.se '));

        expect(result.success).toBe(true);
        expect(sendEmail).toHaveBeenCalledWith(expect.objectContaining({ to: 'a@b.se' }));
        expect(subscribeNewsletter).not.toHaveBeenCalled();
    });

    it('sends nothing when rate limited', async () => {
        limited.mockResolvedValue(true);

        expect((await createNewsletterSubscription(state, form('email', 'a@b.se'))).success).toBe(false);
        expect(sendEmail).not.toHaveBeenCalled();
    });

    it('subscribes with a valid confirm token', async () => {
        const result = await confirmNewsletterSubscription(state, form('token', createNewsletterToken('confirm', 'a@b.se')));

        expect(result.success).toBe(true);
        expect(subscribeNewsletter).toHaveBeenCalledWith('a@b.se');
    });

    it('rejects a changed, expired or wrong kind of token', async () => {
        const good = createNewsletterToken('confirm', 'a@b.se');
        jest.useFakeTimers({ now: Date.now() - 49 * 60 * 60 * 1000 });
        const expired = createNewsletterToken('confirm', 'a@b.se');
        jest.useRealTimers();
        const forged = `${Buffer.from(JSON.stringify(['confirm', 'x@y.se', null])).toString('base64url')}.${good.split('.')[1]}`;

        for (const token of ['', 'abc', forged, expired, createNewsletterToken('unsubscribe', 'a@b.se')]) {
            expect((await confirmNewsletterSubscription(state, form('token', token))).success).toBe(false);
        }
        expect(subscribeNewsletter).not.toHaveBeenCalled();
    });

    it('unsubscribes, also with a link that is years old', async () => {
        jest.useFakeTimers({ now: new Date('2020-01-01') });
        const token = createNewsletterToken('unsubscribe', 'a@b.se');
        jest.useRealTimers();

        expect((await cancelNewsletterSubscription(state, form('token', token))).success).toBe(true);
        expect(unsubscribeNewsletter).toHaveBeenCalledWith('a@b.se');
    });
});