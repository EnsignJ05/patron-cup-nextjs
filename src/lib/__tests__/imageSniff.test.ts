import { sniffImageType } from '@/lib/imageSniff';

function bytes(...values: number[]) {
  const buffer = new Uint8Array(16);
  buffer.set(values);
  return buffer;
}

describe('sniffImageType', () => {
  it('recognizes PNG, JPEG, and WebP from their magic bytes', () => {
    expect(sniffImageType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toEqual({
      mime: 'image/png',
      ext: 'png',
    });
    expect(sniffImageType(bytes(0xff, 0xd8, 0xff, 0xe0))).toEqual({ mime: 'image/jpeg', ext: 'jpg' });
    expect(
      sniffImageType(bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50)),
    ).toEqual({ mime: 'image/webp', ext: 'webp' });
  });

  it('rejects SVG even though browsers label it image/svg+xml', () => {
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    expect(sniffImageType(svg)).toBeNull();
  });

  it('rejects a RIFF container that is not WebP, and inputs too short to identify', () => {
    expect(sniffImageType(bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45))).toBeNull();
    expect(sniffImageType(new Uint8Array([0xff, 0xd8]))).toBeNull();
  });
});
