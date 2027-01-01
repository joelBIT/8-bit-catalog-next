/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';
import { proxy } from '../proxy';

const request = (cookie?: string) => new NextRequest('http://localhost/dashboard/filters', { headers: cookie ? { cookie } : {} });

describe('proxy', () => {
    it('redirects to the login page without a session cookie', () => {
        const response = proxy(request());

        expect(response.status).toBe(307);
        expect(response.headers.get('location')).toBe('http://localhost/login');
    });

    it.each(['better-auth.session_token=abc', '__Secure-better-auth.session_token=abc'])('lets a request with %s through', cookie => {
        expect(proxy(request(cookie)).headers.get('location')).toBeNull();
    });
});
