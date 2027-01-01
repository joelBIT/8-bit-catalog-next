import { fireEvent, render, screen } from '@testing-library/react';
import { RangeSlider } from '../RangeSlider';

jest.mock('../../../_hooks', () => ({ useOptions: () => ({ numberGamesShowing: 50 }) }));

const setSliderValue = jest.fn();

function setup() {
    render(<RangeSlider min={30} max={100} setSliderValue={setSliderValue} />);
    return screen.getByRole('slider');
}

describe('RangeSlider', () => {
    it.each(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'])('applies the value when %s is released', key => {
        const slider = setup();

        fireEvent.input(slider, { target: { value: '70' } });       // what the browser does when the key is pressed
        fireEvent.keyUp(slider, { key });

        expect(setSliderValue).toHaveBeenCalledWith(70);
    });

    it('does not change the list when tabbing into the slider', () => {
        fireEvent.keyUp(setup(), { key: 'Tab' });

        expect(setSliderValue).not.toHaveBeenCalled();
    });
});
