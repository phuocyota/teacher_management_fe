import { describe, expect, it } from 'vitest';
import { assetUrl, classImage, DEFAULT_IMAGE, resourceUrl } from '../services/assetUrl';

const base = 'https://backend.example.test/';

describe('assetUrl', () => {
  it.each([undefined, null, '', '   '])('dùng ảnh mặc định cho %s', (value) => {
    expect(assetUrl(value, base)).toBe(DEFAULT_IMAGE);
  });

  it.each([
    ['https://cdn.example.test/logo.png?size=2', 'https://cdn.example.test/logo.png?size=2'],
    ['http://cdn.example.test/logo.png', 'http://cdn.example.test/logo.png'],
    ['http://160.250.132.143:3001/uploads/logo.png?v=2#a', 'https://backend.example.test/uploads/logo.png?v=2#a'],
    ['https://160.250.132.143:3001/upload/downloads/logo.png/image', 'https://backend.example.test/uploads/logo.png'],
    ['/upload/downloads/logo.png/image', 'https://backend.example.test/uploads/logo.png'],
    ['upload/downloads/logo.png/image?v=1', 'https://backend.example.test/uploads/logo.png?v=1'],
    ['uploads/logo.png', 'https://backend.example.test/uploads/logo.png'],
    ['/uploads/logo.png', 'https://backend.example.test/uploads/logo.png'],
    ['  logo.png  ', 'https://backend.example.test/uploads/logo.png'],
  ])('chuẩn hóa %s', (value, url) => {
    expect(assetUrl(value, base)).toBe(url);
  });

  it.each(['javascript:alert(1)', 'data:text/html,abc', '//cdn.example.test/logo.png', 'https://', 'https://foo:pass@example.test/a', '../app', '/uploads/%2e%2e/test', 'file\\image', 'a\u0000b'])(
    'loại đường dẫn không hợp lệ %s', (value) => {
      expect(resourceUrl(value, base)).toBe('');
      expect(assetUrl(value, base)).toBe(DEFAULT_IMAGE);
    },
  );

  it('dùng proxy dev và giữ đường dẫn tài nguyên lồng nhau', () => {
    expect(resourceUrl('/uploads/lesson/story.html', '/api')).toBe('/api/uploads/lesson/story.html');
    expect(resourceUrl('', '/api')).toBe('');
  });

  it('ưu tiên lần lượt bốn field ảnh lớp', () => {
    expect(classImage({ currentImage: 'current', avatarImage: 'second', avatar: 'third', imageUrl: 'last' })).toBe('current');
    expect(classImage({ currentImage: ' ', avatarImage: 'second', avatar: 'third', imageUrl: 'last' })).toBe('second');
    expect(classImage({ avatar: 'third', imageUrl: 'last' })).toBe('third');
    expect(classImage({ imageUrl: 'last' })).toBe('last');
    expect(classImage({})).toBeUndefined();
  });
});
