import { ZtmApiClient } from '../../infrastructure/api/ZtmApiClient';
import { ExpoLocationService } from '../../infrastructure/location/ExpoLocationService';
import { BcryptPasswordHasher } from '../../infrastructure/security/BcryptPasswordHasher';
import { ExpoCryptoIdGenerator } from '../../infrastructure/security/ExpoCryptoIdGenerator';
import { SqliteAuthRepository } from '../../infrastructure/storage/SqliteAuthRepository';
import { SqliteStopRepository } from '../../infrastructure/storage/SqliteStopRepository';
import { SqliteThemePreferenceRepository } from '../../infrastructure/storage/SqliteThemePreferenceRepository';
import { GetLiveDeparturesUseCase } from '../../use-cases/GetLiveDeparturesUseCase';
import { GetStopGroupDeparturesUseCase } from '../../use-cases/GetStopGroupDeparturesUseCase';
import { GetStopsInAreaUseCase } from '../../use-cases/GetStopsInAreaUseCase';
import { LoginUserUseCase } from '../../use-cases/LoginUserUseCase';
import { RegisterUserUseCase } from '../../use-cases/RegisterUserUseCase';
import { SyncStopsUseCase } from '../../use-cases/SyncStopsUseCase';
import { AppContainer } from '../container';

// The hasher is replaced by an automatic mock so the tests can count how often it is created.
jest.mock('../../infrastructure/security/BcryptPasswordHasher');

// These tests check which class stands behind each port and that every getter is lazy.
// They do not run the adapters (no database or network is touched).
describe('AppContainer', () => {
  let container: AppContainer;

  beforeEach(() => {
    jest.clearAllMocks();
    container = new AppContainer();
  });

  it('wires each port to its adapter', () => {
    expect(container.authRepository).toBeInstanceOf(SqliteAuthRepository);
    expect(container.stopRepository).toBeInstanceOf(SqliteStopRepository);
    expect(container.ztmApiRepository).toBeInstanceOf(ZtmApiClient);
    expect(container.passwordHasher).toBeInstanceOf(BcryptPasswordHasher);
    expect(container.idGenerator).toBeInstanceOf(ExpoCryptoIdGenerator);
    expect(container.locationService).toBeInstanceOf(ExpoLocationService);
    expect(container.themePreferenceRepository).toBeInstanceOf(SqliteThemePreferenceRepository);
  });

  it('provides every use case', () => {
    expect(container.registerUserUseCase).toBeInstanceOf(RegisterUserUseCase);
    expect(container.loginUserUseCase).toBeInstanceOf(LoginUserUseCase);
    expect(container.syncStopsUseCase).toBeInstanceOf(SyncStopsUseCase);
    expect(container.liveDeparturesUseCase).toBeInstanceOf(GetLiveDeparturesUseCase);
    expect(container.stopsInAreaUseCase).toBeInstanceOf(GetStopsInAreaUseCase);
    expect(container.stopGroupDeparturesUseCase).toBeInstanceOf(GetStopGroupDeparturesUseCase);
  });

  it('gives the same object every time (created once)', () => {
    expect(container.authRepository).toBe(container.authRepository);
    expect(container.ztmApiRepository).toBe(container.ztmApiRepository);
    expect(container.locationService).toBe(container.locationService);
    expect(container.themePreferenceRepository).toBe(container.themePreferenceRepository);
    expect(container.registerUserUseCase).toBe(container.registerUserUseCase);
    expect(container.liveDeparturesUseCase).toBe(container.liveDeparturesUseCase);
    expect(container.stopsInAreaUseCase).toBe(container.stopsInAreaUseCase);
    expect(container.stopGroupDeparturesUseCase).toBe(container.stopGroupDeparturesUseCase);
  });

  it('creates nothing until something asks for it', () => {
    expect(BcryptPasswordHasher).not.toHaveBeenCalled();
  });

  it('creates the hasher once, on first use, even when two use cases need it', () => {
    expect(container.registerUserUseCase).toBeDefined();
    expect(container.loginUserUseCase).toBeDefined();
    expect(container.passwordHasher).toBeDefined();

    expect(BcryptPasswordHasher).toHaveBeenCalledTimes(1);
  });
});
