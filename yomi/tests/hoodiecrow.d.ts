declare module "hoodiecrow-imap" {
  interface StoredMessage {
    raw: string;
    internaldate?: Date | string;
    flags?: string[];
    uid?: number;
  }
  interface Server {
    listen(port: number, callback: () => void): void;
    close(callback: () => void): void;
    address(): { port: number };
    appendMessage(mailbox: string, flags: string[], internaldate: Date | string, raw: string): void;
    storage: Record<string, { messages?: StoredMessage[]; uidvalidity?: number }>;
  }
  interface Options {
    plugins?: string[];
    users?: Record<string, { password: string }>;
    storage?: Record<string, { messages?: StoredMessage[]; uidvalidity?: number }>;
  }
  export default function hoodiecrow(options?: Options): Server;
}
