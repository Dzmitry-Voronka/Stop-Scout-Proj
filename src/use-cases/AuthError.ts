// An error whose message is written for the user. The screen shows the message of an AuthError
// as it is, and shows a generic text for any other error (for example a database failure).
export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}
