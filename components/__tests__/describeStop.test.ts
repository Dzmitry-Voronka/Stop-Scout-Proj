import { Stop, StopProps } from '../../src/domain/entities/Stop';
import { Coordinates } from '../../src/domain/value-objects/Coordinates';
import { StopGroup } from '../../src/domain/entities/StopGroup';
import { describePost, describeStopGroup, stopTitle } from '../describeStop';

function stop(overrides: Partial<StopProps> = {}): Stop {
  return Stop.create({
    stopId: 1016,
    stopName: 'Dworzec Główny',
    coordinates: Coordinates.create(54.35, 18.64),
    ...overrides,
  });
}

describe('stopTitle', () => {
  it('adds the post number to the name', () => {
    expect(stopTitle(stop({ stopCode: '07' }))).toBe('Dworzec Główny · słupek 07');
  });

  it('is only the name without a post number', () => {
    expect(stopTitle(stop())).toBe('Dworzec Główny');
  });
});

function group(...stops: Stop[]): StopGroup {
  return StopGroup.create(stops);
}

describe('describeStopGroup', () => {
  it('lists the post numbers of a stop with two posts', () => {
    const text = describeStopGroup(
      group(stop({ stopId: 1, stopCode: '01' }), stop({ stopId: 2, stopCode: '02' })),
    );

    expect(text).toBe('słupki 01, 02');
  });

  it('says "słupek" for one post', () => {
    expect(describeStopGroup(group(stop({ stopCode: '07' })))).toBe('słupek 07');
  });

  it('lists the posts in number order', () => {
    const text = describeStopGroup(
      group(stop({ stopId: 1, stopCode: '10' }), stop({ stopId: 2, stopCode: '2' })),
    );

    expect(text).toBe('słupki 2, 10');
  });

  it('puts the hint from the description first, when it differs from the name', () => {
    const text = describeStopGroup(
      group(stop({ stopName: 'Szafranowa', stopDesc: 'Gdynia Szafranowa', stopCode: '01' })),
    );

    expect(text).toBe('Gdynia Szafranowa · słupek 01');
  });

  it('leaves out a description that only repeats the name', () => {
    const text = describeStopGroup(group(stop({ stopDesc: 'Dworzec Główny', stopCode: '07' })));

    expect(text).toBe('słupek 07');
  });

  it('adds the vehicle of the visible posts', () => {
    expect(describeStopGroup(group(stop({ stopCode: '01', vehicleType: 'tram' })))).toBe(
      'słupek 01 · tramwaj',
    );
    expect(
      describeStopGroup(
        group(
          stop({ stopId: 1, stopCode: '01', vehicleType: 'bus' }),
          stop({ stopId: 2, stopCode: '02', vehicleType: 'tram' }),
        ),
      ),
    ).toBe('słupki 01, 02 · autobus i tramwaj');
  });

  it('does not show a post without a number when there are numbered posts', () => {
    const text = describeStopGroup(
      group(stop({ stopId: 1, stopCode: '01' }), stop({ stopId: 99 })),
    );

    expect(text).toBe('słupek 01');
  });

  it('shows the ids when no post has a number', () => {
    const text = describeStopGroup(group(stop({ stopId: 37230 }), stop({ stopId: 37231 })));

    expect(text).toBe('nr 37230, nr 37231');
  });
});

describe('describePost', () => {
  it('says the number of the post', () => {
    expect(describePost(stop({ stopCode: '03' }))).toBe('słupek 03');
  });

  it('says nothing for a post without a number', () => {
    expect(describePost(stop())).toBeNull();
  });
});
