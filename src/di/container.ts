import { IAuthRepository } from '../domain/repositories/IAuthRepository';
import { IIdGenerator } from '../domain/repositories/IIdGenerator';
import { ILocationService } from '../domain/repositories/ILocationService';
import { IPasswordHasher } from '../domain/repositories/IPasswordHasher';
import { IStopRepository } from '../domain/repositories/IStopRepository';
import { IThemePreferenceRepository } from '../domain/repositories/IThemePreferenceRepository';
import { IZtmApiRepository } from '../domain/repositories/IZtmApiRepository';
import { ZtmApiClient } from '../infrastructure/api/ZtmApiClient';
import { ExpoLocationService } from '../infrastructure/location/ExpoLocationService';
import { BcryptPasswordHasher } from '../infrastructure/security/BcryptPasswordHasher';
import { ExpoCryptoIdGenerator } from '../infrastructure/security/ExpoCryptoIdGenerator';
import { SqliteAuthRepository } from '../infrastructure/storage/SqliteAuthRepository';
import { SqliteStopRepository } from '../infrastructure/storage/SqliteStopRepository';
import { SqliteThemePreferenceRepository } from '../infrastructure/storage/SqliteThemePreferenceRepository';
import { GetLiveDeparturesUseCase } from '../use-cases/GetLiveDeparturesUseCase';
import { GetStopGroupDeparturesUseCase } from '../use-cases/GetStopGroupDeparturesUseCase';
import { GetStopsInAreaUseCase } from '../use-cases/GetStopsInAreaUseCase';
import { LoginUserUseCase } from '../use-cases/LoginUserUseCase';
import { RegisterUserUseCase } from '../use-cases/RegisterUserUseCase';
import { SyncStopsUseCase } from '../use-cases/SyncStopsUseCase';

// Composition root: the only place that knows which concrete classes stand behind the ports.
// Every getter is lazy: the object is created on first use (some constructors have side effects,
// for example the hasher registers a random source) and then reused.
export class AppContainer {
  private authRepositoryInstance?: IAuthRepository;
  private stopRepositoryInstance?: IStopRepository;
  private ztmApiRepositoryInstance?: IZtmApiRepository;
  private passwordHasherInstance?: IPasswordHasher;
  private idGeneratorInstance?: IIdGenerator;
  private locationServiceInstance?: ILocationService;
  private themePreferenceRepositoryInstance?: IThemePreferenceRepository;
  private registerUserUseCaseInstance?: RegisterUserUseCase;
  private loginUserUseCaseInstance?: LoginUserUseCase;
  private syncStopsUseCaseInstance?: SyncStopsUseCase;
  private liveDeparturesUseCaseInstance?: GetLiveDeparturesUseCase;
  private stopsInAreaUseCaseInstance?: GetStopsInAreaUseCase;
  private stopGroupDeparturesUseCaseInstance?: GetStopGroupDeparturesUseCase;

  get authRepository(): IAuthRepository {
    this.authRepositoryInstance ??= new SqliteAuthRepository();
    return this.authRepositoryInstance;
  }

  get stopRepository(): IStopRepository {
    this.stopRepositoryInstance ??= new SqliteStopRepository();
    return this.stopRepositoryInstance;
  }

  get ztmApiRepository(): IZtmApiRepository {
    this.ztmApiRepositoryInstance ??= new ZtmApiClient();
    return this.ztmApiRepositoryInstance;
  }

  get passwordHasher(): IPasswordHasher {
    this.passwordHasherInstance ??= new BcryptPasswordHasher();
    return this.passwordHasherInstance;
  }

  get idGenerator(): IIdGenerator {
    this.idGeneratorInstance ??= new ExpoCryptoIdGenerator();
    return this.idGeneratorInstance;
  }

  get locationService(): ILocationService {
    this.locationServiceInstance ??= new ExpoLocationService();
    return this.locationServiceInstance;
  }

  get themePreferenceRepository(): IThemePreferenceRepository {
    this.themePreferenceRepositoryInstance ??= new SqliteThemePreferenceRepository();
    return this.themePreferenceRepositoryInstance;
  }

  get registerUserUseCase(): RegisterUserUseCase {
    this.registerUserUseCaseInstance ??= new RegisterUserUseCase(
      this.authRepository,
      this.passwordHasher,
      this.idGenerator,
    );
    return this.registerUserUseCaseInstance;
  }

  get loginUserUseCase(): LoginUserUseCase {
    this.loginUserUseCaseInstance ??= new LoginUserUseCase(
      this.authRepository,
      this.passwordHasher,
    );
    return this.loginUserUseCaseInstance;
  }

  get syncStopsUseCase(): SyncStopsUseCase {
    this.syncStopsUseCaseInstance ??= new SyncStopsUseCase(
      this.stopRepository,
      this.ztmApiRepository,
    );
    return this.syncStopsUseCaseInstance;
  }

  get liveDeparturesUseCase(): GetLiveDeparturesUseCase {
    this.liveDeparturesUseCaseInstance ??= new GetLiveDeparturesUseCase(this.ztmApiRepository);
    return this.liveDeparturesUseCaseInstance;
  }

  get stopsInAreaUseCase(): GetStopsInAreaUseCase {
    this.stopsInAreaUseCaseInstance ??= new GetStopsInAreaUseCase(this.stopRepository);
    return this.stopsInAreaUseCaseInstance;
  }

  get stopGroupDeparturesUseCase(): GetStopGroupDeparturesUseCase {
    this.stopGroupDeparturesUseCaseInstance ??= new GetStopGroupDeparturesUseCase(
      this.stopRepository,
      this.liveDeparturesUseCase,
    );
    return this.stopGroupDeparturesUseCaseInstance;
  }
}

export const container = new AppContainer();
