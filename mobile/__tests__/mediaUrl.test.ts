import {ENV, resolveMediaUrl} from '../src/config/env';

describe('resolveMediaUrl', () => {
  it('returns external Cloudinary HTTPS URLs untouched', () => {
    const cloudUrl =
      'https://res.cloudinary.com/demo/image/upload/v1/aharaloop/food_images/meal.jpg';
    expect(resolveMediaUrl(cloudUrl)).toBe(cloudUrl);
  });

  it('prefixes local /uploads relative paths with MEDIA_BASE_URL', () => {
    expect(resolveMediaUrl('/uploads/food_images/meal.jpg')).toBe(
      `${ENV.MEDIA_BASE_URL}/uploads/food_images/meal.jpg`,
    );
  });
});

