import { render, screen } from '@testing-library/react';
import { ReviewSummary } from '../ReviewSummary';

const filled = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>('.filled')].map(star => star.style.width);

describe('ReviewSummary', () => {
    it('fills the stars according to the average', () => {
        const { container } = render(<ReviewSummary count={4} average={3.5} />);

        expect(filled(container)).toEqual(['100%', '100%', '100%', '50%', '0%']);
        expect(screen.getByRole('img').getAttribute('aria-label')).toBe('3.5 out of 5 stars');
        expect(screen.getByText('Based on 4 reviews')).toBeTruthy();
    });

    it('shows empty stars without reviews, and one review in singular', () => {
        const { container, rerender } = render(<ReviewSummary count={0} average={0} />);
        expect(filled(container)).toEqual(['0%', '0%', '0%', '0%', '0%']);
        expect(screen.getByText('Based on 0 reviews')).toBeTruthy();

        rerender(<ReviewSummary count={1} average={5} />);
        expect(screen.getByText('Based on 1 review')).toBeTruthy();
    });
});
