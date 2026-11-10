// Thrown by IAuthRepository.createUser when the username is already taken. The use case turns it
// into a message for the user.
export class DuplicateUsernameError extends Error {
  constructor() {
    super('Username already exists');
    this.name = 'DuplicateUsernameError';
  }
}
