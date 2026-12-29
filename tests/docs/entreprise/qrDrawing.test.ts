import { readDemoFile } from '../../utils/companyDemo';

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const CODE_SIZE = 25;
const FINDER_SIZE = 7;

const svg = readDemoFile('qr-exemple.svg').replace(/\s+/g, ' ');

/** The box of the element with this id, whose attributes are written in this order. */
const readBox = (id: string): Box => {
  const [, x, y, width, height] =
    new RegExp(`id="${id}" x="(\\d+)" y="(\\d+)" width="(\\d+)" height="(\\d+)"`).exec(svg) ?? [];

  return { x: Number(x), y: Number(y), width: Number(width), height: Number(height) };
};

/** Every rectangle of the dark paths, the white inside of the finder patterns included. */
const listRectangles = (): Box[] => {
  const [darkGroup = ''] = /<g fill="#16163A">.*?<\/g>/.exec(svg) ?? [];

  return [...darkGroup.matchAll(/M(\d+) (\d+)([hv])(\d+)([hv])(\d+)[hv]-\d+z/g)].map(
    ([, x, y, direction, first, , second]) => ({
      x: Number(x),
      y: Number(y),
      width: Number(direction === 'h' ? first : second),
      height: Number(direction === 'h' ? second : first),
    }),
  );
};

const areOverlapping = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('example QR drawing', () => {
  const plate = readBox('plate');
  const logo = readBox('logo');

  it('holds the same drawing as the icon of TafTafGo', () => {
    const [, iconDrawing = ''] =
      /<svg[^>]*>(.*)<\/svg>/.exec(readDemoFile('icon.svg').replace(/\s+/g, ' ')) ?? [];

    expect(iconDrawing).toContain('#FFC93C');
    expect(svg).toContain(`${iconDrawing}</svg>`);
  });

  it('centres a logo of a fifth of the code on a plate with a margin of one module', () => {
    expect(logo).toEqual({ x: 10, y: 10, width: CODE_SIZE / 5, height: CODE_SIZE / 5 });
    expect(plate).toEqual({ x: 9, y: 9, width: 7, height: 7 });
    expect(plate.x * 2 + plate.width).toBe(CODE_SIZE);
  });

  it('leaves no module under the plate, even in part', () => {
    const rectangles = listRectangles();

    expect(rectangles.length).toBeGreaterThan(30);
    expect(rectangles.filter((rectangle) => areOverlapping(rectangle, plate))).toEqual([]);
  });

  it('keeps the three finder patterns whole, away from the plate', () => {
    const finders = listRectangles().filter(({ width }) => width === FINDER_SIZE);
    const farSide = CODE_SIZE - FINDER_SIZE;

    expect(finders.map(({ x, y }) => [x, y])).toEqual([
      [0, 0],
      [farSide, 0],
      [0, farSide],
    ]);
    expect(finders.some((finder) => areOverlapping(finder, plate))).toBe(false);
  });

  it('refers to no other file', () => {
    expect(svg).not.toMatch(/href|<image|<use/);
  });
});
