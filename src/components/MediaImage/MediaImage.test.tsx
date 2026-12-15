import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MediaImage } from './MediaImage';

const image = {
  url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a9/Example.jpg/500px-Example.jpg',
  srcSet:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a9/Example.jpg/500px-Example.jpg 500w',
  alt: 'Узбіччя заміської дороги',
  width: 800,
  height: 600,
  external: true,
};

describe('MediaImage', () => {
  it('loads a Commons image lazily, without a referrer and with its size reserved', () => {
    render(<MediaImage image={image} />);
    const img = screen.getByRole('img', { name: image.alt });
    expect(img).toHaveAttribute('loading', 'lazy');
    expect(img).toHaveAttribute('decoding', 'async');
    expect(img).toHaveAttribute('referrerpolicy', 'no-referrer');
    expect(img).toHaveAttribute('width', '800');
    expect(img).toHaveAttribute('height', '600');
    expect(img).toHaveAttribute('srcset', image.srcSet);
  });

  it('shows a placeholder with the alt text when the image cannot load', () => {
    render(<MediaImage image={image} />);
    fireEvent.error(screen.getByRole('img', { name: image.alt }));

    const placeholder = screen.getByTestId('media-fallback');
    expect(placeholder).toHaveAttribute('role', 'img');
    expect(placeholder).toHaveAccessibleName(image.alt);
    expect(placeholder).toHaveTextContent(image.alt);
    expect(placeholder.style.getPropertyValue('--media-ratio')).toBe('800 / 600');
    expect(document.querySelector('img')).toBeNull();
  });
});
