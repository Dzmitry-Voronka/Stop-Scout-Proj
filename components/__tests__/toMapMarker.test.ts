import { Stop } from '../../src/domain/entities/Stop';
import { Coordinates } from '../../src/domain/value-objects/Coordinates';
import { toMapMarker } from '../toMapMarker';

describe('toMapMarker', () => {
  it('gives the id, the title with the post number and the position', () => {
    const stop = Stop.create({
      stopId: 1016,
      stopName: 'Dworzec Główny',
      stopCode: '02',
      coordinates: Coordinates.create(54.356, 18.643),
    });

    expect(toMapMarker(stop)).toEqual({
      stopId: 1016,
      title: 'Dworzec Główny · słupek 02',
      latitude: 54.356,
      longitude: 18.643,
      vehicleType: null,
    });
  });

  it.each(['bus', 'tram', 'bus-and-tram'] as const)(
    'gives the vehicle type "%s", so the page can pick the right symbol',
    (vehicleType) => {
      const stop = Stop.create({
        stopId: 7,
        stopName: 'Oliwa',
        vehicleType,
        coordinates: Coordinates.create(54.41, 18.57),
      });

      expect(toMapMarker(stop).vehicleType).toBe(vehicleType);
    },
  );

  it('gives null when the vehicle type of the stop is not known', () => {
    const stop = Stop.create({
      stopId: 8,
      stopName: 'Oliwa',
      coordinates: Coordinates.create(54.41, 18.57),
    });

    expect(toMapMarker(stop).vehicleType).toBeNull();
  });

  it('uses the plain name when the stop has no post number', () => {
    const stop = Stop.create({
      stopId: 5,
      stopName: 'Oliwa',
      coordinates: Coordinates.create(54.41, 18.57),
    });

    expect(toMapMarker(stop).title).toBe('Oliwa');
  });

  it('does not pass anything else to the page', () => {
    const stop = Stop.create({
      stopId: 5,
      stopName: 'Oliwa',
      stopDesc: 'secret description',
      vehicleType: 'tram',
      coordinates: Coordinates.create(54.41, 18.57, 12),
    });

    expect(Object.keys(toMapMarker(stop)).sort()).toEqual([
      'latitude',
      'longitude',
      'stopId',
      'title',
      'vehicleType',
    ]);
  });
});
