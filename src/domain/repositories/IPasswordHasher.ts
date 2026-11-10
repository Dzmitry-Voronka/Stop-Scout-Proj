// Port: the domain needs hashing, not a specific library. Async so a slow hash never freezes the UI.
export interface IPasswordHasher {
  hash(plainText: string): Promise<string>;
  verify(plainText: string, hash: string): Promise<boolean>;
}
