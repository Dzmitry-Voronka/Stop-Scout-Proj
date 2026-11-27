import { formatStopIds, MAX_POSTS_IN_ADDRESS, parseStopIds } from '../stopIdsParam';

describe('formatStopIds', () => {
  it('joins the ids with commas', () => {
    expect(formatStopIds([1016, 1017])).toBe('1016,1017');
  });

  it('writes one id without a comma', () => {
    expect(formatStopIds([2072])).toBe('2072');
  });
});

describe('parseStopIds', () => {
  it('reads one id', () => {
    expect(parseStopIds('2072')).toEqual([2072]);
  });

  it('reads several ids in the given order', () => {
    expect(parseStopIds('1017,1016,1020')).toEqual([1017, 1016, 1020]);
  });

  it('gives back what formatStopIds wrote', () => {
    expect(parseStopIds(formatStopIds([5, 6, 7]))).toEqual([5, 6, 7]);
  });

  it('keeps an id only once', () => {
    expect(parseStopIds('5,6,5')).toEqual([5, 6]);
  });

  it.each([
    ['nothing', undefined],
    ['an empty text', ''],
    ['spaces', '   '],
    ['text', 'abc'],
    ['a decimal number', '1.5'],
    ['a negative number', '-3'],
    ['zero', '0'],
    ['a plus sign', '+5'],
    ['an exponent', '1e3'],
    ['a space inside', '1, 2'],
    ['a missing id', '1,,2'],
    ['a trailing comma', '1,2,'],
    ['a leading comma', ',1'],
    ['one bad id among good ones', '1,x,3'],
    ['a number that is too big to be exact', '99999999999999999999'],
    ['a different separator', '1;2'],
  ])('rejects %s', (_label, text) => {
    expect(parseStopIds(text)).toBeNull();
  });

  it('allows at most 30 posts', () => {
    expect(MAX_POSTS_IN_ADDRESS).toBe(30);
  });

  it('accepts the longest allowed list and rejects a longer one', () => {
    const allowed = Array.from({ length: MAX_POSTS_IN_ADDRESS }, (_, index) => index + 1);
    const tooLong = [...allowed, MAX_POSTS_IN_ADDRESS + 1];

    expect(parseStopIds(allowed.join(','))).toEqual(allowed);
    expect(parseStopIds(tooLong.join(','))).toBeNull();
  });
});
