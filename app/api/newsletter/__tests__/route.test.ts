/**
 * @jest-environment node
 */
import { POST } from '../route';
import { claimNewsletterSend, releaseNewsletterSend } from '../../../_db/newsletter-sends-db';
import { getAllNewsletterSubscribers } from '../../../_db/newsletter-db';
import { sendEmailBatch } from '../../../_utils/email';

jest.mock('../../../_auth/server-functions', () => ({ isAuthenticatedAdmin: jest.fn(async () => true) }));
jest.mock('../../../_db/news-db', () => ({ getNewsById: jest.fn(async () => ({ id: 7, heading: 'Heading', text: 'Text' })) }));
jest.mock('../../../_db/newsletter-db', () => ({ getAllNewsletterSubscribers: jest.fn() }));
jest.mock('../../../_db/newsletter-sends-db', () => ({ claimNewsletterSend: jest.fn(), releaseNewsletterSend: jest.fn() }));
jest.mock('../../../_utils/email', () => ({ sendEmailBatch: jest.fn() }));
jest.mock('../../../_utils/newsletter-token', () => ({ newsletterUrl: jest.fn(() => 'https://example.com') }));
jest.mock('../../../_components/email/NewsletterEmail', () => ({ __esModule: true, default: jest.fn() }));

const claim = claimNewsletterSend as jest.Mock;
const release = releaseNewsletterSend as jest.Mock;
const subscribers = getAllNewsletterSubscribers as jest.Mock;
const send = sendEmailBatch as jest.Mock;

const post = () => POST(new Request('http://localhost/api/newsletter', { method: 'POST', body: JSON.stringify({ newsId: 7 }) }));

beforeEach(() => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    claim.mockResolvedValue(true);
    release.mockResolvedValue(undefined);
    subscribers.mockResolvedValue(['a@b.se']);
    send.mockResolvedValue({ sent: 1, failed: 0 });
});

describe('POST /api/newsletter', () => {
    it('sends news that has not been sent and keeps the mark', async () => {
        expect((await post()).status).toBe(200);
        expect(claim).toHaveBeenCalledWith(7);
        expect(release).not.toHaveBeenCalled();
    });

    it('refuses news that has already been sent', async () => {
        claim.mockResolvedValue(false);

        expect((await post()).status).toBe(409);
        expect(send).not.toHaveBeenCalled();
        expect(release).not.toHaveBeenCalled();
    });

    it('keeps the mark when only some emails failed', async () => {
        send.mockResolvedValue({ sent: 1, failed: 1 });

        expect((await post()).status).toBe(200);
        expect(release).not.toHaveBeenCalled();
    });

    it('can be sent again when every email failed', async () => {
        send.mockResolvedValue({ sent: 0, failed: 1 });

        expect((await post()).status).toBe(502);
        expect(release).toHaveBeenCalledWith(7);
    });

    it('can be sent later when there are no subscribers', async () => {
        subscribers.mockResolvedValue([]);

        expect((await post()).status).toBe(200);
        expect(release).toHaveBeenCalledWith(7);
    });

    it('can be sent again when it failed before anything was sent', async () => {
        subscribers.mockRejectedValue(new Error('no database'));

        expect((await post()).status).toBe(500);
        expect(release).toHaveBeenCalledWith(7);
    });
});
