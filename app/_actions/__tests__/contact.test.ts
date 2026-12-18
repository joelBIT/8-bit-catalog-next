/** @jest-environment node */
import { sendContactEmail } from '../contact';
import { countRecentContactRequests, recordContactRequest } from '../../_db/contact-db';
import { sendEmail } from '../../_utils/email';
import { getClientIp } from '../../_utils/rate-limit';

jest.mock('server-only', () => ({}));
jest.mock('../../_db/contact-db', () => ({ countRecentContactRequests: jest.fn(), recordContactRequest: jest.fn() }));
jest.mock('../../_utils/email', () => ({ sendEmail: jest.fn() }));
jest.mock('../../_utils/rate-limit', () => ({ getClientIp: jest.fn() }));
jest.mock('../../_components/email/ContactMessageEmail', () => ({ __esModule: true, default: jest.fn(() => null) }));

const state = { message: '', success: false };
const valid = { name: 'Luigi', email: 'luigi@example.com', message: 'Hello, I have a question.' };

function form(values: Record<string, string> = valid): FormData {
    const data = new FormData();
    Object.entries(values).forEach(([key, value]) => data.set(key, value));
    return data;
}

beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'log').mockImplementation(() => {});
    process.env.CONTACT_EMAIL = 'owner@example.com';
    (getClientIp as unknown as jest.Mock).mockResolvedValue('1.2.3.4');
    (countRecentContactRequests as unknown as jest.Mock).mockResolvedValue(0);
    (sendEmail as unknown as jest.Mock).mockResolvedValue(undefined);
});

describe('sendContactEmail', () => {
    it('sends the email and records the request', async () => {
        const result = await sendContactEmail(state, form());

        expect(result).toEqual({ message: 'The message was sent', success: true });
        expect(sendEmail).toHaveBeenCalledWith(expect.objectContaining({ to: 'owner@example.com', subject: 'Contact question' }));
        expect(recordContactRequest).toHaveBeenCalledWith('1.2.3.4');
    });

    it('pretends success for bots that fill the honeypot, and sends nothing', async () => {
        const result = await sendContactEmail(state, form({ ...valid, website: 'http://spam' }));

        expect(result.success).toBe(true);
        expect(sendEmail).not.toHaveBeenCalled();
        expect(recordContactRequest).not.toHaveBeenCalled();
    });

    it.each([
        ['an empty name', { ...valid, name: '  ' }, 'Name is required'],
        ['an invalid email', { ...valid, email: 'nope' }, 'Enter a valid email address'],
        ['a too short message', { ...valid, message: 'short' }, 'Message is too short'],
        ['a too long message', { ...valid, message: 'x'.repeat(2001) }, 'Message is too long (max 2000 characters)'],
    ])('rejects %s and returns what was typed', async (_label, values, message) => {
        const result = await sendContactEmail(state, form(values));

        expect(result).toEqual({ message, success: false, values: { name: values.name, email: values.email, message: values.message } });
        expect(sendEmail).not.toHaveBeenCalled();
    });

    it('blocks the fourth message within an hour', async () => {
        (countRecentContactRequests as unknown as jest.Mock).mockResolvedValue(3);

        const result = await sendContactEmail(state, form());

        expect(result).toMatchObject({ message: 'Too many messages. Please try again later.', success: false });
        expect(sendEmail).not.toHaveBeenCalled();
        expect(recordContactRequest).not.toHaveBeenCalled();
    });

    it('allows the third message', async () => {
        (countRecentContactRequests as unknown as jest.Mock).mockResolvedValue(2);

        expect((await sendContactEmail(state, form())).success).toBe(true);
    });

    it('skips the limit when the IP is unknown', async () => {
        (getClientIp as unknown as jest.Mock).mockResolvedValue(null);

        expect((await sendContactEmail(state, form())).success).toBe(true);
        expect(countRecentContactRequests).not.toHaveBeenCalled();
        expect(sendEmail).toHaveBeenCalled();
    });

    it('reports a failed send and keeps the typed values', async () => {
        (sendEmail as unknown as jest.Mock).mockRejectedValue(new Error('resend down'));

        expect(await sendContactEmail(state, form())).toEqual({ message: 'The message could not be sent', success: false, values: valid });
    });

    it('counts the request before sending so failed sends also count', async () => {
        (sendEmail as unknown as jest.Mock).mockRejectedValue(new Error('resend down'));
        await sendContactEmail(state, form());

        expect(recordContactRequest).toHaveBeenCalledTimes(1);
    });
});
