import { ExternalServiceError } from '../../pkg/errors';

export interface EmailServiceConfig {
  baseUrl: string;
  maxRetries?: number;
  retryDelayMs?: number;
}

export interface HttpClient {
  post(url: string, body: any): Promise<{ status: number; data?: any }>;
}

export interface EmailService {
  send(email: string, message: string): Promise<void>;
  sendBirthdayMessage(email: string, firstName: string, lastName: string): Promise<void>;
}

class EmailServiceImpl implements EmailService {
  private baseUrl: string;
  private maxRetries: number;
  private retryDelayMs: number;

  constructor(
    private httpClient: HttpClient,
    config: EmailServiceConfig
  ) {
    this.baseUrl = config.baseUrl;
    this.maxRetries = config.maxRetries ?? 3;
    this.retryDelayMs = config.retryDelayMs ?? 1000;
  }

  async send(email: string, message: string): Promise<void> {
    const url = `${this.baseUrl}/send-email`;
    const body = { email, message };

    let lastError: Error | null = null;
    let attempts = 0;

    while (attempts <= this.maxRetries) {
      try {
        await this.httpClient.post(url, body);
        return;
      } catch (error) {
        lastError = error as Error;

        // Don't retry on 4xx errors (client errors)
        if (this.isNonRetryableError(error)) {
          throw error;
        }

        attempts++;

        if (attempts <= this.maxRetries) {
          // Exponential backoff
          const delay = this.retryDelayMs * Math.pow(2, attempts - 1);
          await this.sleep(delay);
        }
      }
    }

    throw lastError || new ExternalServiceError('email', 'Failed to send email after retries');
  }

  async sendBirthdayMessage(email: string, firstName: string, lastName: string): Promise<void> {
    const message = this.formatBirthdayMessage(firstName, lastName);
    await this.send(email, message);
  }

  private formatBirthdayMessage(firstName: string, lastName: string): string {
    return `Hey, ${firstName} ${lastName} it's your birthday`;
  }

  private isNonRetryableError(error: unknown): boolean {
    if (error && typeof error === 'object') {
      const statusCode = (error as any).statusCode || (error as any).status;
      // Don't retry 4xx errors (client errors)
      if (statusCode >= 400 && statusCode < 500) {
        return true;
      }
    }
    return false;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export function newEmailService(httpClient: HttpClient, config: EmailServiceConfig): EmailService {
  return new EmailServiceImpl(httpClient, config);
}

/**
 * Simple HTTP client implementation using fetch
 */
export class FetchHttpClient implements HttpClient {
  async post(url: string, body: any): Promise<{ status: number; data?: any }> {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = new Error(`HTTP ${response.status}: ${response.statusText}`);
      (error as any).statusCode = response.status;
      throw error;
    }

    const data = await response.json().catch(() => undefined);
    return { status: response.status, data };
  }
}
