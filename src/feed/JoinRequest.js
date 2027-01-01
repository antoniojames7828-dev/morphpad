/**
 * Asking a host to play. Nobody joins until the host accepts; `answer` is how
 * the reply arrives (a sample host now, the server later).
 */
export class JoinRequest {
  constructor({ answer, onChange }) {
    this.answer = answer;
    this.onChange = onChange;
    this.state = 'none';
  }

  set(state) {
    this.state = state;
    this.onChange(state);
  }

  send() {
    if (this.state === 'waiting' || this.state === 'accepted') return;
    this.set('waiting');
    this.stop = this.answer((accepted) => {
      if (this.state === 'waiting') this.set(accepted ? 'accepted' : 'declined');
    });
  }

  /** Takes back a request, or leaves after being accepted. */
  cancel() {
    this.stop?.();
    if (this.state !== 'none') this.set('none');
  }
}
