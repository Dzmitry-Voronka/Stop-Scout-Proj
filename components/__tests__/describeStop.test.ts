import { Stop, StopProps } from '../../src/domain/entities/Stop';
import { Coordinates } from '../../src/domain/value-objects/Coordinates';
import { describeStop, stopTitle } from '.././describeStop';

function stop(overrides: Partial<StopProps> = {}): Stop {
  return Stop.create({
    stopId: 1016,
    stopName: 'Dworzec Główny',
    coordinates: Coordinates.create(54.35, 18.64),
    ...overrides,
  });
}

describe('describeStop', () => {
  it('shows the post number and the vehicle', () => {
    expect(describeStop(stop({ stopCode: '07', vehicleType: 'bus' }))).toBe('słupek 07 · autobus');
  });

  it('names the tram and the mixed stop', () => {
    expect(describeStop(stop({ stopCode: '01', vehicleType: 'tram' }))).toBe('słupek 01 · tramwaj');
    expect(describeStop(stop({ stopCode: '01', vehicleType: 'bus-and-tram' }))).toBe(
      'słupek 01 · autobus i tramwaj',
    );
  });

  it('puts a different description first', () => {
    const described = describeStop(
      stop({ stopName: 'Sikorskiego', stopDesc: 'Sikorskiego (N/Ż)', stopCode: '03' }),
    );

    expect(described).toBe('Sikorskiego (N/Ż) · słupek 03');
  });

  it('leaves out a description that only repeats the name', () => {
    expect(describeStop(stop({ stopDesc: 'Dworzec Główny', stopCode: '07' }))).toBe('słupek 07');
  });

  it('falls back to the id when the stop has no post number', () => {
    expect(describeStop(stop())).toBe('nr 1016');
  });

  it('shows nothing about the vehicle when it is not known', () => {
    expect(describeStop(stop({ stopCode: '07' }))).toBe('słupek 07');
  });
});

describe('stopTitle', () => {
  it('adds the post number to the name', () => {
    expect(stopTitle(stop({ stopCode: '07' }))).toBe('Dworzec Główny · słupek 07');
  });

  it('is only the name without a post number', () => {
    expect(stopTitle(stop())).toBe('Dworzec Główny');
  });
});
