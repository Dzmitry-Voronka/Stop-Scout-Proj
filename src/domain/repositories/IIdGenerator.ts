// Port: where new ids come from is decided by the adapter, so use cases stay free of libraries
// and tests can use a predictable id.
export interface IIdGenerator {
  generate(): string;
}
